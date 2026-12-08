import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { resetShopDemoData } from "@/lib/services/cabinet";

export async function POST() {
  const session = await getSession();
  if (!session || !session.shop) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const res = await resetShopDemoData({
    userId: session.user.id,
    shopId: session.shop.id,
    role: session.role,
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }

  return NextResponse.json({ ok: true });
}
