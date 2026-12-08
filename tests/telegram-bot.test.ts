import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { handleTelegramUpdate, type TelegramUpdate } from "../src/lib/services/bot-handler";

function createBotTestHarness() {
  const users: Array<Record<string, unknown>> = [
    {
      id: "u_seller",
      phone: "+998901111111",
      fullName: "Ali Sotuvchi",
      telegramUserId: "1001",
      telegramChatId: "1001",
      telegramNotificationsEnabled: true,
      activeShopId: "s_1",
      memberships: [
        { shopId: "s_1", role: "seller", status: "active", shop: { id: "s_1", name: "Anor Market", subscriptionStatus: "trial" } },
      ],
    },
  ];
  const shops = [{ id: "s_1", name: "Anor Market", subscriptionStatus: "trial" }];
  const memberships = [
    { shopId: "s_1", userId: "u_seller", role: "seller", status: "active", shop: shops[0] },
  ];
  const customers: Array<Record<string, unknown>> = [];
  const debts: Array<Record<string, unknown>> = [];
  const sessions = new Map<string, { chatId: string; step: string; payloadJson: string | null }>();
  const updateLogs = new Set<number>();
  const challenges: Array<Record<string, unknown>> = [];
  const sentMessages: Array<{ chatId: string; text: string; extra?: Record<string, unknown> }> = [];
  const callbackAnswers: Array<{ id: string; text?: string }> = [];
  const notifications: Array<Record<string, unknown>> = [];
  let seq = 1;

  const hydrateDebt = (d: Record<string, unknown>): Record<string, unknown> => ({
    ...d,
    shop: shops.find((s) => s.id === d.shopId)!,
    customer: customers.find((c) => c.id === d.customerId)!,
    createdBy: users.find((u) => u.id === d.createdById)!,
    payments: [],
    installments: [],
  });

  const db = {
    telegramUpdateLog: {
      findUnique: async ({ where }: { where: { updateId: number } }) =>
        updateLogs.has(where.updateId) ? { updateId: where.updateId } : null,
      create: async ({ data }: { data: { updateId: number } }) => {
        updateLogs.add(data.updateId);
        return data;
      },
      deleteMany: async ({ where }: { where: { updateId: number } }) => {
        const deleted = updateLogs.delete(where.updateId) ? 1 : 0;
        return { count: deleted };
      },
    },
    telegramSession: {
      findUnique: async ({ where }: { where: { chatId: string } }) =>
        sessions.get(where.chatId) ?? null,
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { chatId: string };
        create: { chatId: string; step: string; payloadJson?: string | null };
        update: { step?: string; payloadJson?: string | null };
      }) => {
        const cur = sessions.get(where.chatId);
        const next = cur
          ? { ...cur, ...update }
          : { chatId: create.chatId, step: create.step, payloadJson: create.payloadJson ?? null };
        sessions.set(where.chatId, next);
        return next;
      },
    },
    user: {
      findUnique: async ({ where }: { where: Record<string, unknown> }) => {
        let u: Record<string, unknown> | undefined;
        if (where.telegramUserId) u = users.find((x) => x.telegramUserId === where.telegramUserId);
        else if (where.phone) u = users.find((x) => x.phone === where.phone);
        else if (where.id) u = users.find((x) => x.id === where.id);
        if (!u) return null;
        return {
          ...u,
          memberships: memberships.filter((m) => m.userId === u!.id),
        };
      },
      updateMany: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
        for (const u of users) {
          if (where.telegramUserId && u.telegramUserId === where.telegramUserId) {
            if (!where.phone || u.phone !== (where.phone as { not?: string }).not) {
              Object.assign(u, data);
            }
          }
        }
        return { count: 1 };
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const u = { id: `u_${seq++}`, language: "uz", telegramNotificationsEnabled: true, ...data };
        users.push(u);
        return u;
      },
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const u = users.find((x) => x.id === where.id)!;
        Object.assign(u, data);
        return u;
      },
    },
    shop: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        shops.find((s) => s.id === where.id) ?? null,
    },
    otpChallenge: {
      count: async () => 0,
      updateMany: async ({
        where,
        data,
      }: {
        where: Record<string, unknown>;
        data: Record<string, unknown>;
      }) => {
        let count = 0;
        for (const c of challenges) {
          if (where.phone && c.phone !== where.phone) continue;
          if (where.consumedAt === null && c.consumedAt !== null) continue;
          Object.assign(c, data);
          count++;
        }
        return { count };
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const c = { id: `otp_${seq++}`, attempts: 0, consumedAt: null, createdAt: new Date(), ...data };
        challenges.push(c);
        return c;
      },
    },
    customer: {
      findFirst: async ({ where }: { where: Record<string, unknown> }) =>
        customers.find((c) => {
          if (where.shopId && c.shopId !== where.shopId) return false;
          if (where.normalizedPhone !== undefined && c.normalizedPhone !== where.normalizedPhone) return false;
          return true;
        }) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        if (
          data.normalizedPhone &&
          customers.some(
            (x) => x.shopId === data.shopId && x.normalizedPhone === data.normalizedPhone
          )
        ) {
          throw new Error("P2002 Unique constraint failed on [shopId, normalizedPhone]");
        }
        const c = { id: `c_${seq++}`, ratingScore: 5, ...data };
        customers.push(c);
        return c;
      },
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const c = customers.find((x) => x.id === where.id)!;
        const nextNorm = data.normalizedPhone !== undefined ? data.normalizedPhone : c.normalizedPhone;
        if (
          nextNorm &&
          customers.some((x) => x.id !== c.id && x.shopId === c.shopId && x.normalizedPhone === nextNorm)
        ) {
          throw new Error("P2002 Unique constraint failed on [shopId, normalizedPhone]");
        }
        Object.assign(c, data);
        return c;
      },
    },
    debtEntry: {
      findFirst: async ({ where }: { where: Record<string, unknown> }) => {
        const d = debts.find((x) => {
          if (where.id && x.id !== where.id) return false;
          if (where.inviteToken && x.inviteToken !== where.inviteToken) return false;
          if (where.shopId && x.shopId !== where.shopId) return false;
          return true;
        });
        return d ? hydrateDebt(d) : null;
      },
      findMany: async ({ where }: { where: Record<string, unknown> }) =>
        debts
          .filter((d) => {
            if (where.shopId && d.shopId !== where.shopId) return false;
            if (where.direction && d.direction !== where.direction) return false;
            if (where.status && typeof where.status === "string" && d.status !== where.status)
              return false;
            if (where.confirmationStatus && typeof where.confirmationStatus === "string" && d.confirmationStatus !== where.confirmationStatus)
              return false;
            if (where.staleWarningSentAt === null && d.staleWarningSentAt !== null) return false;
            return true;
          })
          .map(hydrateDebt),
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const copy = { ...data };
        delete copy.installments;
        const d = { id: `d_${seq++}`, paidMinor: 0, status: "active", createdAt: new Date(), ...copy };
        debts.push(d);
        return hydrateDebt(d);
      },
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const d = debts.find((x) => x.id === where.id)!;
        Object.assign(d, data);
        return hydrateDebt(d);
      },
      updateMany: async () => ({ count: 0 }),
    },
    notification: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const n = { id: `n_${seq++}`, ...data };
        notifications.push(n);
        return n;
      },
    },
    auditLog: {
      create: async () => ({}),
    },
    $transaction: async <T>(fn: (tx: never) => Promise<T>) => fn(db as never),
  };

  const deps = {
    db: db as never,
    sendTg: async (chatId: string, text: string, extra?: Record<string, unknown>) => {
      sentMessages.push({ chatId, text, extra });
      return true;
    },
    answerCb: async (id: string, text?: string) => {
      callbackAnswers.push({ id, text });
      return true;
    },
    editMsg: async (chatId: string, _msgId: number, text: string) => {
      sentMessages.push({ chatId, text });
      return true;
    },
  };

  return { db, customers, deps, users, debts, challenges, sentMessages, callbackAnswers };
}

describe("Telegram bot handler", () => {
  it("runs onboarding (/start -> name -> rejects typed phone & foreign contact -> accepts own contact -> 5-digit OTP)", async () => {
    const h = createBotTestHarness();

    // 1. /start
    await handleTelegramUpdate(
      {
        update_id: 1,
        message: { chat: { id: 2002 }, from: { id: 2002 }, text: "/start auth_tok1" },
      } as TelegramUpdate,
      h.deps
    );
    assert.match(h.sentMessages.at(-1)!.text, /ism-familiyangiz/i);

    // 2. Duplicate update_id is ignored
    const countBefore = h.sentMessages.length;
    await handleTelegramUpdate(
      {
        update_id: 1,
        message: { chat: { id: 2002 }, from: { id: 2002 }, text: "/start auth_tok1" },
      } as TelegramUpdate,
      h.deps
    );
    assert.equal(h.sentMessages.length, countBefore);

    // 3. Name entered -> asks for request_contact
    await handleTelegramUpdate(
      {
        update_id: 2,
        message: { chat: { id: 2002 }, from: { id: 2002 }, text: "Sadulla Karimov" },
      } as TelegramUpdate,
      h.deps
    );
    assert.match(h.sentMessages.at(-1)!.text, /Telefon raqam/i);

    // 4. Rejects typed phone string
    await handleTelegramUpdate(
      {
        update_id: 3,
        message: { chat: { id: 2002 }, from: { id: 2002 }, text: "+998902222222" },
      } as TelegramUpdate,
      h.deps
    );
    assert.equal(h.challenges.length, 0);
    assert.match(h.sentMessages.at(-1)!.text, /tugmasini bosing/i);

    // 5. Rejects foreign contact user_id
    await handleTelegramUpdate(
      {
        update_id: 4,
        message: {
          chat: { id: 2002 },
          from: { id: 2002 },
          contact: { phone_number: "998909999999", first_name: "Other", user_id: 9999 },
        },
      } as TelegramUpdate,
      h.deps
    );
    assert.equal(h.challenges.length, 0);

    // 6. Accepts own contact and issues 5-digit OTP
    await handleTelegramUpdate(
      {
        update_id: 5,
        message: {
          chat: { id: 2002 },
          from: { id: 2002 },
          contact: { phone_number: "998902222222", first_name: "Sadulla", user_id: 2002 },
        },
      } as TelegramUpdate,
      h.deps
    );
    assert.equal(h.challenges.length, 1);
    assert.match(h.sentMessages.at(-1)!.text, /\d{5}/);
  });

  it("lets seller view reports & create debt with preview, and lets customer confirm via inline button", async () => {
    const h = createBotTestHarness();

    // Register customer 2002 directly first
    await handleTelegramUpdate(
      {
        update_id: 10,
        message: { chat: { id: 2002 }, from: { id: 2002 }, text: "/start" },
      } as TelegramUpdate,
      h.deps
    );
    await handleTelegramUpdate(
      {
        update_id: 11,
        message: { chat: { id: 2002 }, from: { id: 2002 }, text: "Sadulla" },
      } as TelegramUpdate,
      h.deps
    );
    await handleTelegramUpdate(
      {
        update_id: 12,
        message: {
          chat: { id: 2002 },
          from: { id: 2002 },
          contact: { phone_number: "+998902222222", first_name: "Sadulla", user_id: 2002 },
        },
      } as TelegramUpdate,
      h.deps
    );

    // Seller initiates debt entry
    await handleTelegramUpdate(
      {
        update_id: 13,
        message: { chat: { id: 1001 }, from: { id: 1001 }, text: "➕ Qarz yozish" },
      } as TelegramUpdate,
      h.deps
    );
    await handleTelegramUpdate(
      {
        update_id: 14,
        message: {
          chat: { id: 1001 },
          from: { id: 1001 },
          text: "Sadulla aka 500 000 so'm 2 oyda beradi +998902222222",
        },
      } as TelegramUpdate,
      h.deps
    );
    assert.match(h.sentMessages.at(-1)!.text, /500.*so'm/);

    // Seller confirms sending to customer
    await handleTelegramUpdate(
      {
        update_id: 15,
        callback_query: {
          id: "cb_1",
          from: { id: 1001 },
          message: { chat: { id: 1001 }, message_id: 50 },
          data: "bot_save_debt:confirm",
        },
      } as TelegramUpdate,
      h.deps
    );
    assert.equal(h.debts.length, 1);
    assert.equal(h.debts[0].confirmationStatus, "pending");

    // Customer confirms via inline button
    await handleTelegramUpdate(
      {
        update_id: 16,
        callback_query: {
          id: "cb_2",
          from: { id: 2002 },
          message: { chat: { id: 2002 }, message_id: 60 },
          data: `confirm_debt:${h.debts[0].id}`,
        },
      } as TelegramUpdate,
      h.deps
    );
    assert.equal(h.debts[0].confirmationStatus, "confirmed");

    // Seller checks report -> sees confirmed 500 000 so'm
    await handleTelegramUpdate(
      {
        update_id: 17,
        message: { chat: { id: 1001 }, from: { id: 1001 }, text: "📊 Hisobot va tahlil" },
      } as TelegramUpdate,
      h.deps
    );
    assert.match(h.sentMessages.at(-1)!.text, /500/);
  });

  it("rejects contact without user_id, ignores group chats, handles invite P2002 safely, and lets menu override awaiting_debt_text", async () => {
    const h = createBotTestHarness();

    // Group chat must be ignored completely (no OTP/debt leak)
    const msgBefore = h.sentMessages.length;
    await handleTelegramUpdate(
      {
        update_id: 20,
        message: { chat: { id: -99999 }, from: { id: 1001 }, text: "🔑 Ilovaga kirish kodi" },
      } as TelegramUpdate,
      h.deps
    );
    assert.equal(h.sentMessages.length, msgBefore);

    // Contact card missing user_id must be rejected
    await handleTelegramUpdate(
      { update_id: 21, message: { chat: { id: 3003 }, from: { id: 3003 }, text: "/start" } } as TelegramUpdate,
      h.deps
    );
    await handleTelegramUpdate(
      { update_id: 22, message: { chat: { id: 3003 }, from: { id: 3003 }, text: "Attacker" } } as TelegramUpdate,
      h.deps
    );
    await handleTelegramUpdate(
      {
        update_id: 23,
        message: {
          chat: { id: 3003 },
          from: { id: 3003 },
          contact: { phone_number: "+998901111111", first_name: "Ali" },
        },
      } as TelegramUpdate,
      h.deps
    );
    assert.equal(h.challenges.length, 0);

    // Menu button clicked while inside awaiting_debt_text must run menu command, not parse button as debt
    await handleTelegramUpdate(
      { update_id: 24, message: { chat: { id: 1001 }, from: { id: 1001 }, text: "➕ Qarz yozish" } } as TelegramUpdate,
      h.deps
    );
    await handleTelegramUpdate(
      { update_id: 25, message: { chat: { id: 1001 }, from: { id: 1001 }, text: "📊 Hisobot va tahlil" } } as TelegramUpdate,
      h.deps
    );
    assert.match(h.sentMessages.at(-1)!.text, /Hisobot/);

    // Invite claim when shop already has a Customer with that normalizedPhone must re-point debt instead of P2002
    const existingCust = await h.db.customer.create({
      data: { shopId: "s_1", name: "Mijoz Old", phone: "+998904445566", normalizedPhone: "+998904445566" },
    });
    const phoneLessCust = await h.db.customer.create({
      data: { shopId: "s_1", name: "Mijoz New", phone: null, normalizedPhone: null },
    });
    const invitedDebt = await h.db.debtEntry.create({
      data: {
        shopId: "s_1",
        customerId: phoneLessCust.id,
        direction: "receivable",
        amountMinor: 90000,
        currency: "UZS",
        confirmationStatus: "pending",
        inviteToken: "inv_test123",
        createdById: "u_seller",
      },
    });
    await handleTelegramUpdate(
      { update_id: 26, message: { chat: { id: 4004 }, from: { id: 4004 }, text: "/start inv_test123" } } as TelegramUpdate,
      h.deps
    );
    await handleTelegramUpdate(
      { update_id: 27, message: { chat: { id: 4004 }, from: { id: 4004 }, text: "Mijoz Old" } } as TelegramUpdate,
      h.deps
    );
    await handleTelegramUpdate(
      {
        update_id: 28,
        message: {
          chat: { id: 4004 },
          from: { id: 4004 },
          contact: { phone_number: "+998904445566", first_name: "Mijoz", user_id: 4004 },
        },
      } as TelegramUpdate,
      h.deps
    );
    const updatedDebt = h.debts.find((d) => d.id === (invitedDebt as { id: string }).id);
    assert.equal(updatedDebt?.customerId, existingCust.id);
  });

  it("propagates non-P2002 DB errors and rolls back updateId log on dispatch failure", async () => {
    const h = createBotTestHarness();

    const originalCreate = h.db.telegramUpdateLog.create;
    h.db.telegramUpdateLog.create = async () => {
      throw new Error("Connection terminated unexpectedly");
    };
    await assert.rejects(
      () =>
        handleTelegramUpdate(
          { update_id: 901, message: { chat: { id: 5005 }, from: { id: 5005 }, text: "/start" } } as TelegramUpdate,
          h.deps
        ),
      /Connection terminated/
    );
    h.db.telegramUpdateLog.create = originalCreate;

    const originalUpsert = h.db.telegramSession.upsert;
    h.db.telegramSession.upsert = async () => {
      throw new Error("Transient DB failure");
    };
    await assert.rejects(
      () =>
        handleTelegramUpdate(
          { update_id: 902, message: { chat: { id: 5005 }, from: { id: 5005 }, text: "/start" } } as TelegramUpdate,
          h.deps
        ),
      /Transient DB failure/
    );
    // Retrying same update_id after recovery must succeed instead of being treated as duplicate
    h.db.telegramSession.upsert = originalUpsert;
    const retryRes = await handleTelegramUpdate(
      { update_id: 902, message: { chat: { id: 5005 }, from: { id: 5005 }, text: "/start" } } as TelegramUpdate,
      h.deps
    );
    assert.equal(retryRes.duplicate, undefined);
    assert.match(h.sentMessages.at(-1)!.text, /ism-familiyangiz/i);
  });
});
