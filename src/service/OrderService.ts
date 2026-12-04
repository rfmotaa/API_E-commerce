import { AppError } from "../errors/AppError";
import type { Order } from "../generated/prisma/client";
import { CartItemOperations } from "../repository/CartItemOperations";
import { OrderItemOperations } from "../repository/OrderItemOperations";
import { OrderOperations } from "../repository/OrderOperations";
import { PaymentOperations } from "../repository/PaymentOperations";
import { PrismaInstance } from "../repository/PrismaInstance";
import { ProductVariantOperations } from "../repository/ProductVariantOperations";
import type { CreateOrderInput, ListOrdersInput } from "../schemas/order";
import { PaymentService } from "./PaymentService";

const MAX_TOTAL_CENTS = 2_147_483_647; // limite da coluna integer

export class OrderService {
    static async create(userId: string, { shippingAddress }: CreateOrderInput) {
        const orderId = await PrismaInstance.getInstance().$transaction(async (tx) => {
            const cart = await CartItemOperations.findManyByUser(userId, tx);
            if (!cart.length) throw new AppError("CONFLICT", "Carrinho vazio");
            if (cart.some((item) => !item.variant.product.active)) {
                throw new AppError("CONFLICT", "O carrinho tem produto indisponível");
            }

            // Se outra requisição já consumiu o carrinho, a contagem difere e tudo é desfeito.
            const removed = await CartItemOperations.deleteMany(userId, cart.map((item) => item.id), tx);
            if (removed !== cart.length) throw new AppError("CONFLICT", "O carrinho mudou, tente novamente");

            // Ordem fixa de bloqueio evita deadlock entre pedidos simultâneos.
            const items = [...cart].sort((a, b) => a.variantId.localeCompare(b.variantId));
            for (const { variantId, quantity, variant } of items) {
                const updated = await ProductVariantOperations.decrementStock(variantId, quantity, tx);
                if (!updated) throw new AppError("CONFLICT", `Estoque insuficiente: ${variant.sku}`);
            }

            const totalCents = items.reduce((total, item) => total + item.variant.product.priceCents * item.quantity, 0);
            if (totalCents > MAX_TOTAL_CENTS) throw new AppError("CONFLICT", "Valor do pedido acima do limite");

            const order = await OrderOperations.create(
                {
                    userId,
                    totalCents,
                    shippingZipCode: shippingAddress.zipCode,
                    shippingStreet: shippingAddress.street,
                    shippingNumber: shippingAddress.number,
                    shippingComplement: shippingAddress.complement,
                    shippingDistrict: shippingAddress.district,
                    shippingCity: shippingAddress.city,
                    shippingState: shippingAddress.state,
                },
                tx,
            );
            await OrderItemOperations.createMany(
                items.map(({ variantId, quantity, variant }) => ({
                    orderId: order.id,
                    variantId,
                    quantity,
                    unitPriceCents: variant.product.priceCents,
                })),
                tx,
            );
            return order.id;
        });
        return OrderService.getById(userId, orderId);
    }

    static async list(userId: string, { page, limit, status }: ListOrdersInput) {
        const [orders, total] = await Promise.all([
            OrderOperations.findManyByUser(userId, status, (page - 1) * limit, limit),
            OrderOperations.countByUser(userId, status),
        ]);
        return { data: orders.map(OrderService.toSummary), page, limit, total };
    }

    static async getById(userId: string, orderId: string) {
        const order = await OrderOperations.findById(orderId, userId);
        if (!order) throw new AppError("NOT_FOUND", "Pedido não encontrado");

        return {
            ...OrderService.toSummary(order),
            items: order.items.map(({ variantId, quantity, unitPriceCents, variant }) => ({
                variantId,
                productName: variant.product.name,
                size: variant.size,
                color: variant.color,
                quantity,
                unitPriceCents,
            })),
            shippingAddress: {
                zipCode: order.shippingZipCode,
                street: order.shippingStreet,
                number: order.shippingNumber,
                complement: order.shippingComplement,
                district: order.shippingDistrict,
                city: order.shippingCity,
                state: order.shippingState,
            },
        };
    }

    static async cancel(userId: string, orderId: string) {
        const sessionIds = await PrismaInstance.getInstance().$transaction(async (tx) => {
            const cancelled = await OrderOperations.cancelIfPending(orderId, userId, tx);
            const order = await OrderOperations.findById(orderId, userId, tx);
            if (!order) throw new AppError("NOT_FOUND", "Pedido não encontrado");
            if (!cancelled) throw new AppError("CONFLICT", "Apenas pedidos pendentes podem ser cancelados");

            for (const { variantId, quantity } of order.items) {
                await ProductVariantOperations.incrementStock(variantId, quantity, tx);
            }
            return PaymentOperations.cancelPendingByOrder(orderId, tx);
        });
        await PaymentService.expireSessions(sessionIds);
        return OrderService.getById(userId, orderId);
    }

    private static toSummary({ id, status, totalCents, createdAt }: Order) {
        return { id, status, totalCents, createdAt };
    }
}
