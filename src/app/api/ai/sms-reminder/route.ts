import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { formatMoney } from "@/lib/format";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { customerId, tone = "normal", language = "uz" } = await req.json();
  const customer = await prisma.customer.findFirst({
    where: { id: customerId, shopId: session.shop.id },
    include: {
      debts: { where: { status: "active", direction: "receivable" } },
    },
  });

  if (!customer) {
    return NextResponse.json({ error: "Mijoz topilmadi" }, { status: 404 });
  }

  const uzs = customer.debts
    .filter((d) => d.currency === "UZS")
    .reduce((s, d) => s + Math.max(0, d.amountMinor - d.paidMinor), 0);
  const usd = customer.debts
    .filter((d) => d.currency === "USD")
    .reduce((s, d) => s + Math.max(0, d.amountMinor - d.paidMinor), 0);

  const amountParts = [];
  if (uzs > 0) amountParts.push(formatMoney(uzs, "UZS"));
  if (usd > 0) amountParts.push(formatMoney(usd, "USD"));
  const amountText = amountParts.join(" va ") || "0 so'm";

  let message = "";
  if (language === "ru") {
    if (tone === "soft") {
      message = `Здравствуйте, ${customer.name}! Напоминаем из магазина «${session.shop.name}»: у вас остался небольшой долг ${amountText}. Будем рады, если закроете при удобной возможности. Спасибо!`;
    } else if (tone === "strict") {
      message = `${customer.name}, срок оплаты долга в магазине «${session.shop.name}» (${amountText}) истёк. Просим срочно связаться с нами и закрыть задолженность сегодня.`;
    } else {
      message = `Здравствуйте, ${customer.name}. Магазин «${session.shop.name}» напоминает о задолженности в размере ${amountText}. Просим погасить в согласованный срок.`;
    }
  } else {
    if (tone === "soft") {
      message = `Assalomu alaykum, ${customer.name}! «${session.shop.name}» do'konidan xabar: ${amountText} miqdorida nasiyangiz bor edi. Imkoningiz bo'lganda o'tib yopsangiz xursand bo'lamiz. Rahmat!`;
    } else if (tone === "strict") {
      message = `Hurmatli ${customer.name}, «${session.shop.name}» do'konidagi ${amountText} qarzingiz muddati o'tib ketdi. Iltimos, bugun aloqaga chiqib qarzni yopishingizni so'raymiz.`;
    } else {
      message = `Assalomu alaykum, ${customer.name}. «${session.shop.name}» do'konidan eslatma: ${amountText} nasiyangiz muddati keldi. Iltimos, vaqtida to'lov qiling.`;
    }
  }

  const cleanPhone = (customer.phone || "").replace(/[^\d+]/g, "");
  const smsUri = cleanPhone
    ? `sms:${cleanPhone}?body=${encodeURIComponent(message)}`
    : `sms:?body=${encodeURIComponent(message)}`;

  return NextResponse.json({ ok: true, message, smsUri });
}
