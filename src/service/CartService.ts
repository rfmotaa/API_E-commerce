import { AppError } from "../errors/AppError";
import { CartItemOperations } from "../repository/CartItemOperations";
import { ProductVariantOperations } from "../repository/ProductVariantOperations";
import { AddCartItemInput, MAX_ITEM_QUANTITY, UpdateCartItemInput } from "../schemas/cart";

export class CartService {
    static async get(userId: string) {
        const cartItems = await CartItemOperations.findManyByUser(userId);
        const items = cartItems.map(({ id, quantity, variant }) => ({
            id,
            variantId: variant.id,
            productName: variant.product.name,
            size: variant.size,
            color: variant.color,
            quantity,
            unitPriceCents: variant.product.priceCents,
            subtotalCents: variant.product.priceCents * quantity,
            available: variant.product.active && variant.stock >= quantity,
        }));
        const totalCents = items.reduce((total, item) => total + (item.available ? item.subtotalCents : 0), 0);
        return { items, totalCents };
    }

    static async addItem(userId: string, { variantId, quantity }: AddCartItemInput) {
        const variant = await ProductVariantOperations.findById(variantId);
        if (!variant || !variant.product.active) throw new AppError("NOT_FOUND", "Variação não encontrada");

        const existing = await CartItemOperations.findByVariant(userId, variantId);
        const newQuantity = (existing?.quantity ?? 0) + quantity;
        CartService.ensureQuantity(newQuantity, variant.stock);

        await CartItemOperations.upsert(userId, variantId, newQuantity);
        return CartService.get(userId);
    }

    static async updateItem(userId: string, itemId: string, { quantity }: UpdateCartItemInput) {
        const item = await CartItemOperations.findById(itemId, userId);
        if (!item) throw new AppError("NOT_FOUND", "Item não encontrado");
        if (!item.variant.product.active) throw new AppError("CONFLICT", "Produto indisponível");
        CartService.ensureQuantity(quantity, item.variant.stock);

        await CartItemOperations.updateQuantity(item.id, quantity);
        return CartService.get(userId);
    }

    static async removeItem(userId: string, itemId: string) {
        const removed = await CartItemOperations.delete(itemId, userId);
        if (!removed) throw new AppError("NOT_FOUND", "Item não encontrado");
    }

    private static ensureQuantity(quantity: number, stock: number) {
        if (quantity > MAX_ITEM_QUANTITY) {
            throw new AppError("CONFLICT", `Limite de ${MAX_ITEM_QUANTITY} unidades por item`);
        }
        if (quantity > stock) throw new AppError("CONFLICT", "Estoque insuficiente");
    }
}
