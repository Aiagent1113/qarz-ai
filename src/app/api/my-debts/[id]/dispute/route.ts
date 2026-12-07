import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { disputeCustomerDebt } from "@/lib/services/debts";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  const res = await disputeCustomerDebt({
    debtId: id,
    userId: session.user.id,
    userPhone: session.user.phone,
    reason: body.reason ? String(body.reason) : undefined,
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }

  return NextResponse.json({ ok: true, debt: res.debt });
}
