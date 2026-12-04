import assert from "node:assert/strict";
import { test } from "node:test";
import { updateProductSchema } from "../src/schemas/product";

test("PATCH de produto não preenche campos omitidos e recusa corpo vazio", () => {
    assert.deepEqual(updateProductSchema.parse({ priceCents: 100 }), { priceCents: 100 });
    assert.equal(updateProductSchema.safeParse({}).success, false);
    assert.equal(updateProductSchema.safeParse({ campoDesconhecido: 1 }).success, false);
});
