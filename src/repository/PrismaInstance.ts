import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, Prisma } from "../generated/prisma/client";

export type PrismaContext = PrismaClient | Prisma.TransactionClient

export class PrismaInstance {
    private static instance: PrismaClient | undefined;

    private constructor() {}

    static getInstance(): PrismaClient {
        if (!PrismaInstance.instance) {
            const connectionString = process.env.DATABASE_URL;
            if (!connectionString) throw new Error("DATABASE_URL não definida");

            PrismaInstance.instance = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
        }
        return PrismaInstance.instance;
    }
}
