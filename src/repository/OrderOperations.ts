import { PrismaContext, PrismaInstance } from "./PrismaInstance";

export class OrderOperations {
    private static db: PrismaContext = PrismaInstance.getInstance();
}
