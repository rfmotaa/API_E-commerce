import { PrismaContext, PrismaInstance } from "./PrismaInstance";

export class CategoryOperations {
    private static db: PrismaContext = PrismaInstance.getInstance();

    static async findById(id: string, cx: PrismaContext = CategoryOperations.db) {
        return cx.category.findUnique({ where: { id } });
    }
}
