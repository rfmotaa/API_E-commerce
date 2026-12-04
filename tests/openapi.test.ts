import assert from "node:assert/strict";
import { test } from "node:test";
import type { Router } from "express";
import { openapi } from "../src/docs/openapi";

test("o Swagger documenta exatamente as rotas registradas", async () => {
    // Necessário só para importar os controllers; nenhuma conexão é aberta.
    process.env.DATABASE_URL ??= "postgresql://x:x@localhost:5432/x";
    const { authController } = await import("../src/controller/auth.js");
    const { productController } = await import("../src/controller/product.js");
    const { cartController } = await import("../src/controller/cart.js");
    const { orderController } = await import("../src/controller/order.js");
    const { paymentController, checkoutController, stripeWebhookController } = await import("../src/controller/payment.js");

    const routers: [string, Router][] = [
        ["/auth", authController],
        ["/products", productController],
        ["/cart", cartController],
        ["/orders", orderController],
        ["/payments", paymentController],
        ["/checkout", checkoutController],
        ["/webhooks/stripe", stripeWebhookController],
    ];

    const registered = routers.flatMap(([prefix, router]) =>
        router.stack.flatMap(({ route }) => {
            if (!route) return [];
            const path = (prefix + route.path).replace(/\/$/, "").replace(/:(\w+)/g, "{$1}");
            return [`${route.stack.at(-1)!.method} ${path}`];
        }),
    );
    const documented = Object.entries(openapi.paths).flatMap(([path, methods]) =>
        Object.keys(methods).map((method) => `${method} ${path}`),
    );

    assert.deepEqual(documented.sort(), registered.sort());
});
