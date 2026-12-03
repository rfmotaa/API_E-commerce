import { PrismaContext, PrismaInstance } from "./PrismaInstance";

export class ProductOperations {
    private static db: PrismaContext = PrismaInstance.getInstance();
}
