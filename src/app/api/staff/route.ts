import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canManageStaff, getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (!session) {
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
      include: { user: true },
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
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageStaff(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { fullName, phone, role } = await req.json();
  const cleanPhone = String(phone || "").replace(/[^\d+]/g, "");
  const normalizedPhone = cleanPhone.startsWith("+")
    ? cleanPhone
    : cleanPhone.startsWith("998")
    ? `+${cleanPhone}`
    : `+998${cleanPhone}`;

  if (!fullName || normalizedPhone.length < 12) {
    return NextResponse.json(
      { error: "Ism va telefon raqami to'liq kiritilishi shart" },
      { status: 400 }
    );
  }

  let user = await prisma.user.findUnique({ where: { phone: normalizedPhone } });
  if (!user) {
    user = await prisma.user.create({
      data: { phone: normalizedPhone, fullName: String(fullName).trim() },
    });
  }

  const safeRole = role === "manager" ? "manager" : "seller";
  const member = await prisma.shopMember.upsert({
    where: {
      shopId_userId: { shopId: session.shop.id, userId: user.id },
    },
    update: { role: safeRole, status: "active" },
    create: {
      shopId: session.shop.id,
      userId: user.id,
      role: safeRole,
      status: "active",
    },
    include: { user: true },
  });

  await prisma.auditLog.create({
    data: {
      shopId: session.shop.id,
      actorId: session.user.id,
      action: "STAFF_ADDED",
      entityType: "ShopMember",
      entityId: member.id,
      metadataJson: JSON.stringify({ fullName, phone: normalizedPhone, role: safeRole }),
    },
  });

  return NextResponse.json({ ok: true, member }, { status: 201 });
}
