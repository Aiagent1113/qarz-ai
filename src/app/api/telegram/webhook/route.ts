import { NextResponse } from "next/server";
import { getSessionSecret } from "@/lib/auth-core";
import { prisma } from "@/lib/prisma";
import {
  checkTelegramBotToken,
  getTelegramBotUsername,
  verifyTelegramWebhookSecret,
} from "@/lib/telegram";
import { handleTelegramUpdate, type TelegramUpdate } from "@/lib/services/bot-handler";

async function runWebhookDiagnostic() {
  let dbOk = false;
  let dbError: string | null = null;
  try {
    await Promise.all([
      prisma.user.count(),
      prisma.telegramSession.count(),
      prisma.telegramUpdateLog.count(),
      prisma.otpChallenge.count(),
    ]);
    dbOk = true;
  } catch (err) {
    dbError = err instanceof Error ? err.message : "Database error";
  }

  let sessionSecretValid = false;
  try {
    getSessionSecret();
    sessionSecretValid = true;
  } catch {
    sessionSecretValid = false;
  }

  const botCheck = await checkTelegramBotToken();

  return NextResponse.json({
    ok: dbOk && botCheck.valid && sessionSecretValid,
    diagnostic: {
      dbOk,
      dbError,
      hasBotToken: botCheck.configured,
      botTokenValid: botCheck.valid,
      vercelBotUsername: botCheck.botUsername,
      botTokenError: botCheck.error ?? null,
      configuredBotUsername: getTelegramBotUsername(),
      hasSessionSecret: Boolean(process.env.SESSION_SECRET?.trim()),
      sessionSecretValid,
      hasCronSecret: Boolean(process.env.CRON_SECRET?.trim()),
    },
  });
}

export async function POST(req: Request) {
  const secretHeader = req.headers.get("x-telegram-bot-api-secret-token");
  if (!verifyTelegramWebhookSecret(secretHeader)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as TelegramUpdate & {
    diagnostic?: boolean;
  };

  if (body?.diagnostic === true) {
    return runWebhookDiagnostic();
  }

  try {
    await handleTelegramUpdate(body);
  } catch (err) {
    console.error("Telegram webhook error:", err);
    return NextResponse.json({ ok: false, error: "Webhook processing failed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
