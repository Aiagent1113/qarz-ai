import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { computeCustomerRating } from "@/lib/format";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const { amountMinor, note } = await req.json();
  const payAmount = Math.round(Number(amountMinor) || 0);

  const debt = await prisma.debtEntry.findFirst({
    where: { id, shopId: session.shop.id },
  });

  if (!debt || debt.status === "cancelled") {
    return NextResponse.json({ error: "Qarz topilmadi" }, { status: 404 });
  }

  const remaining = Math.max(0, debt.amountMinor - debt.paidMinor);
  if (payAmount <= 0 || payAmount > remaining) {
    return NextResponse.json(
      { error: `To'lov summasi 1 dan ${remaining} gacha bo'lishi kerak` },
      { status: 400 }
    );
  }

  const newPaid = debt.paidMinor + payAmount;
  const newStatus = newPaid >= debt.amountMinor ? "paid" : "active";

  const [payment, updatedDebt] = await prisma.$transaction([
    prisma.payment.create({
      data: {
        shopId: session.shop.id,
        debtId: debt.id,
        amountMinor: payAmount,
        currency: debt.currency,
        note: note ? String(note).trim() : null,
        recordedById: session.user.id,
      },
    }),
    prisma.debtEntry.update({
      where: { id: debt.id },
      data: { paidMinor: newPaid, status: newStatus },
    }),
    prisma.auditLog.create({
      data: {
        shopId: session.shop.id,
        actorId: session.user.id,
        action: "PAYMENT_RECORDED",
        entityType: "DebtEntry",
        entityId: debt.id,
        metadataJson: JSON.stringify({ payAmount, currency: debt.currency, newStatus }),
      },
    }),
  ]);

  const customerDebts = await prisma.debtEntry.findMany({
    where: { customerId: debt.customerId, shopId: session.shop.id },
  });
  const rating = computeCustomerRating(customerDebts);
  await prisma.customer.update({
    where: { id: debt.customerId },
    data: {
      ratingScore: rating.score,
      ratingSummary: rating.summaryUz,
    },
  });

  // Allocate payment across pending installments if any exist
  const installments = await prisma.installment.findMany({
    where: { debtId: debt.id },
    orderBy: { sequenceNo: "asc" },
  });
  let toAllocate = payAmount;
  for (const inst of installments) {
    if (toAllocate <= 0) break;
    const rem = Math.max(0, inst.amountMinor - inst.paidMinor);
    if (rem <= 0) continue;
    const applied = Math.min(rem, toAllocate);
    const nextPaid = inst.paidMinor + applied;
    await prisma.installment.update({
      where: { id: inst.id },
      data: {
        paidMinor: nextPaid,
        status: nextPaid >= inst.amountMinor ? "paid" : "pending",
      },
    });
    toAllocate -= applied;
  }

  return NextResponse.json({ ok: true, payment, debt: updatedDebt });
}
