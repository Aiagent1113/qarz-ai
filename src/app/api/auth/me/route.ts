import { NextResponse } from "next/server";
import { getSession, setSessionCookie, shouldRefreshSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  let refreshedToken: string | undefined;
  if (shouldRefreshSession(session.tokenPayload)) {
    refreshedToken = await setSessionCookie({
      userId: session.user.id,
      shopId: session.shop?.id ?? null,
      role: session.role,
    });
  }

  const unreadNotificationsCount = await prisma.notification.count({
    where: { userId: session.user.id, isRead: false },
  });

  return NextResponse.json({
    authenticated: true,
    ...(refreshedToken ? { sessionToken: refreshedToken } : {}),
    user: {
      id: session.user.id,
      phone: session.user.phone,
      fullName: session.user.fullName,
      language: session.user.language,
      telegramConnected: Boolean(session.user.telegramChatId),
      telegramNotificationsEnabled: session.user.telegramNotificationsEnabled,
    },
    shop: session.shop
      ? {
          id: session.shop.id,
          name: session.shop.name,
          isDemo: session.shop.isDemo,
          subscriptionStatus: session.shop.subscriptionStatus,
          trialEndsAt: session.shop.trialEndsAt,
        }
      : null,
    shops: session.shops,
    role: session.role,
    unreadNotificationsCount,
  });
}
