import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { setSessionCookie } from "@/lib/auth";

export async function POST(req: Request) {
  const { phone, code, shopName, fullName } = await req.json();
  const cleanPhone = String(phone || "").replace(/[^\d+]/g, "");
  const normalizedPhone = cleanPhone.startsWith("+")
    ? cleanPhone
    : cleanPhone.startsWith("998")
    ? `+${cleanPhone}`
    : `+998${cleanPhone}`;

  if (String(code || "").trim() !== "1234") {
    return NextResponse.json(
      { error: "Tasdiqlash kodi noto'g'ri (demo: 1234)" },
      { status: 401 }
    );
  }

  let user = await prisma.user.findUnique({
    where: { phone: normalizedPhone },
    include: {
      memberships: {
        where: { status: "active" },
        include: { shop: true },
      },
    },
  });

  if (!user) {
    user = await prisma.user.create({
      data: {
        phone: normalizedPhone,
        fullName: fullName?.trim() || "Do'kon egasi",
      },
      include: { memberships: { include: { shop: true } } },
    });
  }

  let membership = user.memberships[0];
  if (!membership) {
    const shop = await prisma.shop.create({
      data: {
        name: shopName?.trim() || "Mening do'konim",
        ownerId: user.id,
        trialEndsAt: new Date(Date.now() + 30 * 86400000),
        subscriptionStatus: "trial",
      },
    });
    membership = await prisma.shopMember.create({
      data: {
        shopId: shop.id,
        userId: user.id,
        role: "owner",
        status: "active",
      },
      include: { shop: true },
    });
  }

  await setSessionCookie({
    userId: user.id,
    shopId: membership.shopId,
    role: membership.role as "owner" | "manager" | "seller",
  });

  return NextResponse.json({
    ok: true,
    user: { id: user.id, fullName: user.fullName, phone: user.phone },
    shop: { id: membership.shop.id, name: membership.shop.name },
    role: membership.role,
  });
}
