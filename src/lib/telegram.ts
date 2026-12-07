import crypto from "crypto";

export function getTelegramBotUsername(): string {
  return (
    process.env.TELEGRAM_BOT_USERNAME ||
    process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ||
    "qarz_ai_bot"
  ).replace(/^@/, "");
}

export function buildTelegramDeepLink(
  startParam: string,
  botUsername = getTelegramBotUsername()
): string {
  return `https://t.me/${botUsername}?start=${encodeURIComponent(startParam)}`;
}

export function verifyTelegramWebhookSecret(
  headerValue: string | null,
  expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET || ""
): boolean {
  if (!expectedSecret || !headerValue) return false;
  const a = Buffer.from(headerValue);
  const b = Buffer.from(expectedSecret);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function callTelegramApi(
  method: string,
  payload: Record<string, unknown>
): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return false;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function sendTelegramMessage(
  chatId: string,
  text: string,
  extra: Record<string, unknown> = {}
): Promise<boolean> {
  return callTelegramApi("sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    ...extra,
  });
}

export async function answerTelegramCallback(
  callbackQueryId: string,
  text?: string,
  showAlert = false
): Promise<boolean> {
  return callTelegramApi("answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    ...(text ? { text } : {}),
    show_alert: showAlert,
  });
}

export async function editTelegramMessageText(
  chatId: string,
  messageId: number,
  text: string,
  extra: Record<string, unknown> = {}
): Promise<boolean> {
  return callTelegramApi("editMessageText", {
    chat_id: chatId,
    message_id: messageId,
    text,
    parse_mode: "HTML",
    ...extra,
  });
}

export function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
