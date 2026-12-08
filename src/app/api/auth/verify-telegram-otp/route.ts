import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { setSessionCookie, type Role } from "@/lib/auth";
import { verifyAndConsumeOtp } from "@/lib/services/otp";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const rl = checkRateLimit(`verify-otp:${getClientIp(req)}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Juda ko'p urinish. Biroz kutib qayta urinib ko'ring." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const body = await req.json().catch(() => ({}));
  const { phone, linkToken, code } = body as {
    phone?: string;
    linkToken?: string;
    code?: string;
  };

  const result = await verifyAndConsumeOtp({ phone, linkToken, code: String(code || "") });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  const memberships = await prisma.shopMember.findMany({
    where: { userId: result.user.id, status: "active" },
    include: { shop: true },
    orderBy: { createdAt: "asc" },
  });

  const activeMembership =
    (result.user.activeShopId
      ? memberships.find((m) => m.shopId === result.user.activeShopId)
      : undefined) ?? memberships[0] ?? null;

  const sessionToken = await setSessionCookie({
    userId: result.user.id,
    shopId: activeMembership?.shopId ?? null,
    role: (activeMembership?.role as Role | undefined) ?? "customer",
  });

  return NextResponse.json({
    ok: true,
    sessionToken,
    user: {
      id: result.user.id,
      fullName: result.user.fullName,
      phone: result.user.phone,
      language: result.user.language,
    },
    shop: activeMembership ? { id: activeMembership.shop.id, name: activeMembership.shop.name } : null,
    role: activeMembership ? activeMembership.role : "customer",
    redirectTo: activeMembership ? "/app" : "/app/my-debts",
  });
}
