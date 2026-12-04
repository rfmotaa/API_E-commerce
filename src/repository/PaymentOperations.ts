import { Prisma } from "../generated/prisma/client";
import type { PaymentStatus } from "../generated/prisma/enums";
import { PrismaContext, PrismaInstance } from "./PrismaInstance";

export class PaymentOperations {
    private static db: PrismaContext = PrismaInstance.getInstance();

    static async create(data: Prisma.PaymentUncheckedCreateInput, cx: PrismaContext = PaymentOperations.db) {
        return cx.payment.create({ data });
    }

    static async findById(id: string, cx: PrismaContext = PaymentOperations.db) {
        return cx.payment.findUnique({ where: { id } });
    }

    static async findByIdAndUser(id: string, userId: string, cx: PrismaContext = PaymentOperations.db) {
        return cx.payment.findFirst({ where: { id, order: { userId } } });
    }

    static async findPendingByOrder(orderId: string, cx: PrismaContext = PaymentOperations.db) {
        return cx.payment.findFirst({ where: { orderId, status: "PENDING" } });
    }

    static async findManyByUser(
        userId: string,
        status: PaymentStatus | undefined,
        skip: number,
        take: number,
        cx: PrismaContext = PaymentOperations.db,
    ) {
        return cx.payment.findMany({
            where: { status, order: { userId } },
            orderBy: [{ createdAt: "desc" }, { id: "asc" }],
            skip,
            take,
        });
    }

    static async countByUser(userId: string, status: PaymentStatus | undefined, cx: PrismaContext = PaymentOperations.db) {
        return cx.payment.count({ where: { status, order: { userId } } });
    }

    static async attachSessionIfPending(
        id: string,
        data: { stripeSessionId: string; checkoutUrl: string },
        cx: PrismaContext = PaymentOperations.db,
    ) {
        const { count } = await cx.payment.updateMany({ where: { id, status: "PENDING" }, data });
        return count;
    }

    static async closeIfPending(id: string, status: "EXPIRED" | "FAILED", cx: PrismaContext = PaymentOperations.db) {
        const { count } = await cx.payment.updateMany({ where: { id, status: "PENDING" }, data: { status } });
        return count;
    }

    /** Vale a partir de qualquer estado: se o dinheiro entrou, precisa ficar registrado. */
    static async approve(id: string, stripeSessionId: string, cx: PrismaContext = PaymentOperations.db) {
        const { count } = await cx.payment.updateMany({
            where: { id, status: { not: "APPROVED" } },
            data: { status: "APPROVED", stripeSessionId },
        });
        return count;
    }

    /** Cancela os pendentes do pedido e devolve as sessões da Stripe que ficaram abertas. */
    static async cancelPendingByOrder(orderId: string, cx: PrismaContext = PaymentOperations.db) {
        const cancelled = await cx.payment.updateManyAndReturn({
            where: { orderId, status: "PENDING" },
            data: { status: "CANCELLED" },
        });
        return cancelled.flatMap((payment) => payment.stripeSessionId ?? []);
    }
}
