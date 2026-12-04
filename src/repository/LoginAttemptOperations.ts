import { RedisInstance } from "./RedisInstance";

export class LoginAttemptOperations {
    static async register(ip: string, email: string, windowSeconds: number): Promise<number> {
        const key = LoginAttemptOperations.key(ip, email);
        const [attempts] = await RedisInstance.run((redis) =>
            redis.multi().incr(key).expire(key, windowSeconds, "NX").exec(),
        );
        return Number(attempts);
    }

    static async clear(ip: string, email: string): Promise<void> {
        await RedisInstance.run((redis) => redis.del(LoginAttemptOperations.key(ip, email)));
    }

    private static key(ip: string, email: string) {
        return `login_attempts:${ip}:${email}`;
    }
}
