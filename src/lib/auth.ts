import { cookies, headers } from "next/headers";
import { prisma } from "./prisma";
import {
  encodeSession,
  decodeSession,
  extractBearerToken,
  shouldRefreshSession,
  SESSION_TTL_SECONDS,
  canCancelDebt,
  canViewReports,
  canManageStaff,
  canUseAdvisor,
  canResetDemo,
  type Role,
  type SessionPayload,
} from "./auth-core";

export {
  encodeSession,
  decodeSession,
  extractBearerToken,
  shouldRefreshSession,
  SESSION_TTL_SECONDS,
  canCancelDebt,
  canViewReports,
  canManageStaff,
  canUseAdvisor,
  canResetDemo,
  type Role,
  type SessionPayload,
};

export const COOKIE_NAME = "qarz_ai_session";

export async function getSession() {
  const cookieStore = await cookies();
  let token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) {
    const headerStore = await headers();
    token = extractBearerToken(headerStore.get("authorization"));
  }
  const payload = decodeSession(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    include: {
      memberships: {
        where: { status: "active" },
        include: { shop: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!user) return null;

  const desiredShopId = payload.shopId ?? user.activeShopId;
  const activeMembership =
    (desiredShopId
      ? user.memberships.find((m) => m.shopId === desiredShopId)
      : undefined) ?? user.memberships[0] ?? null;

  return {
    user,
    shop: activeMembership?.shop ?? null,
    shops: user.memberships.map((m) => ({
      id: m.shop.id,
      name: m.shop.name,
      role: m.role as Role,
      isDemo: m.shop.isDemo,
      subscriptionStatus: m.shop.subscriptionStatus,
    })),
    role: (activeMembership?.role as Role | undefined) ?? ("customer" as const),
    tokenPayload: payload,
  };
}

export async function setSessionCookie(payload: Omit<SessionPayload, "exp">): Promise<string> {
  const cookieStore = await cookies();
  const token = encodeSession(payload);
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  return token;
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}
