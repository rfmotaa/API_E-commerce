import { Prisma } from "../generated/prisma/client";
import { PrismaContext, PrismaInstance } from "./PrismaInstance";

export class OrderItemOperations {
    private static db: PrismaContext = PrismaInstance.getInstance();

    static async createMany(data: Prisma.OrderItemCreateManyInput[], cx: PrismaContext = OrderItemOperations.db) {
        return cx.orderItem.createMany({ data });
    }
}
