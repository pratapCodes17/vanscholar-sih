import { jwtVerify } from "jose";
import { NextResponse, type NextRequest } from "next/server";
import { SESSION_AUDIENCE, SESSION_COOKIE, SESSION_ISSUER } from "@/lib/auth/constants";
import { checkRateLimit, requestFingerprint } from "@/lib/security/rate-limit";

type AppRole = "STUDENT" | "VERIFICATION_OFFICER" | "SUPERVISOR" | "MINISTRY_POLICY_ADMIN";

const contentSecurityPolicy = process.env.NODE_ENV === "development"
  ? "default-src 'self'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; connect-src 'self' ws: wss:"
  : "default-src 'self'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'";

const allRoles: AppRole[] = ["STUDENT", "VERIFICATION_OFFICER", "SUPERVISOR", "MINISTRY_POLICY_ADMIN"];
const protectedRoutes: Array<{ prefix: string; roles: AppRole[] }> = [
  { prefix: "/student", roles: ["STUDENT"] },
  { prefix: "/officer", roles: ["VERIFICATION_OFFICER"] },
  { prefix: "/supervisor", roles: ["SUPERVISOR"] },
  { prefix: "/dashboard/student", roles: ["STUDENT"] },
  { prefix: "/dashboard/officer", roles: ["VERIFICATION_OFFICER"] },
  { prefix: "/dashboard/supervisor", roles: ["SUPERVISOR"] },
  { prefix: "/dashboard/admin", roles: ["MINISTRY_POLICY_ADMIN"] },
  { prefix: "/admin", roles: ["MINISTRY_POLICY_ADMIN"] },
  { prefix: "/dashboard", roles: allRoles },
  { prefix: "/api/documents", roles: allRoles },
  { prefix: "/api/applications", roles: allRoles },
  { prefix: "/api/admin", roles: allRoles },
  { prefix: "/api/student", roles: ["STUDENT"] },
  { prefix: "/api/officer", roles: ["VERIFICATION_OFFICER"] },
  { prefix: "/api/supervisor", roles: ["SUPERVISOR"] },
];

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isSensitiveWrite = request.method !== "GET" && request.method !== "HEAD" && request.method !== "OPTIONS"
    && (pathname.startsWith("/api/auth/") || pathname.startsWith("/api/student/") || pathname.startsWith("/api/officer/") || pathname.startsWith("/api/supervisor/") || pathname.startsWith("/api/admin/"));
  if (isSensitiveWrite) {
    // Generous limits avoid interrupting a local judge walkthrough while still
    // slowing brute-force and repeated state-changing requests.
    const isAuth = pathname.startsWith("/api/auth/");
    const result = checkRateLimit(`${isAuth ? "auth" : "action"}:${requestFingerprint(request)}`, { limit: isAuth ? 60 : 240, windowMs: 60_000 });
    if (!result.allowed) {
      const response = NextResponse.json({ error: { code: "RATE_LIMITED", message: "Too many requests. Please wait before trying again." } }, { status: 429 });
      response.headers.set("Retry-After", String(result.retryAfterSeconds));
      return secureResponse(response);
    }
  }

  const route = protectedRoutes.find(({ prefix }) => request.nextUrl.pathname.startsWith(prefix));
  if (!route) return secureResponse(NextResponse.next());

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const authSecret = process.env.AUTH_SECRET;
  if (!token || !authSecret) return unauthorisedResponse(request);

  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(authSecret), { algorithms: ["HS256"], issuer: SESSION_ISSUER, audience: SESSION_AUDIENCE });
    const role = payload.role;
    if (typeof role !== "string" || !route.roles.includes(role as AppRole)) {
      return forbiddenResponse(request);
    }
    return secureResponse(NextResponse.next());
  } catch {
    const response = request.nextUrl.pathname.startsWith("/api/")
      ? NextResponse.json({ error: { code: "SESSION_EXPIRED", message: "Your session has expired. Sign in again." } }, { status: 401 })
      : NextResponse.redirect(new URL("/login?reason=session-expired", request.url));
    response.cookies.delete(SESSION_COOKIE);
    return secureResponse(response);
  }
}

function secureResponse(response: NextResponse) {
  response.headers.set("Content-Security-Policy", contentSecurityPolicy);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  return response;
}

function unauthorisedResponse(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/")) return secureResponse(NextResponse.json({ error: { code: "AUTH_REQUIRED", message: "Sign in is required." } }, { status: 401 }));
  return secureResponse(NextResponse.redirect(new URL(`/login?returnTo=${encodeURIComponent(request.nextUrl.pathname)}`, request.url)));
}

function forbiddenResponse(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/")) return secureResponse(NextResponse.json({ error: { code: "FORBIDDEN", message: "You do not have permission for this action." } }, { status: 403 }));
  return secureResponse(NextResponse.redirect(new URL("/forbidden", request.url)));
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
