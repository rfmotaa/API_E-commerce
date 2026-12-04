import { Prisma } from "../generated/prisma/client";
import { PrismaContext, PrismaInstance } from "./PrismaInstance";

export class ProductOperations {
    private static db: PrismaContext = PrismaInstance.getInstance();

    static async findManyActive(
        category: string | undefined,
        skip: number,
        take: number,
        cx: PrismaContext = ProductOperations.db,
    ) {
        return cx.product.findMany({
            where: ProductOperations.activeFilter(category),
            include: { category: true },
            orderBy: [{ name: "asc" }, { id: "asc" }],
            skip,
            take,
        });
    }

    static async countActive(category: string | undefined, cx: PrismaContext = ProductOperations.db) {
        return cx.product.count({ where: ProductOperations.activeFilter(category) });
    }

    static async findActiveById(id: string, cx: PrismaContext = ProductOperations.db) {
        return cx.product.findFirst({
            where: { id, active: true },
            include: { category: true, variants: { orderBy: { sku: "asc" } } },
        });
    }

    static async findById(id: string, cx: PrismaContext = ProductOperations.db) {
        return cx.product.findUnique({ where: { id } });
    }

    static async create(data: Prisma.ProductUncheckedCreateInput, cx: PrismaContext = ProductOperations.db) {
        return cx.product.create({ data, include: { category: true } });
    }

    static async update(id: string, data: Prisma.ProductUncheckedUpdateInput, cx: PrismaContext = ProductOperations.db) {
        return cx.product.update({ where: { id }, data, include: { category: true } });
    }

    private static activeFilter(category: string | undefined): Prisma.ProductWhereInput {
        return { active: true, category: category ? { slug: category } : undefined };
    }
}
