import { randomUUID } from "node:crypto";
import type { UserRole } from "../generated/prisma/enums";
import { RedisInstance } from "./RedisInstance";

export type Session = {
    userId: string;
    role: UserRole;
};

export class SessionOperations {
    static async create(session: Session, ttlSeconds: number): Promise<string> {
        const sessionId = randomUUID();
        await RedisInstance.run((redis) =>
            redis.set(SessionOperations.key(sessionId), JSON.stringify(session), {
                expiration: { type: "EX", value: ttlSeconds },
            }),
        );
        return sessionId;
    }

    static async find(sessionId: string): Promise<Session | null> {
        const value = await RedisInstance.run((redis) => redis.get(SessionOperations.key(sessionId)));
        return value ? (JSON.parse(value) as Session) : null;
    }

    static async delete(sessionId: string): Promise<void> {
        await RedisInstance.run((redis) => redis.del(SessionOperations.key(sessionId)));
    }

    private static key(sessionId: string) {
        return `session:${sessionId}`;
    }
}
