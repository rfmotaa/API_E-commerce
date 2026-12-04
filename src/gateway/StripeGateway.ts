import Stripe from "stripe";
import { AppError } from "../errors/AppError";

type CheckoutInput = {
    paymentId: string;
    orderId: string;
    amountCents: number;
    expiresAt: Date;
};

/** Único ponto do projeto que fala com a Stripe. */
export class StripeGateway {
    private static client: Stripe | undefined;

    static async createCheckoutSession({ paymentId, orderId, amountCents, expiresAt }: CheckoutInput) {
        const baseUrl = process.env.APP_URL || `http://localhost:${process.env.PORT ?? 3000}`;
        const session = await StripeGateway.run((stripe) =>
            stripe.checkout.sessions.create(
                {
                    mode: "payment",
                    line_items: [
                        {
                            quantity: 1,
                            price_data: {
                                currency: "brl",
                                unit_amount: amountCents,
                                product_data: { name: `Pedido ${orderId}` },
                            },
                        },
                    ],
                    client_reference_id: orderId,
                    metadata: { paymentId, orderId },
                    expires_at: Math.floor(expiresAt.getTime() / 1000),
                    success_url: `${baseUrl}/checkout/success`,
                    cancel_url: `${baseUrl}/checkout/cancel`,
                    integration_identifier: "loja_roupas_qhzmwtkd",
                },
                { idempotencyKey: `payment_${paymentId}` },
            ),
        );
        if (!session.url) throw new AppError("GATEWAY_ERROR", "O gateway não devolveu a URL de pagamento");
        return { sessionId: session.id, checkoutUrl: session.url };
    }

    static async expireCheckoutSession(sessionId: string) {
        await StripeGateway.run((stripe) => stripe.checkout.sessions.expire(sessionId));
    }

    /** Confere a assinatura do webhook e devolve o evento. */
    static constructEvent(rawBody: Buffer, signature: string) {
        const secret = process.env.STRIPE_WEBHOOK_SECRET;
        if (!secret) throw new AppError("SERVICE_UNAVAILABLE", "Webhook não configurado");
        try {
            return Stripe.webhooks.constructEvent(rawBody, signature, secret);
        } catch {
            throw new AppError("VALIDATION_ERROR", "Assinatura do webhook inválida");
        }
    }

    private static async run<T>(call: (stripe: Stripe) => Promise<T>): Promise<T> {
        const key = process.env.STRIPE_SECRET_KEY;
        if (!key) throw new AppError("SERVICE_UNAVAILABLE", "Pagamentos não configurados");
        // Este projeto é de teste: recusa chaves de produção.
        if (!/^(sk|rk)_test_/.test(key)) throw new AppError("SERVICE_UNAVAILABLE", "Use uma chave de teste da Stripe");

        StripeGateway.client ??= new Stripe(key, { timeout: 8000, maxNetworkRetries: 2 });
        try {
            return await call(StripeGateway.client);
        } catch (error) {
            const { type, code, requestId, message } = error as Stripe.errors.StripeError;
            console.error("Falha na Stripe:", { type, code, requestId, message: message?.replace(/(sk|rk)_\w+/g, "***") });
            throw new AppError("GATEWAY_ERROR", "Falha na comunicação com o gateway de pagamento");
        }
    }
}
