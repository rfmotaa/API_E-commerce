import type { RequestHandler } from "express";
import { AppError } from "../errors/AppError";
import type { UserRole } from "../generated/prisma/enums";

export const authorize =
    (...roles: UserRole[]): RequestHandler =>
    (req, _res, next) => {
        if (!req.auth) throw new AppError("UNAUTHORIZED", "Não autenticado");
        if (!roles.includes(req.auth.role)) throw new AppError("FORBIDDEN", "Acesso negado");
        next();
    };
