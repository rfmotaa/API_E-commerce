import { z } from "zod";
import { PaymentStatus } from "../generated/prisma/enums";

export const listPaymentsSchema = z.object({
    page: z.coerce.number().int().min(1).max(100_000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(PaymentStatus).optional(),
});

export type ListPaymentsInput = z.infer<typeof listPaymentsSchema>;
