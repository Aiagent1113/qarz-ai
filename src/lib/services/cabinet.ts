import { canManageStaff, canResetDemo, type Role } from "../auth-core";
import { normalizePhoneUz } from "../phone";

type CabinetDb = typeof import("../prisma").prisma;

async function getDefaultDb(): Promise<CabinetDb> {
  const mod = await import("../prisma");
  return mod.prisma;
}

export async function updateUserProfile(
  params: { userId: string; fullName?: string; language?: string },
  dbArg?: CabinetDb
) {
  const db = dbArg ?? (await getDefaultDb());
  const data: Record<string, string> = {};

  if (params.fullName !== undefined) {
    const clean = String(params.fullName).trim();
    if (clean.length < 2 || clean.length > 80) {
      return {
        ok: false as const,
        status: 400,
        error: "Ism kamida 2 ta belgidan iborat bo'lishi kerak",
      };
    }
    data.fullName = clean;
  }

  if (params.language !== undefined) {
    if (params.language !== "uz" && params.language !== "ru") {
      return { ok: false as const, status: 400, error: "Noto'g'ri til tanlandi" };
    }
    data.language = params.language;
  }

  if (Object.keys(data).length === 0) {
    return { ok: false as const, status: 400, error: "O'zgartirish uchun ma'lumot yo'q" };
  }

  const user = await db.user.update({
    where: { id: params.userId },
    data,
  });

  return { ok: true as const, user };
}

export async function toggleTelegramNotifications(
  params: { userId: string; enabled: boolean },
  dbArg?: CabinetDb
) {
  const db = dbArg ?? (await getDefaultDb());
  const user = await db.user.update({
    where: { id: params.userId },
    data: { telegramNotificationsEnabled: Boolean(params.enabled) },
  });
  return { ok: true as const, enabled: user.telegramNotificationsEnabled };
}

export async function createUserShop(
  params: { userId: string; name: string },
  dbArg?: CabinetDb
) {
  const db = dbArg ?? (await getDefaultDb());
  const cleanName = String(params.name || "").trim();
  if (cleanName.length < 2 || cleanName.length > 80) {
    return {
      ok: false as const,
      status: 400,
      error: "Do'kon nomi kamida 2 ta belgidan iborat bo'lishi kerak",
    };
  }

  const result = await db.$transaction(async (tx) => {
    const shop = await tx.shop.create({
      data: {
        name: cleanName,
        ownerId: params.userId,
        isDemo: false,
        trialEndsAt: new Date(Date.now() + 30 * 86400000),
        subscriptionStatus: "trial",
      },
    });
    await tx.shopMember.create({
      data: {
        shopId: shop.id,
        userId: params.userId,
        role: "owner",
        status: "active",
      },
    });
    await tx.user.update({
      where: { id: params.userId },
      data: { activeShopId: shop.id },
    });
    return shop;
  });

  return { ok: true as const, shop: result, role: "owner" as const };
}

export async function renameShop(
  params: { userId: string; shopId: string; role: Role | "customer"; name: string },
  dbArg?: CabinetDb
) {
  const db = dbArg ?? (await getDefaultDb());
  if (params.role !== "owner") {
    return {
      ok: false as const,
      status: 403,
      error: "Do'kon nomini faqat do'kon egasi o'zgartira oladi",
    };
  }

  const cleanName = String(params.name || "").trim();
  if (cleanName.length < 2 || cleanName.length > 80) {
    return {
      ok: false as const,
      status: 400,
      error: "Do'kon nomi kamida 2 ta belgidan iborat bo'lishi kerak",
    };
  }

  const shop = await db.$transaction(async (tx) => {
    const updated = await tx.shop.update({
      where: { id: params.shopId },
      data: { name: cleanName, isDemo: false },
    });
    await tx.auditLog.create({
      data: {
        shopId: params.shopId,
        actorId: params.userId,
        action: "SHOP_RENAMED",
        entityType: "Shop",
        entityId: params.shopId,
        metadataJson: JSON.stringify({ name: cleanName }),
      },
    });
    return updated;
  });

  return { ok: true as const, shop };
}

export async function switchActiveShop(
  params: { userId: string; shopId: string },
  dbArg?: CabinetDb
) {
  const db = dbArg ?? (await getDefaultDb());
  const membership = await db.shopMember.findUnique({
    where: {
      shopId_userId: { shopId: params.shopId, userId: params.userId },
    },
    include: { shop: true },
  });

  if (!membership || membership.status !== "active") {
    return { ok: false as const, status: 403, error: "Ushbu do'konga ruxsatingiz yo'q" };
  }

  await db.user.update({
    where: { id: params.userId },
    data: { activeShopId: membership.shopId },
  });

  return {
    ok: true as const,
    shop: membership.shop,
    role: membership.role as Role,
  };
}

export async function resetShopDemoData(
  params: { userId: string; shopId: string; role: Role | "customer" },
  dbArg?: CabinetDb
) {
  const db = dbArg ?? (await getDefaultDb());
  if (!canResetDemo(params.role)) {
    return {
      ok: false as const,
      status: 403,
      error: "Demo ma'lumotlarni faqat do'kon egasi tozalay oladi",
    };
  }

  await db.$transaction(async (tx) => {
    await tx.notification.deleteMany({ where: { shopId: params.shopId } });
    await tx.payment.deleteMany({ where: { shopId: params.shopId } });
    await tx.debtEntry.deleteMany({ where: { shopId: params.shopId } });
    await tx.customer.deleteMany({ where: { shopId: params.shopId } });
    await tx.auditLog.deleteMany({ where: { shopId: params.shopId } });
    await tx.shop.update({
      where: { id: params.shopId },
      data: { isDemo: false },
    });
    await tx.auditLog.create({
      data: {
        shopId: params.shopId,
        actorId: params.userId,
        action: "SHOP_DEMO_RESET",
        entityType: "Shop",
        entityId: params.shopId,
      },
    });
  });

  return { ok: true as const };
}

export async function upsertShopStaff(
  params: {
    shopId: string;
    actorId: string;
    actorRole: Role | "customer";
    fullName: string;
    phone: string;
    targetRole?: string;
  },
  dbArg?: CabinetDb
) {
  const db = dbArg ?? (await getDefaultDb());
  if (!canManageStaff(params.actorRole)) {
    return { ok: false as const, status: 403, error: "Forbidden" };
  }

  const normalizedPhone = normalizePhoneUz(params.phone);
  const cleanName = String(params.fullName || "").trim();
  if (cleanName.length < 2 || !normalizedPhone) {
    return {
      ok: false as const,
      status: 400,
      error: "Ism va to'g'ri telefon raqami kiritilishi shart",
    };
  }

  let user = await db.user.findUnique({ where: { phone: normalizedPhone } });
  if (!user) {
    user = await db.user.create({
      data: {
        phone: normalizedPhone,
        fullName: cleanName,
        activeShopId: params.shopId,
      },
    });
  } else if (!user.activeShopId) {
    user = await db.user.update({
      where: { id: user.id },
      data: { activeShopId: params.shopId },
    });
  }

  const existingMember = await db.shopMember.findUnique({
    where: { shopId_userId: { shopId: params.shopId, userId: user.id } },
  });
  if (existingMember?.role === "owner") {
    return {
      ok: false as const,
      status: 403,
      error: "Do'kon egasining rolini o'zgartirish mumkin emas",
    };
  }

  const safeRole = params.targetRole === "manager" ? "manager" : "seller";
  const member = await db.shopMember.upsert({
    where: { shopId_userId: { shopId: params.shopId, userId: user.id } },
    update: { role: safeRole, status: "active" },
    create: {
      shopId: params.shopId,
      userId: user.id,
      role: safeRole,
      status: "active",
    },
    include: {
      user: { select: { id: true, fullName: true, phone: true } },
    },
  });

  await db.auditLog.create({
    data: {
      shopId: params.shopId,
      actorId: params.actorId,
      action: "STAFF_ADDED",
      entityType: "ShopMember",
      entityId: member.id,
      metadataJson: JSON.stringify({
        fullName: cleanName,
        phone: normalizedPhone,
        role: safeRole,
      }),
    },
  });

  return { ok: true as const, member };
}
