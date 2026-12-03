import { PrismaContext, PrismaInstance } from "./PrismaInstance";

export class OrderItemOperations {
    private static db: PrismaContext = PrismaInstance.getInstance();
}
