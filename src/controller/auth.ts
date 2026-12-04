import { Router } from "express";
import { authenticate } from "../middlewares/authenticate";
import { loginSchema, registerSchema } from "../schemas/auth";
import { AuthService } from "../service/AuthService";

export const authController = Router();

authController.post("/register", async (req, res) => {
    const data = registerSchema.parse(req.body);
    res.status(201).json(await AuthService.register(data));
});

authController.post("/login", async (req, res) => {
    const data = loginSchema.parse(req.body);
    res.json(await AuthService.login(data, req.ip ?? ""));
});

authController.post("/logout", authenticate, async (req, res) => {
    await AuthService.logout(req.auth!.sessionId);
    res.status(204).end();
});

authController.get("/me", authenticate, async (req, res) => {
    res.json(await AuthService.me(req.auth!.userId));
});
