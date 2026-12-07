import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { sendCustomerDebtReminder } from "@/lib/services/debts";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !session.shop) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const res = await sendCustomerDebtReminder({
    shopId: session.shop.id,
    customerId: String(body.customerId || ""),
    tone: body.tone,
    language: body.language,
    customMessage: body.customMessage,
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }

  return NextResponse.json(res);
}
