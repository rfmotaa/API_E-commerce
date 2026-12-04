import { z } from "zod";
import { OrderStatus } from "../generated/prisma/enums";

const text = (max: number) => z.string().trim().min(1).max(max);

export const createOrderSchema = z.object({
    shippingAddress: z.object({
        zipCode: z.string().regex(/^\d{8}$/, "CEP deve ter 8 dígitos"),
        street: text(150),
        number: text(20),
        complement: text(80).optional(),
        district: text(80),
        city: text(80),
        state: z.string().trim().toUpperCase().pipe(z.string().regex(/^[A-Z]{2}$/, "UF deve ter 2 letras")),
    }),
});

export const listOrdersSchema = z.object({
    page: z.coerce.number().int().min(1).max(100_000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(OrderStatus).optional(),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type ListOrdersInput = z.infer<typeof listOrdersSchema>;
