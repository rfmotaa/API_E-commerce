import { createClient } from "redis";

export type RedisClient = ReturnType<typeof createClient>;

export class RedisInstance {
    private static connection: Promise<RedisClient> | undefined;

    private constructor() {}

    static getInstance(): Promise<RedisClient> {
        if (!RedisInstance.connection) {
            const url = process.env.REDIS_URL;
            if (!url) throw new Error("REDIS_URL não definida");

            const client: RedisClient = createClient({
                url,
                disableOfflineQueue: true,
                socket: { connectTimeout: 2000, reconnectStrategy: false },
            });
            const reset = () => {
                RedisInstance.connection = undefined;
            };
            client.on("error", reset);
            client.on("end", reset);

            RedisInstance.connection = client.connect().then(
                () => client,
                (error) => {
                    reset();
                    throw error;
                },
            );
        }
        return RedisInstance.connection;
    }
}
