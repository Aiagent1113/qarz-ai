import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canManageStaff, getSession } from "@/lib/auth";
import { normalizePhoneUz } from "@/lib/phone";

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
  if (!session || !session.shop) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageStaff(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { fullName, phone, role } = await req.json();
  const normalizedPhone = normalizePhoneUz(phone);

  if (!fullName || !normalizedPhone) {
    return NextResponse.json(
      { error: "Ism va to'g'ri telefon raqami kiritilishi shart" },
      { status: 400 }
    );
  }

  const shopId = session.shop.id;
  let user = await prisma.user.findUnique({ where: { phone: normalizedPhone } });
  if (!user) {
    user = await prisma.user.create({
      data: {
        phone: normalizedPhone,
        fullName: String(fullName).trim(),
        activeShopId: shopId,
      },
    });
  } else if (!user.activeShopId) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { activeShopId: shopId },
    });
  }

  const safeRole = role === "manager" ? "manager" : "seller";
  const member = await prisma.shopMember.upsert({
    where: {
      shopId_userId: { shopId, userId: user.id },
    },
    update: { role: safeRole, status: "active" },
    create: {
      shopId,
      userId: user.id,
      role: safeRole,
      status: "active",
    },
    include: { user: true },
  });

  await prisma.auditLog.create({
    data: {
      shopId,
      actorId: session.user.id,
      action: "STAFF_ADDED",
      entityType: "ShopMember",
      entityId: member.id,
      metadataJson: JSON.stringify({ fullName, phone: normalizedPhone, role: safeRole }),
    },
  });

  return NextResponse.json({ ok: true, member }, { status: 201 });
}
