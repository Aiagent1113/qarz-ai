import crypto from "crypto";

const DEFAULT_BOT_USERNAME = "qarz_ai_uz_bot";

let cachedTokenKey = "";
let cachedResolvedUsername: string | null = null;
let inflightUsernameLookup: Promise<string | null> | null = null;

export function getTelegramBotUsername(): string {
  return (
    process.env.TELEGRAM_BOT_USERNAME ||
    process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ||
    cachedResolvedUsername ||
    DEFAULT_BOT_USERNAME
  )
    .trim()
    .replace(/^@/, "");
}

export function buildTelegramDeepLink(
  startParam: string,
  botUsername = getTelegramBotUsername()
): string {
  return `https://t.me/${botUsername}?start=${encodeURIComponent(startParam)}`;
}

export async function resolveTelegramBotUsername(): Promise<string> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim() || "";
  if (token) {
    if (cachedTokenKey !== token) {
      cachedTokenKey = token;
      cachedResolvedUsername = null;
      inflightUsernameLookup = null;
    }
    if (cachedResolvedUsername) {
      return cachedResolvedUsername;
    }
    if (!inflightUsernameLookup) {
      inflightUsernameLookup = checkTelegramBotToken().then((info) => {
        if (info.valid && info.botUsername) {
          cachedResolvedUsername = info.botUsername.replace(/^@/, "");
          return cachedResolvedUsername;
        }
        return null;
      });
    }
    const resolved = await inflightUsernameLookup;
    if (resolved) return resolved;
    inflightUsernameLookup = null;
  }
  return getTelegramBotUsername();
}

export async function buildTelegramDeepLinkAsync(startParam: string): Promise<string> {
  const botUsername = await resolveTelegramBotUsername();
  return buildTelegramDeepLink(startParam, botUsername);
}

export function verifyTelegramWebhookSecret(
  headerValue: string | null,
  expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET || ""
): boolean {
  const normalizedExpected = expectedSecret.trim();
  if (!normalizedExpected || !headerValue) return false;
  const a = Buffer.from(headerValue);
  const b = Buffer.from(normalizedExpected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function checkTelegramBotToken(): Promise<{
  configured: boolean;
  valid: boolean;
  botUsername: string | null;
  status?: number;
  error?: string;
}> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    return { configured: false, valid: false, botUsername: null, error: "TELEGRAM_BOT_TOKEN not set" };
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/getMe`, {
      method: "GET",
      signal: AbortSignal.timeout(5000),
    });
    const data = (await res.json().catch(() => null)) as
      | { ok?: boolean; result?: { username?: string }; description?: string }
      | null;
    if (!res.ok || !data?.ok) {
      return {
        configured: true,
        valid: false,
        botUsername: null,
        status: res.status,
        error: data?.description || `HTTP ${res.status}`,
      };
    }
    return {
      configured: true,
      valid: true,
      botUsername: data.result?.username ?? null,
    };
  } catch (err) {
    return {
      configured: true,
      valid: false,
      botUsername: null,
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

async function callTelegramApi(
  method: string,
  payload: Record<string, unknown>
): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    console.error(`[telegram] TELEGRAM_BOT_TOKEN is missing while calling ${method}`);
    return false;
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      console.error(`[telegram] ${method} failed with HTTP ${res.status}: ${errBody}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error(`[telegram] ${method} fetch error:`, err instanceof Error ? err.message : err);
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
