import { SignJWT, jwtVerify } from "jose";
import type { Role } from "@prisma/client";
import { cookies } from "next/headers";
import { env } from "../env";
import { SESSION_AUDIENCE, SESSION_COOKIE, SESSION_ISSUER } from "./constants";
import type { SessionUser } from "./types";

export { SESSION_COOKIE } from "./constants";
const SESSION_DURATION_SECONDS = 60 * 60 * 8;
const secret = new TextEncoder().encode(env.AUTH_SECRET);

export async function createSessionToken(user: SessionUser) {
  return new SignJWT({ email: user.email, role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setIssuer(SESSION_ISSUER)
    .setAudience(SESSION_AUDIENCE)
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(secret);
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: ["HS256"], issuer: SESSION_ISSUER, audience: SESSION_AUDIENCE });
    const role = payload.role;
    const email = payload.email;
    if (typeof payload.sub !== "string" || typeof email !== "string" || typeof role !== "string") {
      return null;
    }
    return { id: payload.sub, email, role: role as Role };
  } catch {
    return null;
  }
}

export async function getCurrentSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  return token ? verifySessionToken(token) : null;
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: env.NODE_ENV === "production" && new URL(env.NEXT_PUBLIC_APP_URL).protocol === "https:",
  priority: "high" as const,
  path: "/",
  maxAge: SESSION_DURATION_SECONDS,
};
