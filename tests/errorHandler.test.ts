import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import express from "express";
import { z } from "zod";
import { AppError } from "../src/errors/AppError";
import { Prisma } from "../src/generated/prisma/client";
import { errorHandler, notFound } from "../src/middlewares/errorHandler";

const app = express();
app.use(express.json({ limit: "1kb" }));
app.post("/validate", (req, res) => {
    res.json(z.object({ name: z.string() }).parse(req.body));
});
app.get("/conflict", async () => {
    throw new AppError("CONFLICT", "duplicado");
});
app.get("/prisma", async () => {
    throw new Prisma.PrismaClientKnownRequestError("x", { code: "P2002", clientVersion: "test" });
});
app.get("/crash", async () => {
    throw new Error("segredo interno");
});
app.use(notFound);
app.use(errorHandler);

test("converte erros no status e formato corretos", async (t) => {
    const server = app.listen(0);
    t.after(() => server.close());
    const base = `http://localhost:${(server.address() as AddressInfo).port}`;
    const post = (body: string) => ({ method: "POST", body, headers: { "content-type": "application/json" } });

    const cases: [string, RequestInit, number, string][] = [
        ["/validate", post("{}"), 400, "VALIDATION_ERROR"],
        ["/validate", post("{invalido"), 400, "BAD_REQUEST"],
        ["/validate", post(JSON.stringify({ name: "a".repeat(2000) })), 413, "BAD_REQUEST"],
        ["/conflict", {}, 409, "CONFLICT"],
        ["/prisma", {}, 409, "CONFLICT"],
        ["/nao-existe", {}, 404, "NOT_FOUND"],
        ["/crash", {}, 500, "INTERNAL_ERROR"],
    ];

    for (const [path, init, status, code] of cases) {
        const res = await fetch(base + path, init);
        const text = await res.text();
        assert.equal(res.status, status, path);
        assert.equal(JSON.parse(text).error.code, code, path);
        assert.ok(!text.includes("segredo"), "não pode vazar detalhe interno");
    }
});
