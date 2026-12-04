import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { AppError } from "../errors/AppError";
import type { User } from "../generated/prisma/client";
import { LoginAttemptOperations } from "../repository/LoginAttemptOperations";
import { SessionOperations } from "../repository/SessionOperations";
import { UserOperations } from "../repository/UserOperations";
import type { LoginInput, RegisterInput } from "../schemas/auth";
import type { AuthContext } from "../types/auth";

const SESSION_TTL_SECONDS = 60 * 60;
const BCRYPT_ROUNDS = 10;
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_WINDOW_SECONDS = 15 * 60;
const DUMMY_HASH = bcrypt.hashSync("senha-inexistente", BCRYPT_ROUNDS);

export type PublicUser = Pick<User, "id" | "name" | "email" | "role">;

export class AuthService {
    static async register({ password, ...data }: RegisterInput): Promise<PublicUser> {
        const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
        const user = await UserOperations.create({ ...data, passwordHash });
        return AuthService.toPublicUser(user);
    }

    static async login({ email, password }: LoginInput, ip: string): Promise<{ token: string }> {
        const attempts = await LoginAttemptOperations.register(ip, email, LOGIN_WINDOW_SECONDS);
        if (attempts > MAX_LOGIN_ATTEMPTS) {
            throw new AppError("TOO_MANY_REQUESTS", "Muitas tentativas de login. Tente novamente mais tarde");
        }

        const user = await UserOperations.findByEmail(email);
        const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
        if (!user || !passwordMatches) throw new AppError("UNAUTHORIZED", "Credenciais inválidas");

        await LoginAttemptOperations.clear(ip, email);

        const sessionId = await SessionOperations.create({ userId: user.id, role: user.role }, SESSION_TTL_SECONDS);
        const token = jwt.sign({ sid: sessionId }, AuthService.jwtSecret(), {
            algorithm: "HS256",
            subject: user.id,
            expiresIn: SESSION_TTL_SECONDS,
        });
        return { token };
    }

    static async authenticate(token: string): Promise<AuthContext> {
        const { sub, sid } = AuthService.verifyToken(token);
        const session = await SessionOperations.find(sid);
        if (!session || session.userId !== sub) throw new AppError("UNAUTHORIZED", "Sessão expirada ou encerrada");
        return { userId: session.userId, role: session.role, sessionId: sid };
    }

    static async logout(sessionId: string): Promise<void> {
        await SessionOperations.delete(sessionId);
    }

    static async me(userId: string): Promise<PublicUser> {
        const user = await UserOperations.findById(userId);
        if (!user) throw new AppError("NOT_FOUND", "Usuário não encontrado");
        return AuthService.toPublicUser(user);
    }

    private static verifyToken(token: string): { sub: string; sid: string } {
        const secret = AuthService.jwtSecret();
        try {
            const payload = jwt.verify(token, secret, { algorithms: ["HS256"] });
            if (typeof payload !== "string" && typeof payload.sub === "string" && typeof payload.sid === "string") {
                return { sub: payload.sub, sid: payload.sid };
            }
        } catch {
            // assinatura inválida ou token expirado cai no 401
        }
        throw new AppError("UNAUTHORIZED", "Token inválido");
    }

    private static jwtSecret(): string {
        const secret = process.env.JWT_SECRET;
        if (!secret) throw new Error("JWT_SECRET não definida");
        return secret;
    }

    private static toPublicUser({ id, name, email, role }: User): PublicUser {
        return { id, name, email, role };
    }
}
