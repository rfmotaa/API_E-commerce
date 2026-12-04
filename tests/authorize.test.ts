import assert from "node:assert/strict";
import { test } from "node:test";
import type { Request, Response } from "express";
import { authorize } from "../src/middlewares/authorize";

test("authorize libera apenas o papel permitido", () => {
    const run = (role?: "ADMIN" | "CUSTOMER") => {
        let passed = false;
        const req = { auth: role && { userId: "u", role, sessionId: "s" } } as Request;
        authorize("ADMIN")(req, {} as Response, () => (passed = true));
        return passed;
    };

    assert.equal(run("ADMIN"), true);
    assert.throws(() => run("CUSTOMER"), { code: "FORBIDDEN" });
    assert.throws(() => run(), { code: "UNAUTHORIZED" });
});
