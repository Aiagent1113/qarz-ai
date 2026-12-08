import crypto from "crypto";
import { NextResponse } from "next/server";
import { buildTelegramDeepLink, resolveTelegramBotUsername } from "@/lib/telegram";

export async function POST() {
  const linkToken = `auth_${crypto.randomBytes(12).toString("hex")}`;
  const botUsername = await resolveTelegramBotUsername();
  return NextResponse.json({
    ok: true,
    linkToken,
    botUsername,
    botUrl: buildTelegramDeepLink(linkToken, botUsername),
  });
}
