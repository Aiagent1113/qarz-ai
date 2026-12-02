import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "./prisma";

const COOKIE_NAME = "qarz_ai_session";
const SECRET =
  process.env.SESSION_SECRET || "qarz-ai-local-dev-secret-change-in-production";

export type Role = "owner" | "manager" | "seller";

export interface SessionPayload {
  userId: string;
  shopId: string;
  role: Role;
  exp: number;
}

function sign(data: string): string {
  return crypto.createHmac("sha256", SECRET).update(data).digest("base64url");
}

export function encodeSession(payload: Omit<SessionPayload, "exp">): string {
  const full: SessionPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 30,
  };
  const body = Buffer.from(JSON.stringify(full)).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function decodeSession(token: string | undefined): SessionPayload | null {
  if (!token || !token.includes(".")) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig || sign(body) !== sig) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8")
    ) as SessionPayload;
    if (parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  const payload = decodeSession(token);
  if (!payload) return null;

  const membership = await prisma.shopMember.findUnique({
    where: {
      shopId_userId: {
        shopId: payload.shopId,
        userId: payload.userId,
      },
    },
    include: {
      user: true,
      shop: true,
    },
  });

  if (!membership || membership.status !== "active") return null;

  return {
    user: membership.user,
    shop: membership.shop,
    role: membership.role as Role,
  };
}

export async function setSessionCookie(payload: Omit<SessionPayload, "exp">) {
  const cookieStore = await cookies();
  const token = encodeSession(payload);
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export function canCancelDebt(role: Role): boolean {
  return role === "owner" || role === "manager";
}

export function canViewReports(role: Role): boolean {
  return role === "owner" || role === "manager";
}

export function canManageStaff(role: Role): boolean {
  return role === "owner" || role === "manager";
}

export function canUseAdvisor(role: Role): boolean {
  return role === "owner" || role === "manager";
}
