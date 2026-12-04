import assert from "node:assert/strict";
import { test } from "node:test";
import Stripe from "stripe";
import { StripeGateway } from "../src/gateway/StripeGateway";

test("webhook: aceita assinatura válida e recusa corpo adulterado ou segredo errado", () => {
    const secret = "whsec_teste";
    process.env.STRIPE_WEBHOOK_SECRET = secret;
    const payload = JSON.stringify({ id: "evt_1", type: "checkout.session.completed" });
    const sign = (key: string) => Stripe.webhooks.generateTestHeaderString({ payload, secret: key });
    const invalid = { code: "VALIDATION_ERROR" };

    assert.equal(StripeGateway.constructEvent(Buffer.from(payload), sign(secret)).id, "evt_1");
    assert.throws(() => StripeGateway.constructEvent(Buffer.from(payload + " "), sign(secret)), invalid);
    assert.throws(() => StripeGateway.constructEvent(Buffer.from(payload), sign("whsec_outro")), invalid);
});

test("gateway recusa chave ausente ou de produção sem chamar a Stripe", async () => {
    const unavailable = { code: "SERVICE_UNAVAILABLE" };
    delete process.env.STRIPE_SECRET_KEY;
    await assert.rejects(StripeGateway.expireCheckoutSession("cs_x"), unavailable);
    process.env.STRIPE_SECRET_KEY = "sk_live_exemplo";
    await assert.rejects(StripeGateway.expireCheckoutSession("cs_x"), unavailable);
});
