import { randomBytes } from "node:crypto";
import { createPasswordHasher, signJwt, type PasswordHasher } from "@ohrapif/framework";
import { appConfig } from "./config.ts";

export const hasher: PasswordHasher = createPasswordHasher(appConfig.auth.password.costFactor);

export function issueToken(userId: string, role: string): { token: string; expiresIn: number } {
    const lifetime = appConfig.auth.jwt.tokenLifetime;
    return { token: signJwt({ sub: userId, role }, jwtSecret(), lifetime), expiresIn: lifetime };
}

function jwtSecret(): string {
    const secret = appConfig.auth.jwt.secret;
    if (typeof secret !== "string" || secret.length < 32) {
        throw new Error("TOKEN_SECRET manquant ou trop court (32 caractères minimum)");
    }
    return secret;
}

let dummy: Promise<string> | undefined;
export function getDummyHash(): Promise<string> {
    dummy ??= hasher.hash(randomBytes(32).toString("base64"));
    return dummy;
}
