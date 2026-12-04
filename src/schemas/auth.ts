import { z } from "zod";

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));

export const registerSchema = z.object({
    name: z.string().trim().min(2).max(120),
    email,
    password: z
        .string()
        .min(8)
        .refine((value) => Buffer.byteLength(value) <= 72, "Senha longa demais"),
    cpf: z.string().regex(/^\d{11}$/, "CPF deve ter 11 dígitos"),
    phone: z.string().regex(/^\d{10,11}$/, "Telefone deve ter 10 ou 11 dígitos"),
});

export const loginSchema = z.object({
    email,
    password: z.string().min(1).max(72),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
