import crypto from "crypto";
import { NextResponse } from "next/server";
import { buildTelegramDeepLink, getTelegramBotUsername } from "@/lib/telegram";

export async function POST() {
  const linkToken = `auth_${crypto.randomBytes(12).toString("hex")}`;
  return NextResponse.json({
    ok: true,
    linkToken,
    botUsername: getTelegramBotUsername(),
    botUrl: buildTelegramDeepLink(linkToken),
  });
}
