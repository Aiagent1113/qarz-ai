import { parseDebtWithAI } from "../ai-parser";
import { canViewReports, type Role } from "../auth-core";
import { formatMoney } from "../format";
import { normalizePhoneUz } from "../phone";
import {
  answerTelegramCallback,
  editTelegramMessageText,
  escapeHtml,
  sendTelegramMessage,
} from "../telegram";
import { createOtpChallenge } from "./otp";
import { resolveDb, type ServiceDeps } from "./notifications";
import {
  activateDebtWithoutConfirm,
  confirmCustomerDebt,
  createShopDebt,
  disputeCustomerDebt,
  getShopForecastReport,
  listCustomerMyDebts,
  processStaleConfirmations,
  resendDebtConfirmation,
  sendCustomerDebtReminder,
} from "./debts";

export interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id?: number;
    chat: { id: number | string };
    from?: { id: number | string; first_name?: string; username?: string };
    text?: string;
    contact?: { phone_number: string; first_name?: string; user_id?: number | string };
  };
  callback_query?: {
    id: string;
    from: { id: number | string; username?: string };
    message?: { chat: { id: number | string }; message_id: number };
    data?: string;
  };
}

export interface BotDeps extends ServiceDeps {
  answerCb?: typeof answerTelegramCallback;
  editMsg?: typeof editTelegramMessageText;
}

function buildMainMenuKeyboard(isStaff: boolean) {
  const rows: Array<Array<{ text: string }>> = [];
  if (isStaff) {
    rows.push([{ text: "➕ Qarz yozish" }, { text: "📊 Hisobot va tahlil" }]);
    rows.push([{ text: "🔔 Eslatma yuborish" }, { text: "💳 Mening qarzlarim" }]);
  } else {
    rows.push([{ text: "💳 Mening qarzlarim" }, { text: "⏳ Tasdiqlash kutilmoqda" }]);
  }
  rows.push([{ text: "🔑 Ilovaga kirish kodi" }]);
  return {
    reply_markup: {
      keyboard: rows,
      resize_keyboard: true,
    },
  };
}

function buildRequestContactKeyboard() {
  return {
    reply_markup: {
      keyboard: [[{ text: "📱 Telefon raqamni ulashish", request_contact: true }]],
      resize_keyboard: true,
      one_time_keyboard: true,
    },
  };
}

async function claimInviteAndListPending(
  params: { userId: string; phone: string; inviteToken?: string | null; chatId: string },
  deps: BotDeps
) {
  const db = await resolveDb(deps.db);
  const sendTg = deps.sendTg ?? sendTelegramMessage;

  if (params.inviteToken) {
    const invitedDebt = await db.debtEntry.findFirst({
      where: { inviteToken: params.inviteToken },
      include: { customer: true },
    });
    if (
      invitedDebt &&
      invitedDebt.status === "active" &&
      invitedDebt.confirmationStatus === "pending" &&
      (!invitedDebt.customer.normalizedPhone ||
        invitedDebt.customer.normalizedPhone === params.phone)
    ) {
      if (!invitedDebt.customer.normalizedPhone) {
        await db.$transaction(async (tx) => {
          const existingForPhone = await tx.customer.findFirst({
            where: { shopId: invitedDebt.shopId, normalizedPhone: params.phone },
          });
          if (existingForPhone) {
            await tx.debtEntry.update({
              where: { id: invitedDebt.id },
              data: { customerId: existingForPhone.id },
            });
          } else {
            await tx.customer.update({
              where: { id: invitedDebt.customerId },
              data: {
                phone: params.phone,
                normalizedPhone: params.phone,
                userId: params.userId,
              },
            });
          }
        });
      } else if (!invitedDebt.customer.userId) {
        await db.customer.update({
          where: { id: invitedDebt.customerId },
          data: { userId: params.userId },
        });
      }
    }
  }

  const myDebts = await listCustomerMyDebts(
    { id: params.userId, phone: params.phone },
    deps
  );

  for (const item of myDebts.pending as Array<{
    id: string;
    amountMinor: number;
    currency: string;
    dueDate: Date | null;
    itemsNote: string | null;
    shop: { name: string };
  }>) {
    const dueStr = item.dueDate ? new Date(item.dueDate).toISOString().slice(0, 10) : "kelishilgan";
    const noteLine = item.itemsNote ? `\nIzoh: ${escapeHtml(item.itemsNote)}` : "";
    await sendTg(
      params.chatId,
      `<b>📝 Tasdiqlanmagan qarz (${escapeHtml(item.shop.name)})</b>\n` +
        `Summa: <b>${formatMoney(item.amountMinor, item.currency)}</b>\n` +
        `Muddat: <b>${dueStr}</b>${noteLine}\n\nTasdiqlaysizmi?`,
      {
        reply_markup: {
          inline_keyboard: [
            [
              { text: "✅ Tasdiqlayman", callback_data: `confirm_debt:${item.id}` },
              { text: "❌ Rad etish", callback_data: `dispute_debt:${item.id}` },
            ],
          ],
        },
      }
    );
  }
}

async function sendOtpToChat(
  params: {
    user: { id: string; phone: string; fullName: string };
    tgUserId: string;
    chatId: string;
    linkToken?: string | null;
    isStaff: boolean;
  },
  deps: BotDeps
) {
  const sendTg = deps.sendTg ?? sendTelegramMessage;
  try {
    const { code } = await createOtpChallenge(
      {
        phone: params.user.phone,
        fullName: params.user.fullName,
        telegramUserId: params.tgUserId,
        telegramChatId: params.chatId,
        linkToken: params.linkToken,
      },
      deps.db
    );

    await sendTg(
      params.chatId,
      `<b>🔑 Ilovaga kirish kodi:</b> <code>${code}</code>\n\n` +
        `Ushbu 5 xonali kod <b>5 daqiqa</b> amal qiladi.\n` +
        `Ilovaga qaytib telefon raqamingiz (${escapeHtml(params.user.phone)}) va kodni kiriting.`,
      buildMainMenuKeyboard(params.isStaff)
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Kod yaratishda xatolik yuz berdi.";
    await sendTg(params.chatId, `⏳ ${escapeHtml(message)}`, buildMainMenuKeyboard(params.isStaff));
  }
}

async function handleStaffMenuAction(
  params: {
    text: string;
    chatId: string;
    user: {
      id: string;
      phone: string;
      fullName: string;
      activeShopId: string | null;
      memberships: Array<{ shopId: string; role: string; status: string; shop: { name: string } }>;
    };
  },
  deps: BotDeps
): Promise<boolean> {
  const db = await resolveDb(deps.db);
  const sendTg = deps.sendTg ?? sendTelegramMessage;

  const activeMemberships = params.user.memberships.filter((m) => m.status === "active");
  const membership =
    (params.user.activeShopId
      ? activeMemberships.find((m) => m.shopId === params.user.activeShopId)
      : undefined) ?? activeMemberships[0];

  if (!membership) return false;
  const shopId = membership.shopId;

  if (params.text === "➕ Qarz yozish") {
    await db.telegramSession.upsert({
      where: { chatId: params.chatId },
      create: {
        chatId: params.chatId,
        step: "awaiting_debt_text",
        payloadJson: JSON.stringify({ shopId }),
      },
      update: {
        step: "awaiting_debt_text",
        payloadJson: JSON.stringify({ shopId }),
      },
    });
    await sendTg(
      params.chatId,
      `<b>✍️ Qarz matnini yozib yuboring</b>\n\n` +
        `Masalan: <i>Sadulla aka 500 000 so'm qarz oldilar 2 oyda beradilar +998901234567</i>`
    );
    return true;
  }

  if (params.text === "📊 Hisobot va tahlil") {
    if (!canViewReports(membership.role as Role)) {
      await sendTg(params.chatId, "Hisobotlar uchun ruxsatingiz yo'q.");
      return true;
    }

    await processStaleConfirmations({ shopId }, deps);
    const report = await getShopForecastReport(shopId, deps);
    const topLines =
      report.topDebtors.length > 0
        ? report.topDebtors
            .map((d, i) => `${i + 1}. ${escapeHtml(d.name)} — ${formatMoney(d.uzs, "UZS")}`)
            .join("\n")
        : "Hozircha qarzdorlar yo'q.";

    await sendTg(
      params.chatId,
      `<b>📊 ${escapeHtml(membership.shop.name)} — Hisobot</b>\n\n` +
        `✅ Tasdiqlangan jami: <b>${formatMoney(report.confirmedTotalUzs, "UZS")}</b> / <b>${formatMoney(report.confirmedTotalUsd, "USD")}</b>\n` +
        `⏳ Tasdiqlanishi kutilayotgan: <b>${report.pendingCount} ta</b> (${formatMoney(report.pendingUzs, "UZS")})\n\n` +
        `<b>Qaytish prognozi (UZS):</b>\n` +
        `🔴 Muddati o'tgan: ${formatMoney(report.overdueUzs, "UZS")}\n` +
        `🟡 Bugun qaytadi: ${formatMoney(report.todayUzs, "UZS")}\n` +
        `🟢 7 kun ichida: ${formatMoney(report.next7DaysUzs, "UZS")}\n` +
        `🔵 30 kun ichida: ${formatMoney(report.next30DaysUzs, "UZS")}\n\n` +
        `<b>Top qarzdorlar:</b>\n${topLines}`
    );
    return true;
  }

  if (params.text === "🔔 Eslatma yuborish") {
    const activeDebts = await db.debtEntry.findMany({
      where: {
        shopId,
        direction: "receivable",
        status: "active",
        confirmationStatus: { in: ["confirmed", "not_required"] },
      },
      include: { customer: true },
      orderBy: { createdAt: "desc" },
      take: 8,
    });

    if (activeDebts.length === 0) {
      await sendTg(params.chatId, "Eslatma yuborish uchun faol qarzlar topilmadi.");
      return true;
    }

    const seen = new Set<string>();
    const buttons: Array<Array<{ text: string; callback_data: string }>> = [];
    for (const d of activeDebts) {
      if (seen.has(d.customerId)) continue;
      seen.add(d.customerId);
      const rem = Math.max(0, d.amountMinor - d.paidMinor);
      buttons.push([
        {
          text: `🔔 ${d.customer.name} (${formatMoney(rem, d.currency)})`,
          callback_data: `send_rem:${d.customerId}`,
        },
      ]);
    }

    await sendTg(params.chatId, "Qaysi mijozga to'lov eslatmasi yuboramiz?", {
      reply_markup: { inline_keyboard: buttons },
    });
    return true;
  }

  return false;
}

async function handleCallbackQuery(
  cb: NonNullable<TelegramUpdate["callback_query"]>,
  deps: BotDeps
) {
  const db = await resolveDb(deps.db);
  const sendTg = deps.sendTg ?? sendTelegramMessage;
  const answerCb = deps.answerCb ?? answerTelegramCallback;
  const editMsg = deps.editMsg ?? editTelegramMessageText;

  const tgUserId = String(cb.from.id);
  const chatId = cb.message ? String(cb.message.chat.id) : tgUserId;
  const messageId = cb.message?.message_id;
  const data = cb.data || "";

  const user = await db.user.findUnique({
    where: { telegramUserId: tgUserId },
    include: {
      memberships: {
        where: { status: "active" },
        include: { shop: true },
      },
    },
  });

  if (!user) {
    await answerCb(cb.id, "Avval /start bosib ro'yxatdan o'ting", true);
    return;
  }

  if (data.startsWith("confirm_debt:")) {
    const debtId = data.slice("confirm_debt:".length);
    const res = await confirmCustomerDebt(
      { debtId, userId: user.id, userPhone: user.phone },
      deps
    );
    if (!res.ok) {
      await answerCb(cb.id, res.error, true);
      return;
    }
    await answerCb(cb.id, "Qarz tasdiqlandi!");
    if (messageId) {
      await editMsg(
        chatId,
        messageId,
        `✅ <b>Qarz tasdiqlandi!</b> (${formatMoney(res.debt.amountMinor, res.debt.currency)})`
      );
    }
    return;
  }

  if (data.startsWith("dispute_debt:")) {
    const debtId = data.slice("dispute_debt:".length);
    await db.telegramSession.upsert({
      where: { chatId },
      create: { chatId, step: "awaiting_dispute_reason", payloadJson: JSON.stringify({ debtId }) },
      update: { step: "awaiting_dispute_reason", payloadJson: JSON.stringify({ debtId }) },
    });
    await answerCb(cb.id);
    await sendTg(chatId, "Qarz nima sababdan xato? Qisqacha yozib yuboring (masalan: summa 450 000 edi):");
    return;
  }

  if (data.startsWith("stale_activate:") || data.startsWith("stale_resend:")) {
    const isActivate = data.startsWith("stale_activate:");
    const debtId = data.split(":")[1];
    const targetDebt = await db.debtEntry.findFirst({ where: { id: debtId } });
    const hasAccess = targetDebt
      ? user.memberships.some((m) => m.shopId === targetDebt.shopId && m.status === "active")
      : false;
    if (!targetDebt || !hasAccess) {
      await answerCb(cb.id, "Ruxsat yo'q", true);
      return;
    }

    if (isActivate) {
      const res = await activateDebtWithoutConfirm(
        { shopId: targetDebt.shopId, userId: user.id, debtId },
        deps
      );
      if (!res.ok) {
        await answerCb(cb.id, res.error, true);
        return;
      }
      await answerCb(cb.id, "Qarz ro'yxatga qo'shildi!");
      if (messageId) {
        await editMsg(chatId, messageId, "✅ Qarz mijoz tasdig'isiz asosiy ro'yxatga qo'shildi.");
      }
    } else {
      const res = await resendDebtConfirmation(
        { shopId: targetDebt.shopId, userId: user.id, debtId },
        deps
      );
      if (!res.ok) {
        await answerCb(cb.id, res.error, true);
        return;
      }
      await answerCb(cb.id, "Qayta yuborildi!");
      if (messageId) {
        const extra = res.sentTelegram
          ? "Telegram botiga qayta xabar ketdi."
          : res.inviteUrl
          ? `Mijoz hali botda emas. Havolani yuboring:\n${res.inviteUrl}`
          : "Mijozga qayta eslatma tayyorlandi.";
        await editMsg(chatId, messageId, `📩 ${extra}`);
      }
    }
    return;
  }

  if (data.startsWith("bot_save_debt:")) {
    const action = data.split(":")[1];
    const session = await db.telegramSession.findUnique({ where: { chatId } });
    const draft = session?.payloadJson ? JSON.parse(session.payloadJson) : null;

    await db.telegramSession.upsert({
      where: { chatId },
      create: { chatId, step: "idle", payloadJson: null },
      update: { step: "idle", payloadJson: null },
    });

    if (action === "cancel" || !draft) {
      await answerCb(cb.id, "Bekor qilindi");
      if (messageId) await editMsg(chatId, messageId, "❌ Qarz yozish bekor qilindi.");
      return;
    }

    const memberForDraft = user.memberships.find(
      (m) => m.shopId === draft.shopId && m.status === "active"
    );
    if (!memberForDraft) {
      await answerCb(cb.id, "Bu do'konga ruxsatingiz yo'q", true);
      return;
    }

    const requireConfirmation = action === "confirm";
    const res = await createShopDebt(
      {
        shopId: draft.shopId,
        userId: user.id,
        customerName: draft.customerName,
        phone: draft.phone || null,
        amountMinor: draft.amountMinor,
        currency: draft.currency,
        dueDate: draft.dueDate,
        itemsNote: draft.itemsNote,
        installmentCount: 1,
        source: "telegram",
        requireConfirmation,
      },
      deps
    );

    if (!res.ok) {
      await answerCb(cb.id, res.error, true);
      return;
    }

    await answerCb(cb.id, "Saqlandi!");
    const summaryLine = `${escapeHtml(draft.customerName)} — ${formatMoney(draft.amountMinor, draft.currency)}`;
    if (messageId) {
      if (!requireConfirmation) {
        await editMsg(chatId, messageId, `✅ <b>Qarz to'g'ridan-to'g'ri ro'yxatga qo'shildi:</b>\n${summaryLine}`);
      } else if (res.sentTelegram) {
        await editMsg(chatId, messageId, `📩 <b>Mijoz Telegram botiga tasdiqlash yuborildi:</b>\n${summaryLine}`);
      } else {
        await editMsg(
          chatId,
          messageId,
          `⏳ <b>Tasdiqlanishi kutilmoqda:</b> ${summaryLine}\n\nMijoz hali botda emas. Taklif havolasi:\n${res.inviteUrl}`
        );
      }
    }
    return;
  }

  if (data.startsWith("send_rem:")) {
    const customerId = data.slice("send_rem:".length);
    const activeMemberships = user.memberships.filter((m) => m.status === "active");
    const membership =
      (user.activeShopId
        ? activeMemberships.find((m) => m.shopId === user.activeShopId)
        : undefined) ?? activeMemberships[0];
    if (!membership) {
      await answerCb(cb.id, "Do'kon topilmadi", true);
      return;
    }

    const res = await sendCustomerDebtReminder(
      { shopId: membership.shopId, customerId, tone: "normal", language: "uz" },
      deps
    );
    if (!res.ok) {
      await answerCb(cb.id, res.error, true);
      return;
    }
    await answerCb(cb.id, "Eslatma yuborildi!");
    await sendTg(
      chatId,
      res.sentTelegram
        ? "✅ Mijozning Telegram botiga va ilovasiga eslatma yuborildi."
        : `ℹ️ Mijoz botga ulanmagan. SMS matni tayyor:\n\n<code>${escapeHtml(res.message)}</code>`
    );
  }
}

export async function handleTelegramUpdate(
  update: TelegramUpdate,
  deps: BotDeps = {}
): Promise<{ ok: true; duplicate?: boolean }> {
  const db = await resolveDb(deps.db);

  if (typeof update.update_id === "number") {
    const seen = await db.telegramUpdateLog.findUnique({
      where: { updateId: update.update_id },
    });
    if (seen) return { ok: true, duplicate: true };
    try {
      await db.telegramUpdateLog.create({ data: { updateId: update.update_id } });
    } catch (err) {
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code?: unknown }).code)
          : "";
      const msgText = err instanceof Error ? err.message : String(err);
      if (code === "P2002" || /P2002|unique/i.test(msgText)) {
        return { ok: true, duplicate: true };
      }
      throw err;
    }
  }

  try {
    return await dispatchTelegramUpdate(update, deps);
  } catch (err) {
    if (typeof update.update_id === "number") {
      try {
        if (typeof db.telegramUpdateLog.deleteMany === "function") {
          await db.telegramUpdateLog.deleteMany({ where: { updateId: update.update_id } });
        }
      } catch {
        // best-effort cleanup so Telegram can retry
      }
    }
    throw err;
  }
}

async function dispatchTelegramUpdate(
  update: TelegramUpdate,
  deps: BotDeps
): Promise<{ ok: true }> {
  const db = await resolveDb(deps.db);
  const sendTg = deps.sendTg ?? sendTelegramMessage;

  if (update.callback_query) {
    await handleCallbackQuery(update.callback_query, deps);
    return { ok: true };
  }

  const msg = update.message;
  if (!msg || !msg.from) return { ok: true };

  const chatId = String(msg.chat.id);
  const tgUserId = String(msg.from.id);
  // Private chats only — never post OTPs or private debt data in group chats
  if (chatId !== tgUserId) {
    return { ok: true };
  }
  const tgUsername = msg.from.username ?? null;
  const text = (msg.text || "").trim();

  const existingUser = await db.user.findUnique({
    where: { telegramUserId: tgUserId },
    include: {
      memberships: {
        where: { status: "active" },
        include: { shop: true },
      },
    },
  });

  const isStaff = Boolean(existingUser && existingUser.memberships.length > 0);

  // /start command (with optional auth_ or inv_ payload)
  if (text.startsWith("/start")) {
    const startArg = text.split(/\s+/)[1] || "";
    const linkToken = startArg.startsWith("auth_") ? startArg : null;
    const inviteToken = startArg.startsWith("inv_") ? startArg : null;

    if (existingUser) {
      await db.telegramSession.upsert({
        where: { chatId },
        create: { chatId, step: "idle", payloadJson: null },
        update: { step: "idle", payloadJson: null },
      });
      if (inviteToken) {
        await claimInviteAndListPending(
          { userId: existingUser.id, phone: existingUser.phone, inviteToken, chatId },
          deps
        );
      }
      await sendOtpToChat(
        { user: existingUser, tgUserId, chatId, linkToken, isStaff },
        deps
      );
      return { ok: true };
    }

    await db.telegramSession.upsert({
      where: { chatId },
      create: {
        chatId,
        step: "awaiting_name",
        payloadJson: JSON.stringify({ linkToken, inviteToken }),
      },
      update: {
        step: "awaiting_name",
        payloadJson: JSON.stringify({ linkToken, inviteToken }),
      },
    });

    const sent = await sendTg(
      chatId,
      "Assalomu alaykum! <b>Qarz AI</b> botiga xush kelibsiz.\n\nIltimos, <b>ism-familiyangizni</b> yozib yuboring:"
    );
    if (!sent && !deps.sendTg) {
      throw new Error("Telegram sendMessage failed on /start");
    }
    return { ok: true };
  }

  const session = await db.telegramSession.findUnique({ where: { chatId } });

  // Onboarding Step 1: Name
  if (session?.step === "awaiting_name") {
    if (text.length < 2 || text.length > 80) {
      await sendTg(chatId, "Iltimos, to'liq ism-familiyangizni yozing (kamida 2 ta harf):");
      return { ok: true };
    }
    const payload = session.payloadJson ? JSON.parse(session.payloadJson) : {};
    payload.fullName = text;
    await db.telegramSession.upsert({
      where: { chatId },
      create: { chatId, step: "awaiting_contact", payloadJson: JSON.stringify(payload) },
      update: { step: "awaiting_contact", payloadJson: JSON.stringify(payload) },
    });
    await sendTg(
      chatId,
      `Rahmat, <b>${escapeHtml(text)}</b>!\n\nEndi xavfsizlik uchun pastdagi <b>«📱 Telefon raqamni ulashish»</b> tugmasini bosing:`,
      buildRequestContactKeyboard()
    );
    return { ok: true };
  }

  // Onboarding Step 2: Verified Contact
  if (session?.step === "awaiting_contact") {
    if (!msg.contact) {
      await sendTg(
        chatId,
        "Telefon raqamni qo'lda yozish mumkin emas. Iltimos, pastdagi <b>«📱 Telefon raqamni ulashish»</b> tugmasini bosing:",
        buildRequestContactKeyboard()
      );
      return { ok: true };
    }
    if (
      msg.contact.user_id === undefined ||
      msg.contact.user_id === null ||
      String(msg.contact.user_id) !== tgUserId
    ) {
      await sendTg(
        chatId,
        "❌ Boshqa odamning yoki tashqi kontakt kartasini yuborish mumkin emas. O'zingizning raqamingizni tugma orqali ulashing.",
        buildRequestContactKeyboard()
      );
      return { ok: true };
    }

    const normalizedPhone = normalizePhoneUz(msg.contact.phone_number);
    if (!normalizedPhone) {
      await sendTg(chatId, "Telefon raqami aniqlanmadi. Qaytadan urinib ko'ring.");
      return { ok: true };
    }

    const payload = session.payloadJson ? JSON.parse(session.payloadJson) : {};
    const fullName = payload.fullName || msg.from.first_name || "Foydalanuvchi";

    const user = await db.$transaction(async (tx) => {
      await tx.user.updateMany({
        where: { telegramUserId: tgUserId, phone: { not: normalizedPhone } },
        data: { telegramUserId: null, telegramChatId: null },
      });

      const found = await tx.user.findUnique({ where: { phone: normalizedPhone } });
      if (found) {
        return tx.user.update({
          where: { id: found.id },
          data: {
            telegramUserId: tgUserId,
            telegramChatId: chatId,
            ...(tgUsername ? { telegramUsername: tgUsername } : {}),
            fullName:
              found.fullName === "Foydalanuvchi" || found.fullName === "Do'kon egasi"
                ? fullName
                : found.fullName,
          },
        });
      }

      return tx.user.create({
        data: {
          phone: normalizedPhone,
          fullName,
          telegramUserId: tgUserId,
          telegramChatId: chatId,
          telegramUsername: tgUsername,
          language: "uz",
        },
      });
    });

    await db.telegramSession.upsert({
      where: { chatId },
      create: { chatId, step: "idle", payloadJson: null },
      update: { step: "idle", payloadJson: null },
    });

    const refreshed = await db.user.findUnique({
      where: { id: user.id },
      include: { memberships: { where: { status: "active" } } },
    });
    const staffNow = Boolean(refreshed && refreshed.memberships.length > 0);

    await sendOtpToChat(
      { user, tgUserId, chatId, linkToken: payload.linkToken, isStaff: staffNow },
      deps
    );

    await claimInviteAndListPending(
      {
        userId: user.id,
        phone: user.phone,
        inviteToken: payload.inviteToken,
        chatId,
      },
      deps
    );
    return { ok: true };
  }

  if (!existingUser) {
    await sendTg(chatId, "Boshlash uchun /start buyrug'ini yuboring.");
    return { ok: true };
  }

  const MENU_COMMANDS = new Set([
    "🔑 Ilovaga kirish kodi",
    "💳 Mening qarzlarim",
    "⏳ Tasdiqlash kutilmoqda",
    "➕ Qarz yozish",
    "📊 Hisobot va tahlil",
    "🔔 Eslatma yuborish",
  ]);

  if (MENU_COMMANDS.has(text)) {
    if (session && session.step !== "idle") {
      await db.telegramSession.upsert({
        where: { chatId },
        create: { chatId, step: "idle", payloadJson: null },
        update: { step: "idle", payloadJson: null },
      });
    }

    if (text === "🔑 Ilovaga kirish kodi") {
      await sendOtpToChat({ user: existingUser, tgUserId, chatId, isStaff }, deps);
      return { ok: true };
    }

    if (text === "💳 Mening qarzlarim") {
      const data = await listCustomerMyDebts(
        { id: existingUser.id, phone: existingUser.phone },
        deps
      );
      const activeItems = data.active as Array<{
        amountMinor: number;
        paidMinor: number;
        remainingMinor: number;
        currency: string;
        dueDate: Date | null;
        shop: { name: string };
      }>;

      const lines =
        activeItems.length > 0
          ? activeItems
              .slice(0, 10)
              .map(
                (d) =>
                  `• <b>${escapeHtml(d.shop.name)}</b>: qoldiq <b>${formatMoney(d.remainingMinor, d.currency)}</b> (jami ${formatMoney(d.amountMinor, d.currency)})`
              )
              .join("\n")
          : "Sizda faol qarzlar yo'q.";

      await sendTg(
        chatId,
        `<b>💳 Mening qarzlarim</b>\n\n` +
          `Jami qoldiq: <b>${formatMoney(data.summary.totalUzs, "UZS")}</b> / <b>${formatMoney(data.summary.totalUsd, "USD")}</b>\n` +
          `Tasdiqlash kutilayotganlar: <b>${data.pending.length} ta</b>\n\n${lines}`,
        buildMainMenuKeyboard(isStaff)
      );
      return { ok: true };
    }

    if (text === "⏳ Tasdiqlash kutilmoqda") {
      await claimInviteAndListPending(
        { userId: existingUser.id, phone: existingUser.phone, chatId },
        deps
      );
      return { ok: true };
    }

    if (isStaff && (await handleStaffMenuAction({ text, chatId, user: existingUser }, deps))) {
      return { ok: true };
    }
  }

  // Dispute reason input
  if (session?.step === "awaiting_dispute_reason" && text) {
    const payload = session.payloadJson ? JSON.parse(session.payloadJson) : {};
    await db.telegramSession.upsert({
      where: { chatId },
      create: { chatId, step: "idle", payloadJson: null },
      update: { step: "idle", payloadJson: null },
    });

    if (payload.debtId) {
      const res = await disputeCustomerDebt(
        {
          debtId: payload.debtId,
          userId: existingUser.id,
          userPhone: existingUser.phone,
          reason: text,
        },
        deps
      );
      await sendTg(
        chatId,
        res.ok
          ? "❌ Rad etish sababi sotuvchiga yuborildi. Ular tahrirlab qayta yuborishadi."
          : res.error,
        buildMainMenuKeyboard(isStaff)
      );
    }
    return { ok: true };
  }

  // Staff debt draft parsing
  if (session?.step === "awaiting_debt_text" && text) {
    const payload = session.payloadJson ? JSON.parse(session.payloadJson) : {};
    const parsed = await parseDebtWithAI(text);
    const draft = { ...parsed, shopId: payload.shopId };

    await db.telegramSession.upsert({
      where: { chatId },
      create: { chatId, step: "confirming_debt_draft", payloadJson: JSON.stringify(draft) },
      update: { step: "confirming_debt_draft", payloadJson: JSON.stringify(draft) },
    });

    await sendTg(
      chatId,
      `<b>📋 Qarzni tekshiring:</b>\n\n` +
        `Mijoz: <b>${escapeHtml(parsed.customerName)}</b>\n` +
        `Summa: <b>${formatMoney(parsed.amountMinor, parsed.currency)}</b>\n` +
        `Muddat: <b>${parsed.dueDate}</b>\n` +
        `Telefon: <b>${escapeHtml(parsed.phone || "Kiritilmagan")}</b>\n\n` +
        `Qayerga saqlaymiz?`,
      {
        reply_markup: {
          inline_keyboard: [
            [{ text: "✅ Mijoz tasdig'iga yuborish", callback_data: "bot_save_debt:confirm" }],
            [{ text: "📝 Tasdiqlashsiz ro'yxatga qo'shish", callback_data: "bot_save_debt:direct" }],
            [{ text: "❌ Bekor qilish", callback_data: "bot_save_debt:cancel" }],
          ],
        },
      }
    );
    return { ok: true };
  }

  await sendTg(
    chatId,
    "Kerakli bo'limni pastdagi menyudan tanlang:",
    buildMainMenuKeyboard(isStaff)
  );
  return { ok: true };
}
