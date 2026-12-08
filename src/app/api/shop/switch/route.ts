import { NextResponse } from "next/server";
import { getSession, setSessionCookie } from "@/lib/auth";
import { switchActiveShop } from "@/lib/services/cabinet";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const res = await switchActiveShop({
    userId: session.user.id,
    shopId: String(body.shopId || ""),
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }

  const sessionToken = await setSessionCookie({
    userId: session.user.id,
    shopId: res.shop.id,
    role: res.role,
  });

  return NextResponse.json({ ok: true, sessionToken, shop: res.shop, role: res.role });
}
