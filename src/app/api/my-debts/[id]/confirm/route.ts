import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { confirmCustomerDebt } from "@/lib/services/debts";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const res = await confirmCustomerDebt({
    debtId: id,
    userId: session.user.id,
    userPhone: session.user.phone,
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }

  return NextResponse.json({ ok: true, debt: res.debt });
}
