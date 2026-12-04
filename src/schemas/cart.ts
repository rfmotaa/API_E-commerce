import { z } from "zod";

export const MAX_ITEM_QUANTITY = 99;

const quantity = z.number().int().min(1).max(MAX_ITEM_QUANTITY);

export const addCartItemSchema = z.object({ variantId: z.uuid(), quantity });
export const updateCartItemSchema = z.object({ quantity });

export type AddCartItemInput = z.infer<typeof addCartItemSchema>;
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;
