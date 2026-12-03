import { PrismaContext, PrismaInstance } from "./PrismaInstance";

export class CartItemOperations {
    private static db: PrismaContext = PrismaInstance.getInstance();
}
