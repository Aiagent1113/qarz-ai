import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

function getArg(name) {
  const prefix = `--${name}=`;
  const found = process.argv.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length).trim() : "";
}

loadEnvFile(path.join(process.cwd(), ".env"));
loadEnvFile(path.join(process.cwd(), ".env.local"));

async function main() {
  const rawBaseUrl =
    getArg("url") ||
    process.env.WEBHOOK_BASE_URL ||
    "https://qarz-ai-git-1telegram-bot-aiagent20020101-5373.vercel.app";
  const baseUrl = rawBaseUrl.replace(/\/+$/, "");
  const webhookUrl = baseUrl.endsWith("/api/telegram/webhook")
    ? baseUrl
    : `${baseUrl}/api/telegram/webhook`;

  let secret = getArg("secret") || process.env.TELEGRAM_WEBHOOK_SECRET || "";
  let token = (process.env.TELEGRAM_BOT_TOKEN || "").trim();

  const rl = readline.createInterface({ input, output });
  try {
    if (!token) {
      token = (await rl.question("BotFather bergan TELEGRAM_BOT_TOKEN ni kiriting: ")).trim();
    }
    if (!secret) {
      secret = (await rl.question("TELEGRAM_WEBHOOK_SECRET ni kiriting: ")).trim();
    }
  } finally {
    rl.close();
  }

  token = token.replace(/^[<\s]+|[>\s]+$/g, "");
  if (!token || !token.includes(":")) {
    console.error("XATO: Bot token noto'g'ri ko'rinishda (masalan 123456:ABC... bo'lishi kerak).");
    process.exit(1);
  }
  if (!secret) {
    console.error("XATO: TELEGRAM_WEBHOOK_SECRET bo'sh bo'lmasligi kerak.");
    process.exit(1);
  }

  console.log("\n1) Bot token tekshirilmoqda (Telegram getMe)...");
  const meRes = await fetch(`https://api.telegram.org/bot${token}/getMe`);
  const meData = await meRes.json();
  const localBotUsername = meData?.ok ? meData.result?.username || null : null;
  if (!meData?.ok) {
    console.error("XATO: Kiritilgan TELEGRAM_BOT_TOKEN ni Telegram qabul qilmadi:", JSON.stringify(meData));
    process.exit(1);
  }
  console.log(`Lokal token boti: @${localBotUsername}`);

  console.log(`\n2) Webhook ulanmoqda -> ${webhookUrl}`);
  const setRes = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url: webhookUrl,
      secret_token: secret,
    }),
  });
  const setData = await setRes.json();
  console.log("setWebhook natijasi:", JSON.stringify(setData));

  const infoRes = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`);
  const infoData = await infoRes.json();
  if (infoData.ok && infoData.result) {
    const r = infoData.result;
    console.log("getWebhookInfo:", {
      url: r.url,
      pending_update_count: r.pending_update_count,
      last_error_date: r.last_error_date || null,
      last_error_message: r.last_error_message || null,
    });
  } else {
    console.log("getWebhookInfo xatosi:", JSON.stringify(infoData));
  }

  console.log("\n3) Vercel server ichki tekshiruvi (baza + env + bot token)...");
  const diagRes = await fetch(webhookUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-telegram-bot-api-secret-token": secret,
    },
    body: JSON.stringify({ diagnostic: true }),
  });
  console.log("Vercel HTTP status:", diagRes.status);
  if (diagRes.status === 401) {
    console.log(
      "DIQQAT: 401 Unauthorized — Vercel Deployment Protection (Vercel Authentication) to'sib qo'ymoqda!"
    );
    return;
  }
  if (diagRes.status === 403) {
    console.log(
      "DIQQAT: 403 Forbidden — Vercel dagi TELEGRAM_WEBHOOK_SECRET qiymati mos emas."
    );
    return;
  }

  const diagBody = await diagRes.json().catch(() => null);
  console.log("Diagnostika:", JSON.stringify(diagBody, null, 2));

  const d = diagBody?.diagnostic;
  if (!d) return;

  if (!d.dbOk) {
    console.log(`XATO (Baza): ${d.dbError}`);
  }
  if (!d.hasBotToken) {
    console.log("XATO: Vercel da TELEGRAM_BOT_TOKEN o'rnatilmagan (yoki bu Preview branchga tegishli emas)!");
  } else if (!d.botTokenValid) {
    console.log(`XATO: Vercel dagi TELEGRAM_BOT_TOKEN noto'g'ri/rad etildi: ${d.botTokenError}`);
  } else if (
    localBotUsername &&
    d.vercelBotUsername &&
    localBotUsername.toLowerCase() !== d.vercelBotUsername.toLowerCase()
  ) {
    console.log(
      `XATO: Botlar mos emas! Siz @${localBotUsername} ga yozyapsiz, Vercel da esa @${d.vercelBotUsername} tokeni turibdi!`
    );
  }
  if (!d.hasSessionSecret || !d.sessionSecretValid) {
    console.log("XATO: Vercel da SESSION_SECRET yo'q yoki 16 belgidan qisqa!");
  }
  if (
    localBotUsername &&
    d.configuredBotUsername &&
    localBotUsername.toLowerCase() !== d.configuredBotUsername.toLowerCase()
  ) {
    console.log(
      `ESLATMA: Vercel dagi TELEGRAM_BOT_USERNAME (@${d.configuredBotUsername}) haqiqiy bot (@${localBotUsername}) bilan bir xil emas!`
    );
  }
  if (
    d.dbOk &&
    d.botTokenValid &&
    d.sessionSecretValid &&
    (!localBotUsername ||
      !d.vercelBotUsername ||
      localBotUsername.toLowerCase() === d.vercelBotUsername.toLowerCase())
  ) {
    console.log("TAYYOR: Baza, Vercel env va Telegram bot 100% mos va ishga tayyor!");
  }
}

main().catch((err) => {
  console.error("Kutilmagan xato:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
