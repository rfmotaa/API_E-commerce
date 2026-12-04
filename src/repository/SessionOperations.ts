import { randomUUID } from "node:crypto";
import { AppError } from "../errors/AppError";
import type { UserRole } from "../generated/prisma/enums";
import { RedisClient, RedisInstance } from "./RedisInstance";

export type Session = {
    userId: string;
    role: UserRole;
};

export class SessionOperations {
    static async create(session: Session, ttlSeconds: number): Promise<string> {
        const sessionId = randomUUID();
        await SessionOperations.run((redis) =>
            redis.set(SessionOperations.key(sessionId), JSON.stringify(session), {
                expiration: { type: "EX", value: ttlSeconds },
            }),
        );
        return sessionId;
    }

    static async find(sessionId: string): Promise<Session | null> {
        const value = await SessionOperations.run((redis) => redis.get(SessionOperations.key(sessionId)));
        return value ? (JSON.parse(value) as Session) : null;
    }

    static async delete(sessionId: string): Promise<void> {
        await SessionOperations.run((redis) => redis.del(SessionOperations.key(sessionId)));
    }

    private static key(sessionId: string) {
        return `session:${sessionId}`;
    }

    private static async run<T>(command: (redis: RedisClient) => Promise<T>): Promise<T> {
        try {
            return await command(await RedisInstance.getInstance());
        } catch (error) {
            console.error("Falha no Redis:", error);
            throw new AppError("SERVICE_UNAVAILABLE", "Serviço de sessão indisponível");
        }
    }
}
