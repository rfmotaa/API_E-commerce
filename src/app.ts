import express from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import swaggerUi from "swagger-ui-express";
import { openapi } from "./docs/openapi";
import { authController } from "./controller/auth";
import { cartController } from "./controller/cart";
import { orderController } from "./controller/order";
import { checkoutController, paymentController, stripeWebhookController } from "./controller/payment";
import { productController } from "./controller/product";
import { errorHandler, notFound } from "./middlewares/errorHandler";

export const app = express();

app.use(helmet());
app.use(
    pinoHttp({
        level: process.env.LOG_LEVEL ?? "info",
        redact: ["req.headers.authorization", "req.headers.cookie"],
    }),
);
// Antes do express.json(): a assinatura da Stripe é calculada sobre o corpo bruto.
app.use("/webhooks/stripe", stripeWebhookController);
app.use(express.json({ limit: "100kb" }));

app.use("/docs", swaggerUi.serve, swaggerUi.setup(openapi));
app.use("/auth", authController);
app.use("/products", productController);
app.use("/cart", cartController);
app.use("/orders", orderController);
app.use("/payments", paymentController);
app.use("/checkout", checkoutController);

app.use(notFound);
app.use(errorHandler);
