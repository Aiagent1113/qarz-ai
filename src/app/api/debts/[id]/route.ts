import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { editAndResendDebt, hardDeleteDebt } from "@/lib/services/debts";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !session.shop) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));

  const res = await editAndResendDebt({
    shopId: session.shop.id,
    userId: session.user.id,
    debtId: id,
    customerName: body.customerName,
    phone: body.phone,
    amountMinor: body.amountMinor !== undefined ? Number(body.amountMinor) : undefined,
    currency: body.currency,
    dueDate: body.dueDate,
    itemsNote: body.itemsNote,
    installmentCount:
      body.installmentCount !== undefined ? Number(body.installmentCount) : undefined,
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }

  return NextResponse.json({
    ok: true,
    debt: res.debt,
    sentTelegram: res.sentTelegram,
    inviteUrl: res.inviteUrl,
  });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !session.shop) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const res = await hardDeleteDebt({
    shopId: session.shop.id,
    userId: session.user.id,
    role: session.role,
    debtId: id,
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }

  return NextResponse.json({ ok: true });
}
