import type Stripe from "stripe";
import { z } from "zod";
import { AppError } from "../errors/AppError";
import { StripeGateway } from "../gateway/StripeGateway";
import type { Payment } from "../generated/prisma/client";
import { OrderOperations } from "../repository/OrderOperations";
import { PaymentOperations } from "../repository/PaymentOperations";
import { PrismaInstance } from "../repository/PrismaInstance";
import type { ListPaymentsInput } from "../schemas/payment";

// A Stripe exige no mínimo 30 minutos; a folga cobre diferença de relógio.
const SESSION_MINUTES = 31;

export class PaymentService {
    static async create(userId: string, orderId: string) {
        const order = await OrderOperations.findById(orderId, userId);
        if (!order) throw new AppError("NOT_FOUND", "Pedido não encontrado");

        const expiresAt = new Date(Date.now() + SESSION_MINUTES * 60_000);

        // 1. Reserva o pagamento no banco antes de chamar o gateway.
        const payment = await PrismaInstance.getInstance().$transaction(async (tx) => {
            if (!(await OrderOperations.lockIfPending(orderId, tx))) {
                throw new AppError("CONFLICT", "O pedido não está aguardando pagamento");
            }
            const pending = await PaymentOperations.findPendingByOrder(orderId, tx);
            if (pending) {
                if (pending.expiresAt > new Date()) {
                    throw new AppError("CONFLICT", "Já existe um pagamento pendente para este pedido");
                }
                await PaymentOperations.closeIfPending(pending.id, "EXPIRED", tx);
            }
            return PaymentOperations.create({ orderId, amountCents: order.totalCents, expiresAt }, tx);
        });

        // 2. Chama a Stripe fora de transação.
        let session;
        try {
            session = await StripeGateway.createCheckoutSession({
                paymentId: payment.id,
                orderId,
                amountCents: payment.amountCents,
                expiresAt,
            });
        } catch (error) {
            await PaymentOperations.closeIfPending(payment.id, "FAILED");
            throw error;
        }

        // 3. Guarda a sessão. Se o pedido foi cancelado nesse meio tempo, encerra a sessão.
        const attached = await PaymentOperations.attachSessionIfPending(payment.id, {
            stripeSessionId: session.sessionId,
            checkoutUrl: session.checkoutUrl,
        });
        if (!attached) {
            await PaymentService.expireSessions([session.sessionId]);
            throw new AppError("CONFLICT", "O pedido não está aguardando pagamento");
        }
        return PaymentService.getById(userId, payment.id);
    }

    static async list(userId: string, { page, limit, status }: ListPaymentsInput) {
        const [payments, total] = await Promise.all([
            PaymentOperations.findManyByUser(userId, status, (page - 1) * limit, limit),
            PaymentOperations.countByUser(userId, status),
        ]);
        return { data: payments.map(PaymentService.toResponse), page, limit, total };
    }

    static async getById(userId: string, paymentId: string) {
        const payment = await PaymentOperations.findByIdAndUser(paymentId, userId);
        if (!payment) throw new AppError("NOT_FOUND", "Pagamento não encontrado");
        return PaymentService.toResponse(payment);
    }

    /** Idempotente: a Stripe pode entregar o mesmo evento mais de uma vez. */
    static async handleEvent(event: Stripe.Event) {
        switch (event.type) {
            case "checkout.session.completed":
            case "checkout.session.async_payment_succeeded":
                if (event.data.object.payment_status !== "unpaid") await PaymentService.approve(event.data.object);
                break;
            case "checkout.session.async_payment_failed":
            case "checkout.session.expired": {
                const payment = await PaymentService.findBySession(event.data.object);
                const status = event.type === "checkout.session.expired" ? "EXPIRED" : "FAILED";
                if (payment) await PaymentOperations.closeIfPending(payment.id, status);
                break;
            }
        }
    }

    /** Melhor esforço: a falha é registrada, mas não desfaz a operação local. */
    static async expireSessions(sessionIds: string[]) {
        for (const sessionId of sessionIds) {
            try {
                await StripeGateway.expireCheckoutSession(sessionId);
            } catch {
                console.warn("Não foi possível expirar a sessão na Stripe:", sessionId);
            }
        }
    }

    private static async approve(session: Stripe.Checkout.Session) {
        const payment = await PaymentService.findBySession(session);
        if (!payment) return;
        if (session.amount_total !== payment.amountCents || session.currency !== "brl") {
            console.error("Valor divergente no webhook, evento ignorado:", { paymentId: payment.id, session: session.id });
            return;
        }

        const otherSessions = await PrismaInstance.getInstance().$transaction(async (tx) => {
            if (!(await PaymentOperations.approve(payment.id, session.id, tx))) return [];
            if (!(await OrderOperations.markPaidIfPending(payment.orderId, tx))) {
                console.warn("Pagamento aprovado para pedido não pendente, requer estorno manual:", payment.id);
            }
            return PaymentOperations.cancelPendingByOrder(payment.orderId, tx);
        });
        await PaymentService.expireSessions(otherSessions);
    }

    private static async findBySession(session: Stripe.Checkout.Session) {
        // Eventos de outras integrações na mesma conta não têm o nosso metadata.
        const paymentId = z.uuid().safeParse(session.metadata?.paymentId);
        return paymentId.success ? PaymentOperations.findById(paymentId.data) : null;
    }

    private static toResponse({ id, orderId, status, amountCents, checkoutUrl, expiresAt, createdAt }: Payment) {
        const url = status === "PENDING" ? checkoutUrl : null;
        return { id, orderId, status, amountCents, checkoutUrl: url, expiresAt, createdAt };
    }
}
