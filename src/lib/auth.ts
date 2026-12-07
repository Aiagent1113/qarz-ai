import { cookies } from "next/headers";
import { prisma } from "./prisma";
import {
  encodeSession,
  decodeSession,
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
  const token = cookieStore.get(COOKIE_NAME)?.value;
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
  };
}

export async function setSessionCookie(payload: Omit<SessionPayload, "exp">) {
  const cookieStore = await cookies();
  const token = encodeSession(payload);
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}
