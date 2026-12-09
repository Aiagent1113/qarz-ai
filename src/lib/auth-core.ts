import crypto from "crypto";

export type Role = "owner" | "manager" | "seller";

export interface SessionPayload {
  userId: string;
  shopId: string | null;
  role: Role | "customer";
  exp: number;
}

const DEV_FALLBACK_SECRET = "qarz-ai-local-dev-secret-change-in-production";

export function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret && secret.length >= 16) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be set to a strong secret in production");
  }
  return DEV_FALLBACK_SECRET;
}

function sign(data: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(data)
    .digest("base64url");
}

function timingSafeEquals(a: string, b: string): boolean {
  const aBuf = Buffer.from(a);
  const bBuf = Buffer.from(b);
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 180;
export const SESSION_TTL_MS = SESSION_TTL_SECONDS * 1000;
export const SESSION_REFRESH_THRESHOLD_MS = 1000 * 60 * 60 * 24 * 150;

export function encodeSession(payload: Omit<SessionPayload, "exp">): string {
  const full: SessionPayload = {
    ...payload,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const body = Buffer.from(JSON.stringify(full)).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function shouldRefreshSession(payload: SessionPayload, now = Date.now()): boolean {
  return payload.exp - now < SESSION_REFRESH_THRESHOLD_MS;
}

export function decodeSession(token: string | undefined): SessionPayload | null {
  if (!token || !token.includes(".")) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  try {
    if (!timingSafeEquals(sign(body), sig)) return null;
    const parsed = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!parsed.userId || typeof parsed.exp !== "number" || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function extractBearerToken(authHeader: string | null | undefined): string | undefined {
  if (!authHeader) return undefined;
  const match = authHeader.trim().match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();
  return token || undefined;
}

export function canCancelDebt(role: Role | "customer"): boolean {
  return role === "owner" || role === "manager";
}

export function canViewReports(role: Role | "customer"): boolean {
  return role === "owner" || role === "manager" || role === "seller";
}

export function canManageStaff(role: Role | "customer"): boolean {
  return role === "owner" || role === "manager";
}

export function canUseAdvisor(role: Role | "customer"): boolean {
  return role === "owner" || role === "manager" || role === "seller";
}

export function canResetDemo(role: Role | "customer"): boolean {
  return role === "owner";
}
