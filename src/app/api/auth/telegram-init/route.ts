import crypto from "crypto";
import { NextResponse } from "next/server";
import { buildTelegramDeepLink, resolveTelegramBotUsername } from "@/lib/telegram";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const rl = checkRateLimit(`tg-init:${getClientIp(req)}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "So'rovlar juda ko'p. Biroz kutib qayta urinib ko'ring." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const linkToken = `auth_${crypto.randomBytes(12).toString("hex")}`;
  const botUsername = await resolveTelegramBotUsername();
  return NextResponse.json({
    ok: true,
    linkToken,
    botUsername,
    botUrl: buildTelegramDeepLink(linkToken, botUsername),
  });
}
