import express from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { authController } from "./controller/auth";
import { cartController } from "./controller/cart";
import { orderController } from "./controller/order";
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
app.use(express.json({ limit: "100kb" }));

app.use("/auth", authController);
app.use("/products", productController);
app.use("/cart", cartController);
app.use("/orders", orderController);

app.use(notFound);
app.use(errorHandler);
