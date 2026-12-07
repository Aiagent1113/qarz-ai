import { sendTelegramMessage } from "../telegram";

export type ServiceDb = typeof import("../prisma").prisma;
export type SendTelegramFn = (
  chatId: string,
  text: string,
  extra?: Record<string, unknown>
) => Promise<boolean>;

export interface ServiceDeps {
  db?: ServiceDb;
  sendTg?: SendTelegramFn;
}

export async function resolveDb(dbArg?: ServiceDb): Promise<ServiceDb> {
  if (dbArg) return dbArg;
  const mod = await import("../prisma");
  return mod.prisma;
}

export async function notifyUser(
  params: {
    userId: string;
    shopId?: string | null;
    debtId?: string | null;
    type: string;
    title: string;
    body: string;
    telegramText?: string;
    telegramExtra?: Record<string, unknown>;
  },
  deps: ServiceDeps = {}
): Promise<{ notificationId: string; sentTelegram: boolean }> {
  const db = await resolveDb(deps.db);
  const sendTg = deps.sendTg ?? sendTelegramMessage;

  const notification = await db.notification.create({
    data: {
      userId: params.userId,
      shopId: params.shopId ?? null,
      debtId: params.debtId ?? null,
      type: params.type,
      title: params.title,
      body: params.body,
    },
  });

  const user = await db.user.findUnique({ where: { id: params.userId } });
  let sentTelegram = false;
  if (user?.telegramChatId && user.telegramNotificationsEnabled) {
    sentTelegram = await sendTg(
      user.telegramChatId,
      params.telegramText ?? `<b>${params.title}</b>\n${params.body}`,
      params.telegramExtra ?? {}
    );
  }

  return { notificationId: notification.id, sentTelegram };
}
