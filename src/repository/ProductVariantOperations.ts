import { Prisma } from "../generated/prisma/client";
import { PrismaContext, PrismaInstance } from "./PrismaInstance";

export class ProductVariantOperations {
    private static db: PrismaContext = PrismaInstance.getInstance();

    static async create(data: Prisma.ProductVariantUncheckedCreateInput, cx: PrismaContext = ProductVariantOperations.db) {
        return cx.productVariant.create({ data });
    }

    static async findById(id: string, cx: PrismaContext = ProductVariantOperations.db) {
        return cx.productVariant.findUnique({ where: { id }, include: { product: true } });
    }

    static async decrementStock(id: string, quantity: number, cx: PrismaContext = ProductVariantOperations.db) {
        const { count } = await cx.productVariant.updateMany({
            where: { id, stock: { gte: quantity } },
            data: { stock: { decrement: quantity } },
        });
        return count;
    }

    static async incrementStock(id: string, quantity: number, cx: PrismaContext = ProductVariantOperations.db) {
        return cx.productVariant.update({ where: { id }, data: { stock: { increment: quantity } } });
    }
}
