import { PrismaContext, PrismaInstance } from "./PrismaInstance";

export class CategoryOperations {
    private static db: PrismaContext = PrismaInstance.getInstance();
}
