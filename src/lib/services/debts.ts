import crypto from "crypto";
import { canCancelDebt, canViewReports, type Role } from "../auth-core";
import { computeCustomerRating, formatMoney, getDueStatus } from "../format";
import { normalizePhoneUz } from "../phone";
import {
  buildTelegramDeepLink,
  buildTelegramDeepLinkAsync,
  escapeHtml,
  resolveTelegramBotUsername,
} from "../telegram";
import { notifyUser, resolveDb, type ServiceDeps } from "./notifications";

export const ALLOWED_INSTALLMENTS = [1, 3, 6, 12] as const;
const STALE_CONFIRM_MINUTES = 5;
const REMINDER_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export function isConfirmedForBalance(confirmationStatus: string): boolean {
  return confirmationStatus === "confirmed" || confirmationStatus === "not_required";
}

function buildInstallmentRows(
  amountMinor: number,
  installmentCount: number,
  startDue: Date
) {
  if (installmentCount <= 1) return [];
  const baseSlice = Math.floor(amountMinor / installmentCount);
  return Array.from({ length: installmentCount }, (_, idx) => {
    const sliceAmount =
      idx === installmentCount - 1
        ? amountMinor - baseSlice * (installmentCount - 1)
        : baseSlice;
    const sliceDue = new Date(startDue);
    sliceDue.setMonth(sliceDue.getMonth() + idx);
    return {
      sequenceNo: idx + 1,
      dueDate: sliceDue,
      amountMinor: sliceAmount,
      paidMinor: 0,
      status: "pending",
    };
  });
}

function buildConfirmationKeyboard(debtId: string) {
  return {
    reply_markup: {
      inline_keyboard: [
        [
          { text: "✅ Tasdiqlayman", callback_data: `confirm_debt:${debtId}` },
          { text: "❌ Rad etish", callback_data: `dispute_debt:${debtId}` },
        ],
      ],
    },
  };
}

function buildStaleChoiceKeyboard(debtId: string) {
  return {
    reply_markup: {
      inline_keyboard: [
        [{ text: "✅ Qarz ro'yxatiga qo'shish", callback_data: `stale_activate:${debtId}` }],
        [{ text: "📩 Mijozga yana eslatma yuborish", callback_data: `stale_resend:${debtId}` }],
      ],
    },
  };
}

async function sendCustomerConfirmationPrompt(
  params: {
    debtId: string;
    shopId: string;
    shopName: string;
    customerName: string;
    normalizedPhone: string | null;
    amountMinor: number;
    currency: string;
    dueDate: Date | null;
    itemsNote: string | null;
    inviteToken: string | null;
  },
  deps: ServiceDeps
): Promise<{ sentTelegram: boolean; inviteUrl: string | null }> {
  const db = await resolveDb(deps.db);
  const inviteUrl = params.inviteToken
    ? await buildTelegramDeepLinkAsync(params.inviteToken)
    : null;

  if (!params.normalizedPhone) {
    return { sentTelegram: false, inviteUrl };
  }

  const customerUser = await db.user.findUnique({
    where: { phone: params.normalizedPhone },
  });
  if (!customerUser) {
    return { sentTelegram: false, inviteUrl };
  }

  const moneyText = formatMoney(params.amountMinor, params.currency);
  const dueStr = params.dueDate ? params.dueDate.toISOString().slice(0, 10) : "kelishilgan";
  const noteLine = params.itemsNote ? `\nIzoh: ${escapeHtml(params.itemsNote)}` : "";

  const res = await notifyUser(
    {
      userId: customerUser.id,
      shopId: params.shopId,
      debtId: params.debtId,
      type: "debt_pending",
      title: `${params.shopName}: yangi qarzni tasdiqlang`,
      body: `${moneyText} qarz yozildi (muddat: ${dueStr}). Ilova yoki botdan tasdiqlang.`,
      telegramText:
        `<b>📝 Yangi qarz yozuvi (${escapeHtml(params.shopName)})</b>\n\n` +
        `Mijoz: <b>${escapeHtml(params.customerName)}</b>\n` +
        `Summa: <b>${moneyText}</b>\n` +
        `Muddat: <b>${dueStr}</b>${noteLine}\n\n` +
        `Ushbu qarzni tasdiqlaysizmi?`,
      telegramExtra: buildConfirmationKeyboard(params.debtId),
    },
    deps
  );

  return { sentTelegram: res.sentTelegram, inviteUrl };
}

export async function createShopDebt(
  input: {
    shopId: string;
    userId: string;
    customerName: string;
    phone?: string | null;
    amountMinor: number;
    currency?: string;
    dueDate?: string | Date | null;
    itemsNote?: string | null;
    installmentCount?: number;
    direction?: string;
    source?: string;
    requireConfirmation?: boolean;
  },
  deps: ServiceDeps = {}
) {
  const db = await resolveDb(deps.db);

  const shop = await db.shop.findUnique({ where: { id: input.shopId } });
  if (!shop) return { ok: false as const, status: 404, error: "Do'kon topilmadi" };
  if (shop.subscriptionStatus === "expired") {
    return {
      ok: false as const,
      status: 403,
      error: "Obuna muddati tugagan — faqat ko'rish rejimi",
    };
  }

  const customerName = String(input.customerName || "").trim();
  const amountMinor = Math.round(Number(input.amountMinor) || 0);
  if (!customerName || amountMinor <= 0) {
    return { ok: false as const, status: 400, error: "Mijoz ismi va summa kiritilishi shart" };
  }

  const installmentCount = Math.round(Number(input.installmentCount) || 1);
  if (!ALLOWED_INSTALLMENTS.includes(installmentCount as (typeof ALLOWED_INSTALLMENTS)[number])) {
    return {
      ok: false as const,
      status: 400,
      error: "Bo'lib to'lash faqat 1, 3, 6 yoki 12 oy bo'lishi mumkin",
    };
  }

  const direction = input.direction === "payable" ? "payable" : "receivable";
  const currency = input.currency === "USD" ? "USD" : "UZS";
  const normalizedPhone = normalizePhoneUz(input.phone);
  if (input.phone && String(input.phone).trim().length > 0 && !normalizedPhone) {
    return { ok: false as const, status: 400, error: "Telefon raqam formati noto'g'ri" };
  }

  const requireConfirmation =
    direction === "receivable" && input.requireConfirmation === true;

  let customer = normalizedPhone
    ? await db.customer.findFirst({
        where: { shopId: input.shopId, normalizedPhone },
      })
    : null;

  const linkedUser = normalizedPhone
    ? await db.user.findUnique({ where: { phone: normalizedPhone } })
    : null;

  if (!customer) {
    customer = await db.customer.create({
      data: {
        shopId: input.shopId,
        name: customerName,
        phone: normalizedPhone,
        normalizedPhone,
        userId: linkedUser?.id ?? null,
      },
    });
  } else if (linkedUser && !customer.userId) {
    customer = await db.customer.update({
      where: { id: customer.id },
      data: { userId: linkedUser.id },
    });
  }

  const startDue = input.dueDate
    ? new Date(input.dueDate)
    : new Date(Date.now() + 30 * 86400000);
  if (Number.isNaN(startDue.getTime())) {
    return { ok: false as const, status: 400, error: "Qaytarish muddati noto'g'ri formatda" };
  }
  const inviteToken = requireConfirmation
    ? `inv_${crypto.randomBytes(10).toString("hex")}`
    : null;
  const confirmationStatus = requireConfirmation ? "pending" : "not_required";
  const now = new Date();
  const installmentRows = buildInstallmentRows(amountMinor, installmentCount, startDue);

  const debt = await db.$transaction(async (tx) => {
    const created = await tx.debtEntry.create({
      data: {
        shopId: input.shopId,
        customerId: customer.id,
        direction,
        amountMinor,
        currency,
        dueDate: startDue,
        itemsNote: input.itemsNote ? String(input.itemsNote).trim() : null,
        source: input.source === "telegram" ? "telegram" : "manual",
        confirmationStatus,
        confirmationRequestedAt: requireConfirmation ? now : null,
        staleWarningSentAt: null,
        inviteToken,
        createdById: input.userId,
        ...(installmentRows.length > 0 ? { installments: { create: installmentRows } } : {}),
      },
      include: { customer: true, installments: { orderBy: { sequenceNo: "asc" } } },
    });

    await tx.auditLog.create({
      data: {
        shopId: input.shopId,
        actorId: input.userId,
        action: "DEBT_CREATED",
        entityType: "DebtEntry",
        entityId: created.id,
        metadataJson: JSON.stringify({
          customerName,
          amountMinor,
          currency,
          confirmationStatus,
        }),
      },
    });

    return created;
  });

  let promptInfo: { sentTelegram: boolean; inviteUrl: string | null } = {
    sentTelegram: false,
    inviteUrl: null,
  };
  if (requireConfirmation) {
    promptInfo = await sendCustomerConfirmationPrompt(
      {
        debtId: debt.id,
        shopId: input.shopId,
        shopName: shop.name,
        customerName: customer.name,
        normalizedPhone,
        amountMinor,
        currency,
        dueDate: startDue,
        itemsNote: debt.itemsNote,
        inviteToken,
      },
      deps
    );
  }

  return {
    ok: true as const,
    debt,
    sentTelegram: promptInfo.sentTelegram,
    inviteUrl: promptInfo.inviteUrl,
  };
}

export async function processStaleConfirmations(
  params: { shopId?: string } = {},
  deps: ServiceDeps = {}
): Promise<number> {
  const db = await resolveDb(deps.db);
  const cutoff = new Date(Date.now() - STALE_CONFIRM_MINUTES * 60 * 1000);

  const staleDebts = await db.debtEntry.findMany({
    where: {
      ...(params.shopId ? { shopId: params.shopId } : {}),
      status: "active",
      confirmationStatus: "pending",
      staleWarningSentAt: null,
      confirmationRequestedAt: { lte: cutoff },
    },
    include: { customer: true, shop: true },
  });

  let sentCount = 0;
  const now = new Date();

  for (const debt of staleDebts) {
    const claimed = await db.debtEntry.updateMany({
      where: {
        id: debt.id,
        status: "active",
        confirmationStatus: "pending",
        staleWarningSentAt: null,
      },
      data: { staleWarningSentAt: now },
    });
    if (claimed.count !== 1) continue;

    const moneyText = formatMoney(debt.amountMinor, debt.currency);
    await notifyUser(
      {
        userId: debt.createdById,
        shopId: debt.shopId,
        debtId: debt.id,
        type: "stale_warning",
        title: `Qarz hali tasdiqlanmadi: ${debt.customer.name}`,
        body: `${moneyText} qarz 5+ daqiqadan beri tasdiqlanmadi. Qarz ro'yxatiga qo'shing yoki mijozga yana eslatma yuboring.`,
        telegramText:
          `<b>⚠️ Qarz hali tasdiqlanmadi</b>\n\n` +
          `Do'kon: <b>${escapeHtml(debt.shop.name)}</b>\n` +
          `Mijoz: <b>${escapeHtml(debt.customer.name)}</b>\n` +
          `Summa: <b>${moneyText}</b>\n\n` +
          `5 daqiqadan oshdi, mijoz hali tasdiqlamadi. Nima qilishni istaysiz?`,
        telegramExtra: buildStaleChoiceKeyboard(debt.id),
      },
      deps
    );
    sentCount++;
  }

  return sentCount;
}

export async function listShopDebts(
  params: {
    shopId: string;
    direction?: string;
    filter?: string;
    q?: string;
  },
  deps: ServiceDeps = {}
) {
  const db = await resolveDb(deps.db);
  await processStaleConfirmations({ shopId: params.shopId }, deps);

  const direction = params.direction === "payable" ? "payable" : "receivable";
  const filter = params.filter || "all";
  const q = (params.q || "").trim().toLowerCase();

  const rawEntries = await db.debtEntry.findMany({
    where: { shopId: params.shopId, direction },
    include: {
      customer: true,
      createdBy: { select: { id: true, fullName: true } },
      cancelledBy: { select: { id: true, fullName: true } },
      payments: { orderBy: { createdAt: "desc" } },
      installments: { orderBy: { sequenceNo: "asc" } },
    },
    orderBy: { createdAt: "desc" },
  });

  const nowMs = Date.now();
  const botUsername = rawEntries.some((e) => Boolean(e.inviteToken))
    ? await resolveTelegramBotUsername()
    : null;
  const enriched = rawEntries.map((entry) => {
    const dueInfo = getDueStatus(entry.dueDate, entry.status);
    const remainingMinor = Math.max(0, entry.amountMinor - entry.paidMinor);
    const requestedMs = entry.confirmationRequestedAt
      ? new Date(entry.confirmationRequestedAt).getTime()
      : nowMs;
    const minutesWaiting = Math.max(0, Math.floor((nowMs - requestedMs) / 60000));
    const isStale5Min =
      entry.confirmationStatus === "pending" && minutesWaiting >= STALE_CONFIRM_MINUTES;

    return {
      ...entry,
      remainingMinor,
      dueInfo,
      minutesWaiting,
      isStale5Min,
      inviteUrl:
        entry.inviteToken && botUsername
          ? buildTelegramDeepLink(entry.inviteToken, botUsername)
          : null,
    };
  });

  const summary = { totalUzs: 0, totalUsd: 0, overdueCount: 0, upcomingCount: 0 };
  const pendingSummary = { count: 0, disputedCount: 0, totalUzs: 0, totalUsd: 0 };

  const mainPool: typeof enriched = [];
  const pendingEntries: typeof enriched = [];

  for (const e of enriched) {
    const inPendingSection =
      e.status === "active" &&
      (e.confirmationStatus === "pending" || e.confirmationStatus === "disputed");

    if (inPendingSection) {
      pendingEntries.push(e);
      pendingSummary.count++;
      if (e.confirmationStatus === "disputed") pendingSummary.disputedCount++;
      if (e.currency === "USD") pendingSummary.totalUsd += e.remainingMinor;
      else pendingSummary.totalUzs += e.remainingMinor;
      continue;
    }

    mainPool.push(e);
    if (e.status === "active" && isConfirmedForBalance(e.confirmationStatus)) {
      if (e.currency === "USD") summary.totalUsd += e.remainingMinor;
      else summary.totalUzs += e.remainingMinor;
      if (e.dueInfo.kind === "overdue") summary.overdueCount++;
      if (e.dueInfo.kind === "upcoming") summary.upcomingCount++;
    }
  }

  const rank = { overdue: 0, upcoming: 1, active: 2, paid: 3, cancelled: 4 };
  mainPool.sort((a, b) => {
    const ra = rank[a.dueInfo.kind];
    const rb = rank[b.dueInfo.kind];
    if (ra !== rb) return ra - rb;
    if (a.dueInfo.kind === "overdue") return b.dueInfo.daysDiff - a.dueInfo.daysDiff;
    if (a.dueInfo.kind === "upcoming") return a.dueInfo.daysDiff - b.dueInfo.daysDiff;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const matchesQuery = (e: (typeof enriched)[number]) => {
    if (!q) return true;
    const hay = `${e.customer.name} ${e.customer.phone || ""} ${e.itemsNote || ""}`.toLowerCase();
    return hay.includes(q);
  };

  const filtered = mainPool.filter((e) => {
    if (!matchesQuery(e)) return false;
    if (filter === "debtors") return e.status === "active" && e.remainingMinor > 0;
    if (filter === "overdue") return e.status === "active" && e.dueInfo.kind === "overdue";
    if (filter === "upcoming") return e.status === "active" && e.dueInfo.kind === "upcoming";
    return true;
  });

  return {
    entries: filtered,
    pendingEntries: pendingEntries.filter(matchesQuery),
    summary,
    pendingSummary,
  };
}

export async function editAndResendDebt(
  params: {
    shopId: string;
    userId: string;
    debtId: string;
    customerName?: string;
    phone?: string | null;
    amountMinor?: number;
    currency?: string;
    dueDate?: string | Date | null;
    itemsNote?: string | null;
    installmentCount?: number;
  },
  deps: ServiceDeps = {}
) {
  const db = await resolveDb(deps.db);
  const debt = await db.debtEntry.findFirst({
    where: { id: params.debtId, shopId: params.shopId },
    include: { customer: true, shop: true },
  });

  if (!debt || debt.status !== "active") {
    return { ok: false as const, status: 404, error: "Qarz topilmadi" };
  }
  if (debt.confirmationStatus !== "pending" && debt.confirmationStatus !== "disputed") {
    return {
      ok: false as const,
      status: 400,
      error: "Faqat tasdiqlanishi kutilayotgan yoki rad etilgan qarzni tahrirlash mumkin",
    };
  }

  const nextAmount =
    params.amountMinor !== undefined
      ? Math.round(Number(params.amountMinor) || 0)
      : debt.amountMinor;
  if (nextAmount <= 0) {
    return { ok: false as const, status: 400, error: "Summa 0 dan katta bo'lishi kerak" };
  }

  const nextCurrency =
    params.currency !== undefined
      ? params.currency === "USD"
        ? "USD"
        : "UZS"
      : debt.currency;

  const nextInstallments =
    params.installmentCount !== undefined ? Math.round(Number(params.installmentCount)) : undefined;
  if (
    nextInstallments !== undefined &&
    !ALLOWED_INSTALLMENTS.includes(nextInstallments as (typeof ALLOWED_INSTALLMENTS)[number])
  ) {
    return { ok: false as const, status: 400, error: "Bo'lib to'lash 1, 3, 6 yoki 12 oy bo'lishi kerak" };
  }

  const nextDue =
    params.dueDate !== undefined && params.dueDate !== null
      ? new Date(params.dueDate)
      : debt.dueDate ?? new Date(Date.now() + 30 * 86400000);
  if (Number.isNaN(nextDue.getTime())) {
    return { ok: false as const, status: 400, error: "Qaytarish muddati noto'g'ri formatda" };
  }

  let nextPhone = debt.customer.normalizedPhone;
  if (params.phone !== undefined) {
    const cleaned = normalizePhoneUz(params.phone);
    if (params.phone && String(params.phone).trim() && !cleaned) {
      return { ok: false as const, status: 400, error: "Telefon raqami noto'g'ri" };
    }
    nextPhone = cleaned;
  }

  const inviteToken = debt.inviteToken || `inv_${crypto.randomBytes(10).toString("hex")}`;
  const now = new Date();
  const nextCustomerName = params.customerName?.trim() || debt.customer.name;

  const updated = await db.$transaction(async (tx) => {
    let targetCustomerId = debt.customerId;

    if (params.phone !== undefined && nextPhone !== debt.customer.normalizedPhone) {
      const linkedUser = nextPhone
        ? await tx.user.findUnique({ where: { phone: nextPhone } })
        : null;

      if (nextPhone) {
        const existingForPhone = await tx.customer.findFirst({
          where: { shopId: params.shopId, normalizedPhone: nextPhone },
        });
        if (existingForPhone) {
          targetCustomerId = existingForPhone.id;
          if (linkedUser && !existingForPhone.userId) {
            await tx.customer.update({
              where: { id: existingForPhone.id },
              data: { userId: linkedUser.id },
            });
          }
        } else {
          const newCust = await tx.customer.create({
            data: {
              shopId: params.shopId,
              name: nextCustomerName,
              phone: nextPhone,
              normalizedPhone: nextPhone,
              userId: linkedUser?.id ?? null,
            },
          });
          targetCustomerId = newCust.id;
        }
      } else {
        const newCust = await tx.customer.create({
          data: {
            shopId: params.shopId,
            name: nextCustomerName,
            phone: null,
            normalizedPhone: null,
            userId: null,
          },
        });
        targetCustomerId = newCust.id;
      }
    } else if (params.customerName?.trim() && params.customerName.trim() !== debt.customer.name) {
      await tx.customer.update({
        where: { id: debt.customerId },
        data: { name: params.customerName.trim() },
      });
    }

    const shouldRebuildInstallments =
      nextInstallments !== undefined ||
      params.amountMinor !== undefined ||
      params.dueDate !== undefined;

    if (shouldRebuildInstallments) {
      const existingInsts = await tx.installment.findMany({ where: { debtId: debt.id } });
      const resolvedCount =
        nextInstallments ??
        (ALLOWED_INSTALLMENTS.includes(
          existingInsts.length as (typeof ALLOWED_INSTALLMENTS)[number]
        )
          ? existingInsts.length
          : 1);
      await tx.installment.deleteMany({ where: { debtId: debt.id } });
      const rows = buildInstallmentRows(nextAmount, resolvedCount, nextDue);
      if (rows.length > 0) {
        await tx.installment.createMany({
          data: rows.map((r) => ({ ...r, debtId: debt.id })),
        });
      }
    }

    const resDebt = await tx.debtEntry.update({
      where: { id: debt.id },
      data: {
        customerId: targetCustomerId,
        amountMinor: nextAmount,
        currency: nextCurrency,
        dueDate: nextDue,
        ...(params.itemsNote !== undefined
          ? { itemsNote: params.itemsNote ? String(params.itemsNote).trim() : null }
          : {}),
        confirmationStatus: "pending",
        disputeReason: null,
        confirmationRequestedAt: now,
        staleWarningSentAt: null,
        inviteToken,
      },
      include: { customer: true, installments: { orderBy: { sequenceNo: "asc" } } },
    });

    await tx.auditLog.create({
      data: {
        shopId: params.shopId,
        actorId: params.userId,
        action: "DEBT_EDITED_AND_RESENT",
        entityType: "DebtEntry",
        entityId: debt.id,
        metadataJson: JSON.stringify({ amountMinor: nextAmount, currency: nextCurrency }),
      },
    });

    return resDebt;
  });

  const promptInfo = await sendCustomerConfirmationPrompt(
    {
      debtId: updated.id,
      shopId: params.shopId,
      shopName: debt.shop.name,
      customerName: updated.customer.name,
      normalizedPhone: nextPhone,
      amountMinor: updated.amountMinor,
      currency: updated.currency,
      dueDate: updated.dueDate,
      itemsNote: updated.itemsNote,
      inviteToken,
    },
    deps
  );

  return {
    ok: true as const,
    debt: updated,
    sentTelegram: promptInfo.sentTelegram,
    inviteUrl: promptInfo.inviteUrl,
  };
}

export async function hardDeleteDebt(
  params: {
    shopId: string;
    userId: string;
    role: Role | "customer";
    debtId: string;
  },
  deps: ServiceDeps = {}
) {
  const db = await resolveDb(deps.db);
  const debt = await db.debtEntry.findFirst({
    where: { id: params.debtId, shopId: params.shopId },
  });
  if (!debt) {
    return { ok: false as const, status: 404, error: "Qarz topilmadi" };
  }

  const isPrivileged = canCancelDebt(params.role);
  const isSellerOwnDeletable =
    params.role === "seller" &&
    debt.createdById === params.userId &&
    debt.confirmationStatus !== "confirmed" &&
    (debt.confirmationStatus === "pending" ||
      debt.confirmationStatus === "disputed" ||
      debt.paidMinor === 0);

  if (!isPrivileged && !isSellerOwnDeletable) {
    return {
      ok: false as const,
      status: 403,
      error: "Bu qarzni o'chirish uchun ruxsatingiz yo'q",
    };
  }

  await db.$transaction(async (tx) => {
    await tx.notification.deleteMany({ where: { debtId: debt.id } });
    await tx.payment.deleteMany({ where: { debtId: debt.id } });
    await tx.installment.deleteMany({ where: { debtId: debt.id } });
    await tx.debtEntry.delete({ where: { id: debt.id } });
    await tx.auditLog.create({
      data: {
        shopId: params.shopId,
        actorId: params.userId,
        action: "DEBT_HARD_DELETED",
        entityType: "DebtEntry",
        entityId: debt.id,
        metadataJson: JSON.stringify({ amountMinor: debt.amountMinor, currency: debt.currency }),
      },
    });
  });

  return { ok: true as const };
}

function isCustomerOwner(
  customer: { normalizedPhone: string | null; userId: string | null },
  userId: string,
  userPhone: string
): boolean {
  if (customer.userId && customer.userId === userId) return true;
  if (customer.normalizedPhone && customer.normalizedPhone === userPhone) return true;
  return false;
}

export async function confirmCustomerDebt(
  params: { debtId: string; userId: string; userPhone: string },
  deps: ServiceDeps = {}
) {
  const db = await resolveDb(deps.db);
  const debt = await db.debtEntry.findFirst({
    where: { id: params.debtId },
    include: { customer: true, shop: true },
  });

  if (!debt || debt.status !== "active") {
    return { ok: false as const, status: 404, error: "Qarz topilmadi" };
  }
  if (!isCustomerOwner(debt.customer, params.userId, params.userPhone)) {
    return { ok: false as const, status: 403, error: "Bu qarz sizga tegishli emas" };
  }
  if (debt.confirmationStatus === "confirmed") {
    return { ok: true as const, debt, alreadyConfirmed: true };
  }

  const updated = await db.$transaction(async (tx) => {
    if (!debt.customer.userId) {
      await tx.customer.update({
        where: { id: debt.customerId },
        data: { userId: params.userId },
      });
    }
    const resDebt = await tx.debtEntry.update({
      where: { id: debt.id },
      data: {
        confirmationStatus: "confirmed",
        confirmedAt: new Date(),
        disputeReason: null,
        staleWarningSentAt: null,
      },
      include: { customer: true, shop: true },
    });
    await tx.auditLog.create({
      data: {
        shopId: debt.shopId,
        actorId: params.userId,
        action: "DEBT_CONFIRMED_BY_CUSTOMER",
        entityType: "DebtEntry",
        entityId: debt.id,
      },
    });
    return resDebt;
  });

  const moneyText = formatMoney(debt.amountMinor, debt.currency);
  await notifyUser(
    {
      userId: debt.createdById,
      shopId: debt.shopId,
      debtId: debt.id,
      type: "debt_confirmed",
      title: `${debt.customer.name} qarzni tasdiqladi`,
      body: `${moneyText} qarz asosiy ro'yxatga qo'shildi.`,
      telegramText:
        `<b>✅ Mijoz qarzni tasdiqladi</b>\n` +
        `Mijoz: <b>${escapeHtml(debt.customer.name)}</b>\n` +
        `Summa: <b>${moneyText}</b>\n` +
        `Endi asosiy qarzlar ro'yxatiga qo'shildi.`,
    },
    deps
  );

  return { ok: true as const, debt: updated, alreadyConfirmed: false };
}

export async function disputeCustomerDebt(
  params: { debtId: string; userId: string; userPhone: string; reason?: string },
  deps: ServiceDeps = {}
) {
  const db = await resolveDb(deps.db);
  const debt = await db.debtEntry.findFirst({
    where: { id: params.debtId },
    include: { customer: true, shop: true },
  });

  if (!debt || debt.status !== "active") {
    return { ok: false as const, status: 404, error: "Qarz topilmadi" };
  }
  if (!isCustomerOwner(debt.customer, params.userId, params.userPhone)) {
    return { ok: false as const, status: 403, error: "Bu qarz sizga tegishli emas" };
  }

  const reason =
    String(params.reason || "").trim() || "Mijoz summa yoki shartni rad etdi";

  const updated = await db.$transaction(async (tx) => {
    const resDebt = await tx.debtEntry.update({
      where: { id: debt.id },
      data: {
        confirmationStatus: "disputed",
        disputeReason: reason,
      },
      include: { customer: true, shop: true },
    });
    await tx.auditLog.create({
      data: {
        shopId: debt.shopId,
        actorId: params.userId,
        action: "DEBT_DISPUTED_BY_CUSTOMER",
        entityType: "DebtEntry",
        entityId: debt.id,
        metadataJson: JSON.stringify({ reason }),
      },
    });
    return resDebt;
  });

  const moneyText = formatMoney(debt.amountMinor, debt.currency);
  await notifyUser(
    {
      userId: debt.createdById,
      shopId: debt.shopId,
      debtId: debt.id,
      type: "debt_disputed",
      title: `${debt.customer.name} qarzni rad etdi`,
      body: `${moneyText} • Sabab: ${reason}. Ilovada tahrirlab qayta yuboring.`,
      telegramText:
        `<b>❌ Mijoz qarzni rad etdi</b>\n` +
        `Mijoz: <b>${escapeHtml(debt.customer.name)}</b>\n` +
        `Summa: <b>${moneyText}</b>\n` +
        `Sabab: <i>${escapeHtml(reason)}</i>\n\n` +
        `Ilovadan tahrirlab qaytadan tasdiqlashga yuborishingiz mumkin.`,
    },
    deps
  );

  return { ok: true as const, debt: updated };
}

export async function activateDebtWithoutConfirm(
  params: { shopId: string; userId: string; debtId: string },
  deps: ServiceDeps = {}
) {
  const db = await resolveDb(deps.db);
  const debt = await db.debtEntry.findFirst({
    where: { id: params.debtId, shopId: params.shopId },
    include: { customer: true },
  });
  if (!debt || debt.status !== "active") {
    return { ok: false as const, status: 404, error: "Qarz topilmadi" };
  }

  const updated = await db.$transaction(async (tx) => {
    const resDebt = await tx.debtEntry.update({
      where: { id: debt.id },
      data: {
        confirmationStatus: "not_required",
        staleWarningSentAt: new Date(),
        disputeReason: null,
      },
      include: { customer: true },
    });
    await tx.auditLog.create({
      data: {
        shopId: params.shopId,
        actorId: params.userId,
        action: "DEBT_ACTIVATED_WITHOUT_CONFIRM",
        entityType: "DebtEntry",
        entityId: debt.id,
      },
    });
    return resDebt;
  });

  return { ok: true as const, debt: updated };
}

export async function resendDebtConfirmation(
  params: { shopId: string; userId: string; debtId: string },
  deps: ServiceDeps = {}
) {
  const db = await resolveDb(deps.db);
  const debt = await db.debtEntry.findFirst({
    where: { id: params.debtId, shopId: params.shopId },
    include: { customer: true, shop: true },
  });
  if (!debt || debt.status !== "active") {
    return { ok: false as const, status: 404, error: "Qarz topilmadi" };
  }

  const inviteToken = debt.inviteToken || `inv_${crypto.randomBytes(10).toString("hex")}`;
  const now = new Date();

  const updated = await db.debtEntry.update({
    where: { id: debt.id },
    data: {
      confirmationStatus: "pending",
      confirmationRequestedAt: now,
      staleWarningSentAt: null,
      inviteToken,
    },
    include: { customer: true, shop: true },
  });

  const promptInfo = await sendCustomerConfirmationPrompt(
    {
      debtId: updated.id,
      shopId: params.shopId,
      shopName: updated.shop.name,
      customerName: updated.customer.name,
      normalizedPhone: updated.customer.normalizedPhone,
      amountMinor: updated.amountMinor,
      currency: updated.currency,
      dueDate: updated.dueDate,
      itemsNote: updated.itemsNote,
      inviteToken,
    },
    deps
  );

  return {
    ok: true as const,
    debt: updated,
    sentTelegram: promptInfo.sentTelegram,
    inviteUrl: promptInfo.inviteUrl,
  };
}

export async function recordDebtPayment(
  params: {
    shopId: string;
    userId: string;
    debtId: string;
    amountMinor: number;
    note?: string | null;
  },
  deps: ServiceDeps = {}
) {
  const db = await resolveDb(deps.db);
  const shop = await db.shop.findUnique({ where: { id: params.shopId } });
  if (shop?.subscriptionStatus === "expired") {
    return {
      ok: false as const,
      status: 403,
      error: "Obuna muddati tugagan — faqat ko'rish rejimi",
    };
  }

  const debt = await db.debtEntry.findFirst({
    where: { id: params.debtId, shopId: params.shopId },
    include: { customer: true, shop: true },
  });

  if (!debt || debt.status === "cancelled") {
    return { ok: false as const, status: 404, error: "Qarz topilmadi" };
  }

  if (!isConfirmedForBalance(debt.confirmationStatus)) {
    return {
      ok: false as const,
      status: 400,
      error: "Avval mijoz qarzni tasdiqlashi kerak — tasdiqlanmagan qarzga to'lov vaqtincha bloklangan",
    };
  }

  const payAmount = Math.round(Number(params.amountMinor) || 0);
  if (payAmount <= 0) {
    return {
      ok: false as const,
      status: 400,
      error: "To'lov summasi 0 dan katta bo'lishi kerak",
    };
  }

  const txResult = await db.$transaction(async (tx) => {
    const freshDebt = await tx.debtEntry.findFirst({
      where: { id: params.debtId, shopId: params.shopId },
    });
    if (!freshDebt || freshDebt.status === "cancelled") {
      return { ok: false as const, status: 404, error: "Qarz topilmadi" };
    }
    if (!isConfirmedForBalance(freshDebt.confirmationStatus)) {
      return {
        ok: false as const,
        status: 400,
        error: "Avval mijoz qarzni tasdiqlashi kerak — tasdiqlanmagan qarzga to'lov vaqtincha bloklangan",
      };
    }

    const remaining = Math.max(0, freshDebt.amountMinor - freshDebt.paidMinor);
    if (payAmount > remaining) {
      return {
        ok: false as const,
        status: 400,
        error: `To'lov summasi ${formatMoney(remaining, freshDebt.currency)} dan oshmasligi kerak`,
      };
    }

    const newPaid = freshDebt.paidMinor + payAmount;
    const newStatus = newPaid >= freshDebt.amountMinor ? "paid" : "active";

    const claimed = await tx.debtEntry.updateMany({
      where: { id: freshDebt.id, paidMinor: freshDebt.paidMinor },
      data: { paidMinor: newPaid, status: newStatus },
    });
    if (claimed.count !== 1) {
      return {
        ok: false as const,
        status: 409,
        error: "To'lov bilan bir vaqtda o'zgarish bo'ldi. Qaytadan urinib ko'ring.",
      };
    }

    const p = await tx.payment.create({
      data: {
        shopId: params.shopId,
        debtId: freshDebt.id,
        amountMinor: payAmount,
        currency: freshDebt.currency,
        note: params.note ? String(params.note).trim() : null,
        recordedById: params.userId,
      },
    });
    const uDebt = await tx.debtEntry.findFirst({ where: { id: freshDebt.id } });

    const insts = await tx.installment.findMany({
      where: { debtId: freshDebt.id },
      orderBy: { sequenceNo: "asc" },
    });
    let toAllocate = payAmount;
    for (const inst of insts) {
      if (toAllocate <= 0) break;
      const rem = Math.max(0, inst.amountMinor - inst.paidMinor);
      if (rem <= 0) continue;
      const applied = Math.min(rem, toAllocate);
      const nextInstPaid = inst.paidMinor + applied;
      await tx.installment.update({
        where: { id: inst.id },
        data: {
          paidMinor: nextInstPaid,
          status: nextInstPaid >= inst.amountMinor ? "paid" : "pending",
        },
      });
      toAllocate -= applied;
    }

    const customerDebts = await tx.debtEntry.findMany({
      where: { customerId: freshDebt.customerId, shopId: params.shopId },
    });
    const rating = computeCustomerRating(customerDebts);
    await tx.customer.update({
      where: { id: freshDebt.customerId },
      data: { ratingScore: rating.score, ratingSummary: rating.summaryUz },
    });

    await tx.auditLog.create({
      data: {
        shopId: params.shopId,
        actorId: params.userId,
        action: "PAYMENT_RECORDED",
        entityType: "DebtEntry",
        entityId: freshDebt.id,
        metadataJson: JSON.stringify({ payAmount, currency: freshDebt.currency, newStatus }),
      },
    });

    return {
      ok: true as const,
      payment: p,
      updatedDebt: uDebt,
      nextRemaining: Math.max(0, freshDebt.amountMinor - newPaid),
    };
  });

  if (!txResult.ok) {
    return { ok: false as const, status: txResult.status, error: txResult.error };
  }

  const { payment, updatedDebt, nextRemaining } = txResult;

  if (debt.customer.normalizedPhone) {
    const custUser = await db.user.findUnique({
      where: { phone: debt.customer.normalizedPhone },
    });
    if (custUser) {
      const paidStr = formatMoney(payAmount, debt.currency);
      const remStr = formatMoney(nextRemaining, debt.currency);
      await notifyUser(
        {
          userId: custUser.id,
          shopId: params.shopId,
          debtId: debt.id,
          type: "payment_received",
          title: `${debt.shop.name}: to'lov qabul qilindi`,
          body: `${paidStr} to'lov yozildi. Qolgan qarz: ${remStr}.`,
          telegramText:
            `<b>🧾 To'lov kvitansiyasi (${escapeHtml(debt.shop.name)})</b>\n` +
            `To'landi: <b>${paidStr}</b>\n` +
            `Qolgan qoldiq: <b>${remStr}</b>`,
        },
        deps
      );
    }
  }

  return { ok: true as const, payment, debt: updatedDebt };
}

export async function getShopForecastReport(shopId: string, deps: ServiceDeps = {}) {
  const db = await resolveDb(deps.db);
  const debts = await db.debtEntry.findMany({
    where: { shopId, direction: "receivable", status: "active" },
    include: { customer: true },
  });

  let confirmedTotalUzs = 0;
  let confirmedTotalUsd = 0;
  let pendingCount = 0;
  let pendingUzs = 0;
  let pendingUsd = 0;
  let overdueUzs = 0;
  let todayUzs = 0;
  let next7DaysUzs = 0;
  let next30DaysUzs = 0;

  const debtorMap = new Map<string, { name: string; uzs: number; usd: number }>();

  for (const d of debts) {
    const rem = Math.max(0, d.amountMinor - d.paidMinor);
    if (!isConfirmedForBalance(d.confirmationStatus)) {
      pendingCount++;
      if (d.currency === "USD") pendingUsd += rem;
      else pendingUzs += rem;
      continue;
    }

    if (d.currency === "USD") confirmedTotalUsd += rem;
    else confirmedTotalUzs += rem;

    const existing = debtorMap.get(d.customerId) ?? {
      name: d.customer.name,
      uzs: 0,
      usd: 0,
    };
    if (d.currency === "USD") existing.usd += rem;
    else existing.uzs += rem;
    debtorMap.set(d.customerId, existing);

    if (d.currency === "UZS") {
      const due = getDueStatus(d.dueDate, d.status);
      if (due.kind === "overdue") overdueUzs += rem;
      else if (due.daysDiff === 0) todayUzs += rem;
      else if (due.daysDiff <= 7) next7DaysUzs += rem;
      else if (due.daysDiff <= 30) next30DaysUzs += rem;
    }
  }

  const topDebtors = Array.from(debtorMap.values())
    .sort((a, b) => b.uzs - a.uzs || b.usd - a.usd)
    .slice(0, 5);

  return {
    confirmedTotalUzs,
    confirmedTotalUsd,
    pendingCount,
    pendingUzs,
    pendingUsd,
    overdueUzs,
    todayUzs,
    next7DaysUzs,
    next30DaysUzs,
    topDebtors,
  };
}

export async function listCustomerMyDebts(
  user: { id: string; phone: string },
  deps: ServiceDeps = {}
) {
  const db = await resolveDb(deps.db);
  const entries = await db.debtEntry.findMany({
    where: {
      direction: "receivable",
      status: { not: "cancelled" },
      customer: {
        OR: [{ normalizedPhone: user.phone }, { userId: user.id }],
      },
    },
    include: {
      shop: { select: { id: true, name: true } },
      customer: { select: { id: true, name: true, phone: true } },
      payments: { orderBy: { createdAt: "desc" } },
      installments: { orderBy: { sequenceNo: "asc" } },
    },
    orderBy: { createdAt: "desc" },
  });

  const pending: Array<Record<string, unknown>> = [];
  const disputed: Array<Record<string, unknown>> = [];
  const active: Array<Record<string, unknown>> = [];
  const paid: Array<Record<string, unknown>> = [];

  let totalUzs = 0;
  let totalUsd = 0;

  for (const e of entries) {
    const remainingMinor = Math.max(0, e.amountMinor - e.paidMinor);
    const enriched = {
      ...e,
      remainingMinor,
      dueInfo: getDueStatus(e.dueDate, e.status),
    };

    if (e.status === "paid") {
      paid.push(enriched);
    } else if (e.confirmationStatus === "pending") {
      pending.push(enriched);
    } else if (e.confirmationStatus === "disputed") {
      disputed.push(enriched);
    } else {
      active.push(enriched);
      if (e.currency === "USD") totalUsd += remainingMinor;
      else totalUzs += remainingMinor;
    }
  }

  return { pending, disputed, active, paid, summary: { totalUzs, totalUsd } };
}

export async function buildCustomerDebtReminderDraft(
  params: {
    shopId: string;
    customerId: string;
    tone?: "soft" | "normal" | "strict";
    language?: "uz" | "ru";
    customMessage?: string;
  },
  deps: ServiceDeps = {}
) {
  const db = await resolveDb(deps.db);
  const customer = await db.customer.findFirst({
    where: { id: params.customerId, shopId: params.shopId },
    include: {
      shop: true,
      debts: {
        where: {
          status: "active",
          direction: "receivable",
          confirmationStatus: { in: ["confirmed", "not_required"] },
        },
      },
    },
  });

  if (!customer) {
    return { ok: false as const, status: 404, error: "Mijoz topilmadi" };
  }

  const uzs = customer.debts
    .filter((d) => d.currency === "UZS")
    .reduce((s, d) => s + Math.max(0, d.amountMinor - d.paidMinor), 0);
  const usd = customer.debts
    .filter((d) => d.currency === "USD")
    .reduce((s, d) => s + Math.max(0, d.amountMinor - d.paidMinor), 0);

  const amountParts: string[] = [];
  if (uzs > 0) amountParts.push(formatMoney(uzs, "UZS"));
  if (usd > 0) amountParts.push(formatMoney(usd, "USD"));
  const amountText = amountParts.join(" va ") || "0 so'm";

  const tone = params.tone || "normal";
  const lang = params.language === "ru" ? "ru" : "uz";
  let message = params.customMessage?.trim() || "";

  if (!message) {
    if (lang === "ru") {
      message =
        tone === "soft"
          ? `Здравствуйте, ${customer.name}! Напоминаем из «${customer.shop.name}»: остаток долга ${amountText}.`
          : tone === "strict"
          ? `${customer.name}, срок оплаты в «${customer.shop.name}» (${amountText}) истёк. Просим закрыть сегодня.`
          : `Здравствуйте, ${customer.name}. Напоминание о платеже в «${customer.shop.name}» на сумму ${amountText}.`;
    } else {
      message =
        tone === "soft"
          ? `Assalomu alaykum, ${customer.name}! «${customer.shop.name}» do'konidan eslatma: ${amountText} qarzingiz bor edi.`
          : tone === "strict"
          ? `Hurmatli ${customer.name}, «${customer.shop.name}» do'konidagi ${amountText} qarzingiz muddati o'tib ketdi. Iltimos, bugun to'lang.`
          : `Hurmatli ${customer.name}, «${customer.shop.name}» do'konidan eslatma: ${amountText} to'lov vaqtini unutmang.`;
    }
  }

  const cleanPhone = (customer.phone || "").replace(/[^\d+]/g, "");
  const smsUri = cleanPhone
    ? `sms:${cleanPhone}?body=${encodeURIComponent(message)}`
    : `sms:?body=${encodeURIComponent(message)}`;

  return { ok: true as const, customer, message, smsUri };
}

export async function sendCustomerDebtReminder(
  params: {
    shopId: string;
    customerId: string;
    tone?: "soft" | "normal" | "strict";
    language?: "uz" | "ru";
    customMessage?: string;
  },
  deps: ServiceDeps = {}
) {
  const db = await resolveDb(deps.db);
  const draft = await buildCustomerDebtReminderDraft(params, deps);
  if (!draft.ok) return draft;

  const { customer, message, smsUri } = draft;
  let sentTelegram = false;
  let sentInApp = false;
  if (customer.normalizedPhone) {
    const custUser = await db.user.findUnique({
      where: { phone: customer.normalizedPhone },
    });
    if (custUser) {
      const notif = await notifyUser(
        {
          userId: custUser.id,
          shopId: params.shopId,
          type: "reminder",
          title: `${customer.shop.name}: to'lov eslatmasi`,
          body: message,
          telegramText: `<b>🔔 To'lov eslatmasi (${escapeHtml(customer.shop.name)})</b>\n${escapeHtml(message)}`,
        },
        deps
      );
      sentTelegram = notif.sentTelegram;
      sentInApp = true;
    }
  }

  return { ok: true as const, message, smsUri, sentTelegram, sentInApp };
}

export async function runDailyDueReminders(deps: ServiceDeps = {}) {
  const db = await resolveDb(deps.db);
  const activeDebts = await db.debtEntry.findMany({
    where: {
      direction: "receivable",
      status: "active",
      confirmationStatus: { in: ["confirmed", "not_required"] },
    },
    include: {
      shop: true,
      customer: true,
      installments: { orderBy: { sequenceNo: "asc" } },
    },
  });

  let sent = 0;
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);

  for (const debt of activeDebts) {
    if (!debt.customer.normalizedPhone) continue;
    if (
      debt.lastReminderAt &&
      now.getTime() - new Date(debt.lastReminderAt).getTime() < REMINDER_COOLDOWN_MS
    ) {
      continue;
    }

    const nextInst = debt.installments.find((i) => i.status !== "paid");
    const targetDue = nextInst?.dueDate ?? debt.dueDate;
    if (!targetDue) continue;

    const due = getDueStatus(targetDue, debt.status);
    let kindKey = "";
    let body = "";
    const rem = Math.max(0, debt.amountMinor - debt.paidMinor);
    const amountStr = formatMoney(rem, debt.currency);

    if (due.kind === "upcoming" && due.daysDiff === 1) {
      kindKey = `d-1:${todayStr}`;
      body = `Ertaga to'lov kuni, to'lovni kechiktirmang hurmatli mijoz. (${debt.shop.name}: ${amountStr})`;
    } else if (due.kind === "upcoming" && due.daysDiff === 0) {
      kindKey = `d0:${todayStr}`;
      body = `Bugun to'lov kuni (${debt.shop.name}): ${amountStr}.`;
    } else if (due.kind === "overdue" && (due.daysDiff === 3 || due.daysDiff === 7)) {
      kindKey = `d+${due.daysDiff}:${todayStr}`;
      body = `To'lov muddati ${due.daysDiff} kunga kechikdi (${debt.shop.name}): ${amountStr}.`;
    }

    if (!kindKey || debt.lastReminderKey === kindKey) continue;

    const custUser = await db.user.findUnique({
      where: { phone: debt.customer.normalizedPhone },
    });
    if (!custUser) continue;

    const claimed = await db.debtEntry.updateMany({
      where: {
        id: debt.id,
        status: "active",
        OR: [{ lastReminderKey: null }, { lastReminderKey: { not: kindKey } }],
      },
      data: { lastReminderAt: now, lastReminderKey: kindKey },
    });
    if (claimed.count !== 1) continue;

    await notifyUser(
      {
        userId: custUser.id,
        shopId: debt.shopId,
        debtId: debt.id,
        type: "reminder",
        title: `${debt.shop.name}: to'lov eslatmasi`,
        body,
        telegramText: `<b>🔔 To'lov eslatmasi</b>\n${escapeHtml(body)}`,
      },
      deps
    );
    sent++;
  }

  return sent;
}
