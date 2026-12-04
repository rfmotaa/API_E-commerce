import { PrismaContext, PrismaInstance } from "./PrismaInstance";

export class CartItemOperations {
    private static db: PrismaContext = PrismaInstance.getInstance();

    static async findManyByUser(userId: string, cx: PrismaContext = CartItemOperations.db) {
        return cx.cartItem.findMany({
            where: { userId },
            include: { variant: { include: { product: true } } },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        });
    }

    static async findById(id: string, userId: string, cx: PrismaContext = CartItemOperations.db) {
        return cx.cartItem.findFirst({
            where: { id, userId },
            include: { variant: { include: { product: true } } },
        });
    }

    static async findByVariant(userId: string, variantId: string, cx: PrismaContext = CartItemOperations.db) {
        return cx.cartItem.findUnique({ where: { userId_variantId: { userId, variantId } } });
    }

    static async upsert(userId: string, variantId: string, quantity: number, cx: PrismaContext = CartItemOperations.db) {
        return cx.cartItem.upsert({
            where: { userId_variantId: { userId, variantId } },
            create: { userId, variantId, quantity },
            update: { quantity },
        });
    }

    static async updateQuantity(id: string, quantity: number, cx: PrismaContext = CartItemOperations.db) {
        return cx.cartItem.update({ where: { id }, data: { quantity } });
    }

    static async delete(id: string, userId: string, cx: PrismaContext = CartItemOperations.db) {
        const { count } = await cx.cartItem.deleteMany({ where: { id, userId } });
        return count;
    }

    static async deleteMany(userId: string, ids: string[], cx: PrismaContext = CartItemOperations.db) {
        const { count } = await cx.cartItem.deleteMany({ where: { userId, id: { in: ids } } });
        return count;
    }
}
