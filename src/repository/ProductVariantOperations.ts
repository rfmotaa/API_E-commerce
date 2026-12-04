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
}
