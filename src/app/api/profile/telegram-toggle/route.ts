import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { toggleTelegramNotifications } from "@/lib/services/cabinet";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const enabled =
    typeof body.enabled === "boolean"
      ? body.enabled
      : !session.user.telegramNotificationsEnabled;

  const res = await toggleTelegramNotifications({
    userId: session.user.id,
    enabled,
  });

  return NextResponse.json({
    ok: true,
    telegramNotificationsEnabled: res.enabled,
  });
}
