import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  updateUserProfile,
  createUserShop,
  renameShop,
  switchActiveShop,
  resetShopDemoData,
  upsertShopStaff,
} from "../src/lib/services/cabinet";

function createInMemoryCabinetDb() {
  const users = [
    { id: "u_owner1", phone: "+998901111111", fullName: "Owner One", language: "uz", activeShopId: "s_1" },
    { id: "u_seller1", phone: "+998902222222", fullName: "Seller One", language: "uz", activeShopId: "s_1" },
    { id: "u_owner2", phone: "+998903333333", fullName: "Owner Two", language: "uz", activeShopId: "s_2" },
  ];
  const shops = [
    { id: "s_1", name: "Baraka Market", ownerId: "u_owner1", isDemo: true, subscriptionStatus: "trial" },
    { id: "s_2", name: "Anor Market", ownerId: "u_owner2", isDemo: false, subscriptionStatus: "trial" },
  ];
  const memberships = [
    { id: "m_1", shopId: "s_1", userId: "u_owner1", role: "owner", status: "active" },
    { id: "m_2", shopId: "s_1", userId: "u_seller1", role: "seller", status: "active" },
    { id: "m_3", shopId: "s_2", userId: "u_owner2", role: "owner", status: "active" },
  ];
  const customers = [
    { id: "c_1", shopId: "s_1", name: "Demo Mijoz" },
    { id: "c_2", shopId: "s_2", name: "Real Mijoz Shop 2" },
  ];
  const debts = [
    { id: "d_1", shopId: "s_1", customerId: "c_1", amountMinor: 100000 },
    { id: "d_2", shopId: "s_2", customerId: "c_2", amountMinor: 250000 },
  ];
  const payments = [{ id: "p_1", shopId: "s_1", debtId: "d_1", amountMinor: 10000 }];
  const notifications = [
    { id: "n_1", shopId: "s_1", userId: "u_owner1" },
    { id: "n_2", shopId: "s_2", userId: "u_owner2" },
  ];
  const auditLogs: Array<Record<string, unknown>> = [];
  let seq = 10;

  const filterOut = <T extends { shopId?: string | null }>(arr: T[], shopId: string) => {
    for (let i = arr.length - 1; i >= 0; i--) {
      if (arr[i].shopId === shopId) arr.splice(i, 1);
    }
  };

  const db = {
    user: {
      findUnique: async ({ where }: { where: Record<string, unknown> }) =>
        users.find((u) => (where.phone ? u.phone === where.phone : u.id === where.id)) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const u = { id: `u_${seq++}`, language: "uz", ...data } as (typeof users)[number];
        users.push(u);
        return u;
      },
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const u = users.find((x) => x.id === where.id);
        if (!u) throw new Error("User not found");
        Object.assign(u, data);
        return u;
      },
    },
    shop: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const s = { id: `s_${seq++}`, isDemo: false, subscriptionStatus: "trial", ...data } as (typeof shops)[number];
        shops.push(s);
        return s;
      },
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const s = shops.find((x) => x.id === where.id);
        if (!s) throw new Error("Shop not found");
        Object.assign(s, data);
        return s;
      },
    },
    shopMember: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const m = { id: `m_${seq++}`, ...data } as (typeof memberships)[number];
        memberships.push(m);
        return m;
      },
      findUnique: async ({
        where,
      }: {
        where: { shopId_userId: { shopId: string; userId: string } };
      }) => {
        const m = memberships.find(
          (x) =>
            x.shopId === where.shopId_userId.shopId &&
            x.userId === where.shopId_userId.userId
        );
        if (!m) return null;
        return { ...m, shop: shops.find((s) => s.id === m.shopId)! };
      },
    },
    notification: {
      deleteMany: async ({ where }: { where: { shopId: string } }) => {
        filterOut(notifications, where.shopId);
        return { count: 1 };
      },
    },
    payment: {
      deleteMany: async ({ where }: { where: { shopId: string } }) => {
        filterOut(payments, where.shopId);
        return { count: 1 };
      },
    },
    debtEntry: {
      deleteMany: async ({ where }: { where: { shopId: string } }) => {
        filterOut(debts, where.shopId);
        return { count: 1 };
      },
    },
    customer: {
      deleteMany: async ({ where }: { where: { shopId: string } }) => {
        filterOut(customers, where.shopId);
        return { count: 1 };
      },
    },
    auditLog: {
      deleteMany: async ({ where }: { where: { shopId: string } }) => {
        filterOut(auditLogs as Array<{ shopId?: string }>, where.shopId);
        return { count: 0 };
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        auditLogs.push(data);
        return data;
      },
    },
    $transaction: async <T>(fn: (tx: never) => Promise<T>) => fn(db as never),
  };

  return { db, users, shops, memberships, customers, debts, payments, notifications };
}

describe("cabinet and cross-shop isolation", () => {
  it("allows user to update own profile name and language", async () => {
    const { db } = createInMemoryCabinetDb();
    const res = await updateUserProfile(
      { userId: "u_owner1", fullName: "Alisher Valiyev", language: "ru" },
      db as never
    );
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.user.fullName, "Alisher Valiyev");
      assert.equal(res.user.language, "ru");
    }
  });

  it("blocks seller from renaming shop or resetting demo data (403)", async () => {
    const { db, shops, debts } = createInMemoryCabinetDb();
    const renameRes = await renameShop(
      { userId: "u_seller1", shopId: "s_1", role: "seller", name: "Hacked" },
      db as never
    );
    assert.equal(renameRes.ok, false);
    if (!renameRes.ok) assert.equal(renameRes.status, 403);
    assert.equal(shops[0].name, "Baraka Market");

    const resetRes = await resetShopDemoData(
      { userId: "u_seller1", shopId: "s_1", role: "seller" },
      db as never
    );
    assert.equal(resetRes.ok, false);
    if (!resetRes.ok) assert.equal(resetRes.status, 403);
    assert.equal(debts.length, 2);
  });

  it("scopes demo reset strictly to owner's active shop without touching other shops", async () => {
    const { db, shops, customers, debts, payments, notifications } = createInMemoryCabinetDb();
    const res = await resetShopDemoData(
      { userId: "u_owner1", shopId: "s_1", role: "owner" },
      db as never
    );
    assert.equal(res.ok, true);
    assert.equal(shops[0].isDemo, false);
    // Shop 1 wiped
    assert.equal(customers.filter((c) => c.shopId === "s_1").length, 0);
    assert.equal(debts.filter((d) => d.shopId === "s_1").length, 0);
    assert.equal(payments.filter((p) => p.shopId === "s_1").length, 0);
    assert.equal(notifications.filter((n) => n.shopId === "s_1").length, 0);
    // Shop 2 untouched!
    assert.equal(customers.filter((c) => c.shopId === "s_2").length, 1);
    assert.equal(debts.filter((d) => d.shopId === "s_2").length, 1);
    assert.equal(notifications.filter((n) => n.shopId === "s_2").length, 1);
  });

  it("prevents switching into a shop where user is not an active member", async () => {
    const { db } = createInMemoryCabinetDb();
    const res = await switchActiveShop(
      { userId: "u_owner1", shopId: "s_2" },
      db as never
    );
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.status, 403);
  });

  it("allows customer without shop to create their own personal shop", async () => {
    const { db, shops } = createInMemoryCabinetDb();
    const res = await createUserShop(
      { userId: "u_owner1", name: "Yangi Do'konim" },
      db as never
    );
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.shop.name, "Yangi Do'konim");
      assert.equal(res.role, "owner");
      assert.ok(shops.some((s) => s.name === "Yangi Do'konim"));
    }
  });

  it("blocks manager from overwriting owner role via staff management (403)", async () => {
    const { db, memberships } = createInMemoryCabinetDb();
    const res = await upsertShopStaff(
      {
        shopId: "s_1",
        actorId: "u_seller1",
        actorRole: "manager",
        fullName: "Owner Hack",
        phone: "+998901111111",
        targetRole: "seller",
      },
      db as never
    );
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.status, 403);
    assert.equal(memberships.find((m) => m.userId === "u_owner1")?.role, "owner");
  });
});
