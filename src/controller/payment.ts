import express, { Router } from "express";
import { AppError } from "../errors/AppError";
import { StripeGateway } from "../gateway/StripeGateway";
import { authenticate } from "../middlewares/authenticate";
import { listPaymentsSchema } from "../schemas/payment";
import { idParamSchema } from "../schemas/product";
import { PaymentService } from "../service/PaymentService";

export const paymentController = Router();

paymentController.get("/", authenticate, async (req, res) => {
    const query = listPaymentsSchema.parse(req.query);
    res.json(await PaymentService.list(req.auth!.userId, query));
});

paymentController.get("/:id", authenticate, async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    res.json(await PaymentService.getById(req.auth!.userId, id));
});

// Páginas de retorno do checkout. Não confirmam nada: quem confirma é o webhook.
export const checkoutController = Router();

checkoutController.get("/success", (_req, res) => {
    res.json({ message: "Pagamento enviado. Consulte o status em GET /payments." });
});

checkoutController.get("/cancel", (_req, res) => {
    res.json({ message: "Pagamento não concluído. O pedido continua pendente." });
});

export const stripeWebhookController = Router();

stripeWebhookController.post("/", express.raw({ type: "application/json", limit: "1mb" }), async (req, res) => {
    const signature = req.headers["stripe-signature"];
    if (typeof signature !== "string" || !Buffer.isBuffer(req.body)) {
        throw new AppError("VALIDATION_ERROR", "Assinatura do webhook ausente");
    }
    await PaymentService.handleEvent(StripeGateway.constructEvent(req.body, signature));
    res.json({ received: true });
});
