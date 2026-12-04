import type { ErrorRequestHandler, RequestHandler } from "express";
import type {} from "pino-http";
import { ZodError } from "zod";
import { AppError, ErrorCode } from "../errors/AppError";
import { Prisma } from "../generated/prisma/client";

const HTTP_STATUS: Record<ErrorCode, number> = {
    VALIDATION_ERROR: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    CONFLICT: 409,
    TOO_MANY_REQUESTS: 429,
    SERVICE_UNAVAILABLE: 503,
    GATEWAY_ERROR: 502,
};

function toAppError(error: unknown): AppError | undefined {
    if (error instanceof AppError) return error;

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002") return new AppError("CONFLICT", "Registro já existe");
        if (error.code === "P2025") return new AppError("NOT_FOUND", "Registro não encontrado");
    }
}

export const notFound: RequestHandler = () => {
    throw new AppError("NOT_FOUND", "Rota não encontrada");
};

export const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
    if (res.headersSent) return next(error);

    if (error instanceof ZodError) {
        const details = error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message }));
        res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Dados inválidos", details } });
        return;
    }

    const appError = toAppError(error);
    if (appError) {
        res.status(HTTP_STATUS[appError.code]).json({ error: { code: appError.code, message: appError.message } });
        return;
    }

    const status = Number(error?.status);
    if (status >= 400 && status < 500) {
        res.status(status).json({ error: { code: "BAD_REQUEST", message: "Requisição inválida" } });
        return;
    }

    req.log?.error({ err: error }, "Erro não tratado");
    res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Erro interno" } });
};
