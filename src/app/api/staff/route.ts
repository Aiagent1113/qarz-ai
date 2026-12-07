import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canManageStaff, getSession } from "@/lib/auth";
import { upsertShopStaff } from "@/lib/services/cabinet";

export async function GET() {
  const session = await getSession();
  if (!session || !session.shop) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageStaff(session.role)) {
    return NextResponse.json(
      { error: "Xodimlar bo'limi faqat Egasi va Boshqaruvchi uchun" },
      { status: 403 }
    );
  }

  const [members, logs] = await Promise.all([
    prisma.shopMember.findMany({
      where: { shopId: session.shop.id },
      include: { user: { select: { id: true, fullName: true, phone: true } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.auditLog.findMany({
      where: { shopId: session.shop.id },
      include: { actor: { select: { fullName: true } } },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
  ]);

  return NextResponse.json({ members, logs });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !session.shop) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const res = await upsertShopStaff({
    shopId: session.shop.id,
    actorId: session.user.id,
    actorRole: session.role,
    fullName: String(body.fullName || ""),
    phone: String(body.phone || ""),
    targetRole: body.role,
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }

  return NextResponse.json({ ok: true, member: res.member }, { status: 201 });
}
