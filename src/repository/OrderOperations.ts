import { Prisma } from "../generated/prisma/client";
import type { OrderStatus } from "../generated/prisma/enums";
import { PrismaContext, PrismaInstance } from "./PrismaInstance";

export class OrderOperations {
    private static db: PrismaContext = PrismaInstance.getInstance();

    static async create(data: Prisma.OrderUncheckedCreateInput, cx: PrismaContext = OrderOperations.db) {
        return cx.order.create({ data });
    }

    static async findById(id: string, userId: string, cx: PrismaContext = OrderOperations.db) {
        return cx.order.findFirst({
            where: { id, userId },
            include: { items: { include: { variant: { include: { product: true } } }, orderBy: { variantId: "asc" } } },
        });
    }

    static async findManyByUser(
        userId: string,
        status: OrderStatus | undefined,
        skip: number,
        take: number,
        cx: PrismaContext = OrderOperations.db,
    ) {
        return cx.order.findMany({
            where: { userId, status },
            orderBy: [{ createdAt: "desc" }, { id: "asc" }],
            skip,
            take,
        });
    }

    static async countByUser(userId: string, status: OrderStatus | undefined, cx: PrismaContext = OrderOperations.db) {
        return cx.order.count({ where: { userId, status } });
    }

    static async cancelIfPending(id: string, userId: string, cx: PrismaContext = OrderOperations.db) {
        const { count } = await cx.order.updateMany({
            where: { id, userId, status: "PENDING_PAYMENT" },
            data: { status: "CANCELLED" },
        });
        return count;
    }

    /** Trava a linha do pedido até o fim da transação, se ele ainda estiver pendente. */
    static async lockIfPending(id: string, cx: PrismaContext = OrderOperations.db) {
        const { count } = await cx.order.updateMany({
            where: { id, status: "PENDING_PAYMENT" },
            data: { status: "PENDING_PAYMENT" },
        });
        return count;
    }

    static async markPaidIfPending(id: string, cx: PrismaContext = OrderOperations.db) {
        const { count } = await cx.order.updateMany({
            where: { id, status: "PENDING_PAYMENT" },
            data: { status: "PAID" },
        });
        return count;
    }
}
