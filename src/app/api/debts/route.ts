import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { createShopDebt, listShopDebts } from "@/lib/services/debts";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session || !session.shop) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const filter = searchParams.get("filter") || "all";
  const direction = searchParams.get("direction") || "receivable";
  const q = searchParams.get("q") || "";

  const data = await listShopDebts({
    shopId: session.shop.id,
    direction,
    filter,
    q,
  });

  return NextResponse.json(data);
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !session.shop) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const items = Array.isArray(body.items) ? body.items : [body];
  const created: unknown[] = [];
  let inviteUrl: string | null = null;
  let sentTelegram = false;

  for (const item of items) {
    const res = await createShopDebt({
      shopId: session.shop.id,
      userId: session.user.id,
      customerName: String(item.customerName || ""),
      phone: item.phone ? String(item.phone) : null,
      amountMinor: Number(item.amountMinor) || 0,
      currency: item.currency,
      dueDate: item.dueDate,
      itemsNote: item.itemsNote ? String(item.itemsNote) : null,
      installmentCount: Number(item.installmentCount) || 1,
      direction: item.direction,
      source: item.source,
      requireConfirmation: Boolean(item.requireConfirmation),
    });

    if (!res.ok) {
      if (items.length === 1) {
        return NextResponse.json({ error: res.error }, { status: res.status });
      }
      continue;
    }
    created.push(res.debt);
    if (res.inviteUrl) inviteUrl = res.inviteUrl;
    if (res.sentTelegram) sentTelegram = true;
  }

  if (created.length === 0) {
    return NextResponse.json(
      { error: "Mijoz ismi va summa kiritilishi shart" },
      { status: 400 }
    );
  }

  return NextResponse.json(
    { ok: true, created, inviteUrl, sentTelegram },
    { status: 201 }
  );
}
