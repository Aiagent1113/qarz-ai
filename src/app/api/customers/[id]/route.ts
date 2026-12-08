import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getDueStatus } from "@/lib/format";
import { isConfirmedForBalance } from "@/lib/services/debts";
import { buildTelegramDeepLink, resolveTelegramBotUsername } from "@/lib/telegram";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !session.shop) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const customer = await prisma.customer.findFirst({
    where: { id, shopId: session.shop.id },
    include: {
      debts: {
        orderBy: { createdAt: "desc" },
        include: {
          createdBy: { select: { fullName: true } },
          cancelledBy: { select: { fullName: true } },
          payments: {
            orderBy: { createdAt: "desc" },
            include: { recordedBy: { select: { fullName: true } } },
          },
        },
      },
    },
  });

  if (!customer) {
    return NextResponse.json({ error: "Mijoz topilmadi" }, { status: 404 });
  }

  let balanceUzs = 0;
  let balanceUsd = 0;
  const botUsername = customer.debts.some((d) => Boolean(d.inviteToken))
    ? await resolveTelegramBotUsername()
    : null;
  const enrichedDebts = customer.debts.map((d) => {
    const remaining = Math.max(0, d.amountMinor - d.paidMinor);
    if (
      d.status === "active" &&
      d.direction === "receivable" &&
      isConfirmedForBalance(d.confirmationStatus)
    ) {
      if (d.currency === "USD") balanceUsd += remaining;
      else balanceUzs += remaining;
    }
    return {
      ...d,
      remainingMinor: remaining,
      dueInfo: getDueStatus(d.dueDate, d.status),
      inviteUrl: d.inviteToken && botUsername ? buildTelegramDeepLink(d.inviteToken, botUsername) : null,
    };
  });

  return NextResponse.json({
    customer,
    balanceUzs,
    balanceUsd,
    debts: enrichedDebts,
  });
}
