import { PrismaContext, PrismaInstance } from "./PrismaInstance";

export class ProductVariantOperations {
    private static db: PrismaContext = PrismaInstance.getInstance();
}
