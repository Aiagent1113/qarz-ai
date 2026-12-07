import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { buildCustomerDebtReminderDraft } from "@/lib/services/debts";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !session.shop) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const res = await buildCustomerDebtReminderDraft({
    shopId: session.shop.id,
    customerId: String(body.customerId || ""),
    tone: body.tone,
    language: body.language,
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }

  return NextResponse.json({ ok: true, message: res.message, smsUri: res.smsUri });
}
