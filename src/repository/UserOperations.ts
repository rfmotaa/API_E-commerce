import { Prisma } from "../generated/prisma/client";
import { PrismaInstance } from "./PrismaInstance";
import { PrismaContext } from "./PrismaInstance";

export class UserOperations {
    private static db: PrismaContext = PrismaInstance.getInstance()

    static async create(data: Prisma.UserCreateInput, cx: PrismaContext = UserOperations.db) {
        return cx.user.create({ data });
    }
}
