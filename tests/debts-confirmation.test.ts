import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseDebtLocal } from "../src/lib/ai-parser";
import {
  createShopDebt,
  listShopDebts,
  editAndResendDebt,
  hardDeleteDebt,
  confirmCustomerDebt,
  disputeCustomerDebt,
  activateDebtWithoutConfirm,
  resendDebtConfirmation,
  processStaleConfirmations,
  recordDebtPayment,
  getShopForecastReport,
  buildCustomerDebtReminderDraft,
} from "../src/lib/services/debts";

function createInMemoryDebtDb() {
  const shops = [
    { id: "s_1", name: "Anor Market", subscriptionStatus: "trial" },
    { id: "s_2", name: "Other Shop", subscriptionStatus: "trial" },
  ];
  const users = [
    {
      id: "u_seller",
      phone: "+998901111111",
      fullName: "Sotuvchi Ali",
      telegramChatId: "chat_seller",
      telegramNotificationsEnabled: true,
    },
    {
      id: "u_cust",
      phone: "+998902222222",
      fullName: "Sadulla aka",
      telegramChatId: "chat_cust",
      telegramNotificationsEnabled: true,
    },
    {
      id: "u_other_cust",
      phone: "+998903333333",
      fullName: "Boshqa Mijoz",
      telegramChatId: null,
      telegramNotificationsEnabled: true,
    },
  ];
  const customers: Array<Record<string, unknown>> = [];
  const debts: Array<Record<string, unknown>> = [];
  const installments: Array<Record<string, unknown>> = [];
  const payments: Array<Record<string, unknown>> = [];
  const notifications: Array<Record<string, unknown>> = [];
  const auditLogs: Array<Record<string, unknown>> = [];
  let seq = 1;

  const hydrateDebt = (d: Record<string, unknown>) => ({
    ...d,
    shop: shops.find((s) => s.id === d.shopId)!,
    customer: customers.find((c) => c.id === d.customerId)!,
    createdBy: users.find((u) => u.id === d.createdById)!,
    cancelledBy: null,
    payments: payments.filter((p) => p.debtId === d.id),
    installments: installments
      .filter((i) => i.debtId === d.id)
      .sort((a, b) => (a.sequenceNo as number) - (b.sequenceNo as number)),
  });

  const db = {
    shop: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        shops.find((s) => s.id === where.id) ?? null,
    },
    user: {
      findUnique: async ({ where }: { where: Record<string, unknown> }) => {
        if (where.id) return users.find((u) => u.id === where.id) ?? null;
        if (where.phone) return users.find((u) => u.phone === where.phone) ?? null;
        return null;
      },
    },
    customer: {
      findFirst: async ({
        where,
        include,
      }: {
        where: Record<string, unknown>;
        include?: { shop?: boolean; debts?: unknown };
      }) => {
        const c =
          customers.find((x) => {
            if (where.id && x.id !== where.id) return false;
            if (where.shopId && x.shopId !== where.shopId) return false;
            if (where.normalizedPhone !== undefined && x.normalizedPhone !== where.normalizedPhone)
              return false;
            if (
              where.name &&
              typeof where.name === "object" &&
              (where.name as { equals?: string }).equals &&
              String(x.name).toLowerCase() !==
                String((where.name as { equals: string }).equals).toLowerCase()
            )
              return false;
            return true;
          }) ?? null;
        if (!c) return null;
        return {
          ...c,
          ...(include?.shop ? { shop: shops.find((s) => s.id === c.shopId)! } : {}),
          ...(include?.debts
            ? {
                debts: debts.filter(
                  (d) =>
                    d.customerId === c.id &&
                    d.status === "active" &&
                    d.direction === "receivable" &&
                    (d.confirmationStatus === "confirmed" ||
                      d.confirmationStatus === "not_required")
                ),
              }
            : {}),
        };
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        if (
          data.normalizedPhone &&
          customers.some(
            (x) => x.shopId === data.shopId && x.normalizedPhone === data.normalizedPhone
          )
        ) {
          throw new Error("P2002 Unique constraint failed on [shopId, normalizedPhone]");
        }
        const c = { id: `cust_${seq++}`, ratingScore: 5, ratingSummary: null, ...data };
        customers.push(c);
        return c;
      },
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const c = customers.find((x) => x.id === where.id);
        if (!c) throw new Error("Customer not found");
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
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const instInput = data.installments as { create?: Array<Record<string, unknown>> } | undefined;
        const copy = { ...data };
        delete copy.installments;
        const d = {
          id: `debt_${seq++}`,
          paidMinor: 0,
          status: "active",
          createdAt: new Date(),
          updatedAt: new Date(),
          ...copy,
        };
        debts.push(d);
        if (instInput?.create) {
          for (const item of instInput.create) {
            installments.push({ id: `inst_${seq++}`, debtId: d.id, ...item });
          }
        }
        return hydrateDebt(d);
      },
      findMany: async ({ where }: { where: Record<string, unknown> }) => {
        return debts
          .filter((d) => {
            if (where.shopId && d.shopId !== where.shopId) return false;
            if (where.direction && d.direction !== where.direction) return false;
            if (where.status && d.status !== where.status) return false;
            if (where.confirmationStatus && d.confirmationStatus !== where.confirmationStatus)
              return false;
            if (where.staleWarningSentAt === null && d.staleWarningSentAt !== null) return false;
            if (
              where.confirmationRequestedAt &&
              typeof where.confirmationRequestedAt === "object" &&
              (where.confirmationRequestedAt as { lte?: Date }).lte
            ) {
              if (
                !d.confirmationRequestedAt ||
                (d.confirmationRequestedAt as Date) >
                  (where.confirmationRequestedAt as { lte: Date }).lte
              )
                return false;
            }
            return true;
          })
          .map(hydrateDebt);
      },
      findFirst: async ({ where }: { where: Record<string, unknown> }) => {
        const found = debts.find((d) => {
          if (where.id && d.id !== where.id) return false;
          if (where.shopId && d.shopId !== where.shopId) return false;
          return true;
        });
        return found ? hydrateDebt(found) : null;
      },
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const d = debts.find((x) => x.id === where.id);
        if (!d) throw new Error("Debt not found");
        Object.assign(d, data, { updatedAt: new Date() });
        return hydrateDebt(d);
      },
      updateMany: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
        let count = 0;
        for (const d of debts) {
          if (where.id && d.id !== where.id) continue;
          if (where.status && d.status !== where.status) continue;
          if (where.confirmationStatus && d.confirmationStatus !== where.confirmationStatus) continue;
          if (where.paidMinor !== undefined && d.paidMinor !== where.paidMinor) continue;
          if (where.staleWarningSentAt === null && d.staleWarningSentAt !== null) continue;
          Object.assign(d, data);
          count++;
        }
        return { count };
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const idx = debts.findIndex((x) => x.id === where.id);
        if (idx >= 0) debts.splice(idx, 1);
        for (let i = installments.length - 1; i >= 0; i--) {
          if (installments[i].debtId === where.id) installments.splice(i, 1);
        }
        for (let i = payments.length - 1; i >= 0; i--) {
          if (payments[i].debtId === where.id) payments.splice(i, 1);
        }
        return { id: where.id };
      },
    },
    installment: {
      findMany: async ({ where }: { where: { debtId: string } }) =>
        installments
          .filter((i) => i.debtId === where.debtId)
          .sort((a, b) => (a.sequenceNo as number) - (b.sequenceNo as number)),
      deleteMany: async ({ where }: { where: { debtId: string } }) => {
        for (let i = installments.length - 1; i >= 0; i--) {
          if (installments[i].debtId === where.debtId) installments.splice(i, 1);
        }
        return { count: 1 };
      },
      createMany: async ({ data }: { data: Array<Record<string, unknown>> }) => {
        for (const row of data) installments.push({ id: `inst_${seq++}`, ...row });
        return { count: data.length };
      },
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const inst = installments.find((x) => x.id === where.id);
        if (inst) Object.assign(inst, data);
        return inst;
      },
    },
    payment: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const p = { id: `pay_${seq++}`, createdAt: new Date(), ...data };
        payments.push(p);
        return p;
      },
      deleteMany: async ({ where }: { where: { debtId: string } }) => {
        for (let i = payments.length - 1; i >= 0; i--) {
          if (payments[i].debtId === where.debtId) payments.splice(i, 1);
        }
        return { count: 1 };
      },
    },
    notification: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const n = { id: `notif_${seq++}`, isRead: false, createdAt: new Date(), ...data };
        notifications.push(n);
        return n;
      },
      deleteMany: async ({ where }: { where: { debtId?: string } }) => {
        for (let i = notifications.length - 1; i >= 0; i--) {
          if (where.debtId && notifications[i].debtId === where.debtId) notifications.splice(i, 1);
        }
        return { count: 1 };
      },
    },
    auditLog: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        auditLogs.push(data);
        return data;
      },
    },
    $transaction: async <T>(arg: ((tx: never) => Promise<T>) | Array<Promise<unknown>>) => {
      if (typeof arg === "function") return arg(db as never);
      return Promise.all(arg);
    },
  };

  return { db, debts, customers, installments, payments, notifications, auditLogs };
}

describe("parseDebtLocal month support", () => {
  it("parses 'Sadulla aka 500 000 so'm qarz oldilar 2 oyda beradilar'", () => {
    const parsed = parseDebtLocal("Sadulla aka 500 000 so'm qarz oldilar 2 oyda beradilar");
    assert.equal(parsed.customerName, "Sadulla aka");
    assert.equal(parsed.amountMinor, 500000);
    assert.equal(parsed.currency, "UZS");
    const daysDiff = Math.round(
      (new Date(parsed.dueDate).getTime() - Date.now()) / 86400000
    );
    assert.ok(daysDiff >= 55 && daysDiff <= 65, `expected ~60 days, got ${daysDiff}`);
  });
});

describe("debt confirmation, 5-min stale alerts, payments & hard delete", () => {
  it("adds non-confirmation debt straight into main balance, while pending stays isolated", async () => {
    const { db } = createInMemoryDebtDb();
    const sentTelegram: Array<string> = [];

    // 1. Direct debt without customer confirmation (no phone needed)
    const directRes = await createShopDebt(
      {
        shopId: "s_1",
        userId: "u_seller",
        customerName: "Otabek offline",
        amountMinor: 150000,
        currency: "UZS",
        installmentCount: 1,
        requireConfirmation: false,
      },
      { db: db as never, sendTg: async (cid) => { sentTelegram.push(cid); return true; } }
    );
    assert.equal(directRes.ok, true);

    // 2. Two-way confirmation debt
    const pendingRes = await createShopDebt(
      {
        shopId: "s_1",
        userId: "u_seller",
        customerName: "Sadulla aka",
        phone: "+998902222222",
        amountMinor: 500000,
        currency: "UZS",
        installmentCount: 3,
        requireConfirmation: true,
      },
      { db: db as never, sendTg: async (cid) => { sentTelegram.push(cid); return true; } }
    );
    assert.equal(pendingRes.ok, true);
    assert.equal(sentTelegram.includes("chat_cust"), true);

    const listing = await listShopDebts({ shopId: "s_1" }, { db: db as never });
    assert.equal(listing.summary.totalUzs, 150000); // ONLY direct debt!
    assert.equal(listing.entries.length, 1);
    assert.equal(listing.pendingEntries.length, 1);
    assert.equal(listing.pendingSummary.totalUzs, 500000);
  });

  it("blocks invalid installment counts outside [1,3,6,12]", async () => {
    const { db } = createInMemoryDebtDb();
    const res = await createShopDebt(
      {
        shopId: "s_1",
        userId: "u_seller",
        customerName: "Test",
        amountMinor: 100000,
        currency: "UZS",
        installmentCount: 4,
        requireConfirmation: false,
      },
      { db: db as never, sendTg: async () => true }
    );
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.status, 400);
  });

  it("blocks payments until customer confirms, and allows once confirmed", async () => {
    const { db } = createInMemoryDebtDb();
    const created = await createShopDebt(
      {
        shopId: "s_1",
        userId: "u_seller",
        customerName: "Sadulla aka",
        phone: "+998902222222",
        amountMinor: 300000,
        currency: "UZS",
        installmentCount: 3,
        requireConfirmation: true,
      },
      { db: db as never, sendTg: async () => true }
    );
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const blockedPay = await recordDebtPayment(
      { shopId: "s_1", userId: "u_seller", debtId: created.debt.id, amountMinor: 100000 },
      { db: db as never, sendTg: async () => true }
    );
    assert.equal(blockedPay.ok, false);
    if (!blockedPay.ok) assert.equal(blockedPay.status, 400);

    // Other customer cannot confirm (IDOR protection)
    const idorConfirm = await confirmCustomerDebt(
      { debtId: created.debt.id, userId: "u_other_cust", userPhone: "+998903333333" },
      { db: db as never, sendTg: async () => true }
    );
    assert.equal(idorConfirm.ok, false);
    if (!idorConfirm.ok) assert.equal(idorConfirm.status, 403);

    // Real customer confirms
    const okConfirm = await confirmCustomerDebt(
      { debtId: created.debt.id, userId: "u_cust", userPhone: "+998902222222" },
      { db: db as never, sendTg: async () => true }
    );
    assert.equal(okConfirm.ok, true);

    // Now payment succeeds!
    const okPay = await recordDebtPayment(
      { shopId: "s_1", userId: "u_seller", debtId: created.debt.id, amountMinor: 100000 },
      { db: db as never, sendTg: async () => true }
    );
    assert.equal(okPay.ok, true);
  });

  it("handles dispute -> edit & resend -> 5-min stale warning -> activate or resend", async () => {
    const { db, debts, notifications } = createInMemoryDebtDb();
    const created = await createShopDebt(
      {
        shopId: "s_1",
        userId: "u_seller",
        customerName: "Sadulla aka",
        phone: "+998902222222",
        amountMinor: 500000,
        currency: "UZS",
        installmentCount: 1,
        requireConfirmation: true,
      },
      { db: db as never, sendTg: async () => true }
    );
    assert.equal(created.ok, true);
    if (!created.ok) return;

    // Customer disputes
    await disputeCustomerDebt(
      {
        debtId: created.debt.id,
        userId: "u_cust",
        userPhone: "+998902222222",
        reason: "Summa 450 000 edi",
      },
      { db: db as never, sendTg: async () => true }
    );
    assert.equal(debts[0].confirmationStatus, "disputed");

    // Seller edits & resends
    const edited = await editAndResendDebt(
      {
        shopId: "s_1",
        userId: "u_seller",
        debtId: created.debt.id,
        amountMinor: 450000,
      },
      { db: db as never, sendTg: async () => true }
    );
    assert.equal(edited.ok, true);
    assert.equal(debts[0].confirmationStatus, "pending");
    assert.equal(debts[0].amountMinor, 450000);

    // Simulate > 5 minutes elapsed
    debts[0].confirmationRequestedAt = new Date(Date.now() - 6 * 60 * 1000);
    const warnedCount = await processStaleConfirmations(
      { shopId: "s_1" },
      { db: db as never, sendTg: async () => true }
    );
    assert.equal(warnedCount, 1);
    assert.ok(notifications.some((n) => n.type === "stale_warning" && n.userId === "u_seller"));

    // Second check does not duplicate warning
    const warnedAgain = await processStaleConfirmations(
      { shopId: "s_1" },
      { db: db as never, sendTg: async () => true }
    );
    assert.equal(warnedAgain, 0);

    // Choice 2: Resend resets timer
    const resent = await resendDebtConfirmation(
      { shopId: "s_1", userId: "u_seller", debtId: created.debt.id },
      { db: db as never, sendTg: async () => true }
    );
    assert.equal(resent.ok, true);
    assert.equal(debts[0].staleWarningSentAt, null);

    // Choice 1: Force-add straight to main debt list
    const activated = await activateDebtWithoutConfirm(
      { shopId: "s_1", userId: "u_seller", debtId: created.debt.id },
      { db: db as never }
    );
    assert.equal(activated.ok, true);
    const report = await getShopForecastReport("s_1", { db: db as never });
    assert.equal(report.confirmedTotalUzs, 450000);
  });

  it("hard deletes test debts completely from database", async () => {
    const { db, debts, installments } = createInMemoryDebtDb();
    const created = await createShopDebt(
      {
        shopId: "s_1",
        userId: "u_seller",
        customerName: "Sinov Mijoz",
        amountMinor: 120000,
        currency: "UZS",
        installmentCount: 3,
        requireConfirmation: true,
      },
      { db: db as never, sendTg: async () => true }
    );
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const delRes = await hardDeleteDebt(
      { shopId: "s_1", userId: "u_seller", role: "seller", debtId: created.debt.id },
      { db: db as never }
    );
    assert.equal(delRes.ok, true);
    assert.equal(debts.length, 0);
    assert.equal(installments.length, 0);
  });

  it("isolates phone-less customers, avoids P2002 on edit, rebuilds installments, and rejects invalid dueDate", async () => {
    const { db, debts, installments } = createInMemoryDebtDb();

    // Two phone-less customers named "Aziz" must NOT share the same Customer row
    const d1 = await createShopDebt(
      {
        shopId: "s_1",
        userId: "u_seller",
        customerName: "Aziz",
        amountMinor: 100000,
        installmentCount: 1,
        requireConfirmation: true,
      },
      { db: db as never, sendTg: async () => true }
    );
    const d2 = await createShopDebt(
      {
        shopId: "s_1",
        userId: "u_seller",
        customerName: "Aziz",
        amountMinor: 300000,
        installmentCount: 3,
        requireConfirmation: true,
      },
      { db: db as never, sendTg: async () => true }
    );
    assert.equal(d1.ok && d2.ok, true);
    if (!d1.ok || !d2.ok) return;
    assert.notEqual(d1.debt.customerId, d2.debt.customerId);

    // Existing customer with +998902222222 exists in shop
    await createShopDebt(
      {
        shopId: "s_1",
        userId: "u_seller",
        customerName: "Sadulla",
        phone: "+998902222222",
        amountMinor: 50000,
        installmentCount: 1,
        requireConfirmation: false,
      },
      { db: db as never, sendTg: async () => true }
    );

    // Editing d2 to attach +998902222222 and new amount must NOT hit P2002 and must rebuild 3 installments
    const edited = await editAndResendDebt(
      {
        shopId: "s_1",
        userId: "u_seller",
        debtId: d2.debt.id,
        phone: "+998902222222",
        amountMinor: 600000,
      },
      { db: db as never, sendTg: async () => true }
    );
    assert.equal(edited.ok, true);
    const d2Insts = installments.filter((i) => i.debtId === d2.debt.id);
    assert.equal(d2Insts.length, 3);
    assert.equal(d2Insts[0].amountMinor, 200000);
    assert.equal(debts.find((d) => d.id === d1.debt.id)?.customerId !== debts.find((d) => d.id === d2.debt.id)?.customerId, true);

    // Invalid dueDate returns 400
    const badDate = await editAndResendDebt(
      { shopId: "s_1", userId: "u_seller", debtId: d2.debt.id, dueDate: "not-a-date" },
      { db: db as never, sendTg: async () => true }
    );
    assert.equal(badDate.ok, false);
    if (!badDate.ok) assert.equal(badDate.status, 400);
  });

  it("blocks seller from hard-deleting customer-confirmed debt and builds reminder draft without sending", async () => {
    const { db, notifications } = createInMemoryDebtDb();
    let tgCalls = 0;

    const created = await createShopDebt(
      {
        shopId: "s_1",
        userId: "u_seller",
        customerName: "Sadulla aka",
        phone: "+998902222222",
        amountMinor: 200000,
        installmentCount: 1,
        requireConfirmation: true,
      },
      { db: db as never, sendTg: async () => true }
    );
    assert.equal(created.ok, true);
    if (!created.ok) return;

    await confirmCustomerDebt(
      { debtId: created.debt.id, userId: "u_cust", userPhone: "+998902222222" },
      { db: db as never, sendTg: async () => true }
    );

    const sellerDelete = await hardDeleteDebt(
      { shopId: "s_1", userId: "u_seller", role: "seller", debtId: created.debt.id },
      { db: db as never }
    );
    assert.equal(sellerDelete.ok, false);
    if (!sellerDelete.ok) assert.equal(sellerDelete.status, 403);

    const notifCountBefore = notifications.length;
    const draft = await buildCustomerDebtReminderDraft(
      { shopId: "s_1", customerId: created.debt.customerId, tone: "strict", language: "uz" },
      { db: db as never, sendTg: async () => { tgCalls++; return true; } }
    );
    assert.equal(draft.ok, true);
    assert.equal(notifications.length, notifCountBefore);
    assert.equal(tgCalls, 0);
  });

  it("formats USD remaining limit cleanly in payment overpayment error", async () => {
    const { db } = createInMemoryDebtDb();
    const created = await createShopDebt(
      {
        shopId: "s_1",
        userId: "u_seller",
        customerName: "Dollar Mijoz",
        amountMinor: 1000, // $10.00
        currency: "USD",
        installmentCount: 1,
        requireConfirmation: false,
      },
      { db: db as never, sendTg: async () => true }
    );
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const overpay = await recordDebtPayment(
      {
        shopId: "s_1",
        userId: "u_seller",
        debtId: created.debt.id,
        amountMinor: 2000, // $20.00 > $10.00
      },
      { db: db as never, sendTg: async () => true }
    );
    assert.equal(overpay.ok, false);
    if (!overpay.ok) {
      assert.equal(overpay.status, 400);
      assert.match(overpay.error, /\$10/);
      assert.equal(overpay.error.includes("1000"), false);
    }
  });
});
