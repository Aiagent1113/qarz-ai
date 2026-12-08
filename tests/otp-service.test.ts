import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  verifyTelegramWebhookSecret,
  buildTelegramDeepLink,
  resolveTelegramBotUsername,
} from "../src/lib/telegram";
import {
  generateFiveDigitCode,
  hashOtpCode,
  verifyOtpHash,
  createOtpChallenge,
  verifyAndConsumeOtp,
} from "../src/lib/services/otp";

function createInMemoryOtpDb() {
  const challenges: Array<Record<string, unknown>> = [];
  const users: Array<Record<string, unknown>> = [];
  let seq = 1;

  const db = {
    otpChallenge: {
      count: async ({ where }: { where: Record<string, unknown> }) => {
        const gte = (where.createdAt as { gte?: Date } | undefined)?.gte;
        return challenges.filter(
          (c) => c.phone === where.phone && (!gte || (c.createdAt as Date) >= gte)
        ).length;
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: `otp_${seq++}`,
          attempts: 0,
          consumedAt: null,
          createdAt: new Date(),
          ...data,
        };
        challenges.push(row);
        return row;
      },
      findFirst: async ({ where }: { where: Record<string, unknown> }) => {
        const matches = challenges
          .filter((c) => {
            if (where.consumedAt === null && c.consumedAt !== null) return false;
            if (where.linkToken && c.linkToken !== where.linkToken) return false;
            if (where.phone && c.phone !== where.phone) return false;
            return true;
          })
          .sort((a, b) => (b.createdAt as Date).getTime() - (a.createdAt as Date).getTime());
        return matches[0] ?? null;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Record<string, unknown>;
      }) => {
        const row = challenges.find((c) => c.id === where.id);
        if (!row) throw new Error("Not found");
        Object.assign(row, data);
        return row;
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: Record<string, unknown>;
        data: Record<string, unknown>;
      }) => {
        let count = 0;
        for (const c of challenges) {
          if (where.id && c.id !== where.id) continue;
          if (where.phone && c.phone !== where.phone) continue;
          if (where.consumedAt === null && c.consumedAt !== null) continue;
          Object.assign(c, data);
          count++;
        }
        return { count };
      },
    },
    user: {
      findUnique: async ({ where }: { where: Record<string, unknown> }) => {
        if (where.phone) return users.find((u) => u.phone === where.phone) ?? null;
        if (where.telegramUserId)
          return users.find((u) => u.telegramUserId === where.telegramUserId) ?? null;
        return null;
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: Record<string, unknown>;
        data: Record<string, unknown>;
      }) => {
        let count = 0;
        for (const u of users) {
          if (where.telegramUserId && u.telegramUserId === where.telegramUserId) {
            if (!where.phone || u.phone !== (where.phone as { not?: string }).not) {
              Object.assign(u, data);
              count++;
            }
          }
        }
        return { count };
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const u = { id: `user_${seq++}`, language: "uz", memberships: [], ...data };
        users.push(u);
        return u;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Record<string, unknown>;
      }) => {
        const u = users.find((x) => x.id === where.id);
        if (!u) throw new Error("User not found");
        Object.assign(u, data);
        return u;
      },
    },
    $transaction: async <T>(fn: (tx: never) => Promise<T>) => fn(db as never),
  };

  return { db, challenges, users };
}

describe("telegram helpers", () => {
  it("verifies webhook secret with constant-time check", () => {
    assert.equal(verifyTelegramWebhookSecret("secret-123", "secret-123"), true);
    assert.equal(verifyTelegramWebhookSecret("secret-123", "  secret-123  "), true);
    assert.equal(verifyTelegramWebhookSecret("wrong", "secret-123"), false);
    assert.equal(verifyTelegramWebhookSecret(null, "secret-123"), false);
    assert.equal(verifyTelegramWebhookSecret("any", ""), false);
  });

  it("builds valid Telegram deep link", () => {
    const link = buildTelegramDeepLink("auth_abc123", "qarz_ai_bot");
    assert.equal(link, "https://t.me/qarz_ai_bot?start=auth_abc123");
  });

  it("resolves live bot username from TELEGRAM_BOT_TOKEN and caches it", async () => {
    const prevToken = process.env.TELEGRAM_BOT_TOKEN;
    const prevUsername = process.env.TELEGRAM_BOT_USERNAME;
    const prevFetch = globalThis.fetch;
    let calls = 0;

    process.env.TELEGRAM_BOT_TOKEN = "999999:TEST_TOKEN";
    process.env.TELEGRAM_BOT_USERNAME = "qarz_ai_bot";
    globalThis.fetch = (async () => {
      calls++;
      return new Response(
        JSON.stringify({ ok: true, result: { username: "qarz_ai_uz_bot" } }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    try {
      const first = await resolveTelegramBotUsername();
      const second = await resolveTelegramBotUsername();
      assert.equal(first, "qarz_ai_uz_bot");
      assert.equal(second, "qarz_ai_uz_bot");
      assert.equal(calls, 1);
    } finally {
      globalThis.fetch = prevFetch;
      if (prevToken === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
      else process.env.TELEGRAM_BOT_TOKEN = prevToken;
      if (prevUsername === undefined) delete process.env.TELEGRAM_BOT_USERNAME;
      else process.env.TELEGRAM_BOT_USERNAME = prevUsername;
    }
  });
});

describe("5-digit OTP service", () => {
  it("generates 5-digit codes and hashes securely", () => {
    const code = generateFiveDigitCode();
    assert.match(code, /^\d{5}$/);
    const hash = hashOtpCode("+998901234567", code);
    assert.equal(verifyOtpHash("+998901234567", code, hash), true);
    assert.equal(verifyOtpHash("+998901234567", "00000", hash), false);
    assert.notEqual(hash, code);
  });

  it("verifies valid 5-digit OTP, creates user, and prevents reuse", async () => {
    const { db } = createInMemoryOtpDb();
    const { code } = await createOtpChallenge(
      {
        phone: "+998901234567",
        fullName: "Sadulla",
        telegramUserId: "tg_100",
        telegramChatId: "chat_100",
        linkToken: "auth_tok1",
      },
      db as never
    );

    const res = await verifyAndConsumeOtp(
      { phone: "+998 90 123 45 67", code },
      db as never
    );
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.user.phone, "+998901234567");
      assert.equal(res.user.fullName, "Sadulla");
    }

    // Cannot reuse the same code
    const reuse = await verifyAndConsumeOtp(
      { phone: "+998901234567", code },
      db as never
    );
    assert.equal(reuse.ok, false);
  });

  it("locks challenge after 5 wrong attempts", async () => {
    const { db } = createInMemoryOtpDb();
    const { code } = await createOtpChallenge(
      {
        phone: "+998901112233",
        fullName: "Dilshod",
        telegramUserId: "tg_200",
        telegramChatId: "chat_200",
      },
      db as never
    );

    const wrongCode = code === "11111" ? "22222" : "11111";
    for (let i = 0; i < 5; i++) {
      const attempt = await verifyAndConsumeOtp(
        { phone: "+998901112233", code: wrongCode },
        db as never
      );
      assert.equal(attempt.ok, false);
    }

    // Even the real code fails once locked
    const afterLock = await verifyAndConsumeOtp(
      { phone: "+998901112233", code },
      db as never
    );
    assert.equal(afterLock.ok, false);
  });

  it("rejects expired challenge and rejects old demo 1234", async () => {
    const { db, challenges } = createInMemoryOtpDb();
    const { code } = await createOtpChallenge(
      {
        phone: "+998909998877",
        fullName: "Aziz",
        telegramUserId: "tg_300",
        telegramChatId: "chat_300",
      },
      db as never
    );
    challenges[0].expiresAt = new Date(Date.now() - 1000);

    const expiredRes = await verifyAndConsumeOtp(
      { phone: "+998909998877", code },
      db as never
    );
    assert.equal(expiredRes.ok, false);
    if (!expiredRes.ok) assert.equal(expiredRes.status, 401);

    const demoRes = await verifyAndConsumeOtp(
      { phone: "+998909998877", code: "1234" },
      db as never
    );
    assert.equal(demoRes.ok, false);
  });

  it("invalidates previous OTPs when issuing a new one and falls back to phone on stale linkToken", async () => {
    const { db } = createInMemoryOtpDb();
    const first = await createOtpChallenge(
      {
        phone: "+998905556677",
        fullName: "Malika",
        telegramUserId: "tg_400",
        telegramChatId: "chat_400",
        linkToken: "auth_old",
      },
      db as never
    );

    const second = await createOtpChallenge(
      {
        phone: "+998905556677",
        fullName: "Malika",
        telegramUserId: "tg_400",
        telegramChatId: "chat_400",
      },
      db as never
    );

    // First OTP must no longer work after a second one was generated
    const oldTry = await verifyAndConsumeOtp(
      { phone: "+998905556677", code: first.code },
      db as never
    );
    assert.equal(oldTry.ok, false);

    // Second OTP works even if client submits a stale linkToken alongside phone
    const secondTry = await verifyAndConsumeOtp(
      { phone: "+998905556677", linkToken: "auth_stale_unmatched", code: second.code },
      db as never
    );
    assert.equal(secondTry.ok, true);
  });
});
