import type { RequestHandler } from "express";
import { AppError } from "../errors/AppError";
import { AuthService } from "../service/AuthService";

export const authenticate: RequestHandler = async (req, _res, next) => {
    const [scheme, token] = req.headers.authorization?.split(" ") ?? [];
    if (scheme !== "Bearer" || !token) throw new AppError("UNAUTHORIZED", "Token não informado");

    req.auth = await AuthService.authenticate(token);
    next();
};
