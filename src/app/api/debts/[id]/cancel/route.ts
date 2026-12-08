import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canCancelDebt, getSession } from "@/lib/auth";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !session.shop) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canCancelDebt(session.role)) {
    return NextResponse.json(
      { error: "Sotuvchi qarzni bekor qila olmaydi. Faqat Egasi yoki Boshqaruvchi." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const { reason } = await req.json().catch(() => ({ reason: "" }));

  const debt = await prisma.debtEntry.findFirst({
    where: { id, shopId: session.shop.id },
  });
  if (!debt) {
    return NextResponse.json({ error: "Qarz topilmadi" }, { status: 404 });
  }

  const updated = await prisma.debtEntry.update({
    where: { id: debt.id },
    data: {
      status: "cancelled",
      cancelledById: session.user.id,
      cancelledAt: new Date(),
      cancelReason: reason ? String(reason).trim() : "Bekor qilindi",
    },
  });

  await prisma.auditLog.create({
    data: {
      shopId: session.shop.id,
      actorId: session.user.id,
      action: "DEBT_CANCELLED",
      entityType: "DebtEntry",
      entityId: debt.id,
      metadataJson: JSON.stringify({ reason: updated.cancelReason }),
    },
  });

  return NextResponse.json({ ok: true, debt: updated });
}
