import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { recordDebtPayment } from "@/lib/services/debts";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !session.shop) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  const res = await recordDebtPayment({
    shopId: session.shop.id,
    userId: session.user.id,
    debtId: id,
    amountMinor: Number(body.amountMinor) || 0,
    note: body.note ? String(body.note) : null,
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }

  return NextResponse.json({ ok: true, payment: res.payment, debt: res.debt });
}
