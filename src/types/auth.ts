import type { UserRole } from "../generated/prisma/enums";

export type AuthContext = {
    userId: string;
    role: UserRole;
    sessionId: string;
};
