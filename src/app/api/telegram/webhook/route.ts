import { NextResponse } from "next/server";
import { verifyTelegramWebhookSecret } from "@/lib/telegram";
import { handleTelegramUpdate, type TelegramUpdate } from "@/lib/services/bot-handler";

export async function POST(req: Request) {
  const secretHeader = req.headers.get("x-telegram-bot-api-secret-token");
  if (!verifyTelegramWebhookSecret(secretHeader)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const update = (await req.json()) as TelegramUpdate;
    await handleTelegramUpdate(update);
  } catch (err) {
    console.error("Telegram webhook error:", err);
  }

  return NextResponse.json({ ok: true });
}
