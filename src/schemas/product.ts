import { z } from "zod";

export const listProductsSchema = z.object({
    page: z.coerce.number().int().min(1).max(100_000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    category: z.string().max(60).optional(),
});

export const idParamSchema = z.object({ id: z.uuid() });

const productFields = z.object({
    categoryId: z.uuid(),
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(2000),
    priceCents: z.number().int().positive().max(100_000_000),
});

export const createProductSchema = productFields.extend({
    description: productFields.shape.description.default(""),
});

export const updateProductSchema = productFields
    .extend({ active: z.boolean() })
    .partial()
    .refine((data) => Object.keys(data).length > 0, "Informe ao menos um campo");

export const createVariantSchema = z.object({
    size: z.string().trim().min(1).max(10),
    color: z.string().trim().min(1).max(30),
    sku: z.string().trim().min(1).max(40),
    stock: z.number().int().min(0).max(1_000_000),
});

export type ListProductsInput = z.infer<typeof listProductsSchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type CreateVariantInput = z.infer<typeof createVariantSchema>;
