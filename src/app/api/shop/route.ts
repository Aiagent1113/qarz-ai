import { NextResponse } from "next/server";
import { getSession, setSessionCookie } from "@/lib/auth";
import { createUserShop, renameShop } from "@/lib/services/cabinet";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const res = await createUserShop({
    userId: session.user.id,
    name: String(body.name || ""),
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }

  await setSessionCookie({
    userId: session.user.id,
    shopId: res.shop.id,
    role: "owner",
  });

  return NextResponse.json({ ok: true, shop: res.shop, role: res.role }, { status: 201 });
}

export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session || !session.shop) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const res = await renameShop({
    userId: session.user.id,
    shopId: session.shop.id,
    role: session.role,
    name: String(body.name || ""),
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }

  return NextResponse.json({ ok: true, shop: res.shop });
}
