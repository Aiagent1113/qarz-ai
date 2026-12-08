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
  const isPreview = process.argv.includes("--preview");
  const rawBaseUrl =
    getArg("url") ||
    process.env.WEBHOOK_BASE_URL ||
    (isPreview
      ? "https://qarz-ai-git-1telegram-bot-aiagent20020101-5373.vercel.app"
      : "https://qarz-ai.vercel.app");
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

  console.log("\n1) Bot ma'lumoti (Telegram getMe):");
  const meRes = await fetch(`https://api.telegram.org/bot${token}/getMe`);
  const meData = await meRes.json();
  if (!meData?.ok || !meData.result) {
    console.error("XATO: Telegram tokenni qabul qilmadi:", JSON.stringify(meData));
    process.exit(1);
  }
  const localBotUsername = meData.result.username || "";
  console.log({
    id: meData.result.id,
    first_name: meData.result.first_name,
    username: `@${localBotUsername}`,
    link: `https://t.me/${localBotUsername}`,
  });

  console.log("\n2) Oldingi getWebhookInfo (to'liq):");
  const prevInfoRes = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`);
  const prevInfo = await prevInfoRes.json();
  console.log(JSON.stringify(prevInfo?.result ?? prevInfo, null, 2));

  if (process.argv.includes("--reset") || prevInfo?.result?.url !== webhookUrl) {
    console.log(`\n3) Webhook qayta o'rnatilmoqda -> ${webhookUrl}`);
    await fetch(`https://api.telegram.org/bot${token}/deleteWebhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ drop_pending_updates: false }),
    });
    const setRes = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: webhookUrl,
        secret_token: secret,
        allowed_updates: ["message", "callback_query"],
      }),
    });
    console.log("setWebhook:", JSON.stringify(await setRes.json()));

    const afterInfoRes = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`);
    const afterInfo = await afterInfoRes.json();
    console.log("Yangi getWebhookInfo:", JSON.stringify(afterInfo?.result ?? afterInfo, null, 2));
  }

  console.log("\n4) Vercel server ichki tekshiruvi:");
  const diagRes = await fetch(webhookUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-telegram-bot-api-secret-token": secret,
    },
    body: JSON.stringify({ diagnostic: true }),
  });
  console.log("Vercel HTTP status:", diagRes.status);
  const diagBody = await diagRes.json().catch(() => null);
  console.log("Diagnostika:", JSON.stringify(diagBody, null, 2));
}

main().catch((err) => {
  console.error("Kutilmagan xato:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
