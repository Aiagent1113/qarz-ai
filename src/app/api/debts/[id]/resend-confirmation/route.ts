import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { resendDebtConfirmation } from "@/lib/services/debts";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !session.shop) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const res = await resendDebtConfirmation({
    shopId: session.shop.id,
    userId: session.user.id,
    debtId: id,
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
