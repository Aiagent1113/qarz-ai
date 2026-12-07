import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canUseAdvisor, getSession } from "@/lib/auth";
import { formatMoney, getDueStatus } from "@/lib/format";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !session.shop) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canUseAdvisor(session.role)) {
    return NextResponse.json(
      { error: "AI maslahatchi uchun ruxsatingiz yo'q" },
      { status: 403 }
    );
  }

  const { question, language = "uz" } = await req.json();
  const q = String(question || "").toLowerCase();

  const debts = await prisma.debtEntry.findMany({
    where: {
      shopId: session.shop.id,
      status: "active",
      confirmationStatus: { in: ["confirmed", "not_required"] },
    },
    include: { customer: true },
  });

  const receivables = debts.filter((d) => d.direction === "receivable");
  const payables = debts.filter((d) => d.direction === "payable");

  let totalUzs = 0;
  let totalUsd = 0;
  const overdueList: Array<{ name: string; remaining: string; days: number }> = [];

  for (const d of receivables) {
    const rem = Math.max(0, d.amountMinor - d.paidMinor);
    if (d.currency === "USD") totalUsd += rem;
    else totalUzs += rem;

    const st = getDueStatus(d.dueDate, d.status);
    if (st.kind === "overdue") {
      overdueList.push({
        name: d.customer.name,
        remaining: formatMoney(rem, d.currency),
        days: st.daysDiff,
      });
    }
  }
  overdueList.sort((a, b) => b.days - a.days);

  const payableUzs = payables
    .filter((d) => d.currency === "UZS")
    .reduce((s, d) => s + Math.max(0, d.amountMinor - d.paidMinor), 0);

  const metricsContext = {
    shopName: session.shop.name,
    totalReceivableUzs: formatMoney(totalUzs, "UZS"),
    totalReceivableUsd: formatMoney(totalUsd, "USD"),
    overdueCount: overdueList.length,
    topOverdue: overdueList.slice(0, 5),
    totalPayableToSuppliersUzs: formatMoney(payableUzs, "UZS"),
  };

  // 1. Try DeepSeek (OpenAI-compatible API: api.deepseek.com or OpenRouter)
  const deepseekKey = process.env.DEEPSEEK_API_KEY;
  if (deepseekKey) {
    try {
      const baseUrl = (
        process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com"
      ).replace(/\/$/, "");
      const model = process.env.DEEPSEEK_MODEL || "deepseek-chat";
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${deepseekKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: "system",
              content: `You are Qarz AI, a sharp retail finance advisor for shop "${session.shop.name}". Answer concisely in ${
                language === "ru" ? "Russian" : "Uzbek"
              } using ONLY the verified database metrics below. Never invent numbers.\nMetrics: ${JSON.stringify(
                metricsContext
              )}`,
            },
            { role: "user", content: String(question) },
          ],
          temperature: 0.3,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const answer = data?.choices?.[0]?.message?.content;
        if (answer) {
          return NextResponse.json({
            ok: true,
            answer,
            engine: "deepseek",
            metrics: { totalUzs, totalUsd, overdueCount: overdueList.length, payableUzs },
          });
        }
      }
    } catch {
      // Fallback to Gemini / Local
    }
  }

  // 2. Try Gemini 2.0 Flash
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `You are Qarz AI, a retail finance advisor. Answer concisely in ${
                      language === "ru" ? "Russian" : "Uzbek"
                    } using ONLY these verified metrics: ${JSON.stringify(
                      metricsContext
                    )}\nQuestion: ${question}`,
                  },
                ],
              },
            ],
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const answer = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (answer) {
          return NextResponse.json({
            ok: true,
            answer,
            engine: "gemini",
            metrics: { totalUzs, totalUsd, overdueCount: overdueList.length, payableUzs },
          });
        }
      }
    } catch {
      // Fallback to local
    }
  }

  // 3. Deterministic Live DB Fallback
  let answer = "";
  if (language === "ru") {
    if (q.includes("просроч") || q.includes("труд") || q.includes("кто")) {
      answer =
        overdueList.length > 0
          ? `Сейчас просрочено ${overdueList.length} долг(а). В первую очередь свяжитесь с: ${overdueList
              .slice(0, 3)
              .map((o) => `${o.name} (${o.remaining}, просрочка ${o.days} дн.)`)
              .join("; ")}.`
          : "Отлично! Просроченных долгов сейчас нет.";
    } else {
      answer = `В магазине «${session.shop.name}» общий долг клиентов: ${formatMoney(
        totalUzs,
        "UZS"
      )} и ${formatMoney(totalUsd, "USD")}. Просроченных записей: ${
        overdueList.length
      }. Ваш долг поставщикам: ${formatMoney(payableUzs, "UZS")}.`;
    }
  } else {
    if (q.includes("muddat") || q.includes("kechik") || q.includes("qiyin") || q.includes("kim")) {
      answer =
        overdueList.length > 0
          ? `Hozir ${overdueList.length} ta muddati o'tgan qarz bor. Eng birinchi undirish kerak bo'lganlar: ${overdueList
              .slice(0, 3)
              .map((o) => `${o.name} (${o.remaining}, ${o.days} kun kechikdi)`)
              .join("; ")}. Ularga «Qat'iy» yoki «Odatiy» SMS eslatma yuborishni tavsiya qilaman.`
          : "Ajoyib! Hozircha muddati o'tgan qarzdorlar yo'q.";
    } else {
      answer = `«${session.shop.name}» daftari bo'yicha jami nasiya: ${formatMoney(
        totalUzs,
        "UZS"
      )} va ${formatMoney(totalUsd, "USD")}. Muddati o'tganlar soni: ${
        overdueList.length
      } ta. Ta'minotchilarga qarzingiz: ${formatMoney(payableUzs, "UZS")}.`;
    }
  }

  return NextResponse.json({
    ok: true,
    answer,
    engine: "local-db",
    metrics: {
      totalUzs,
      totalUsd,
      overdueCount: overdueList.length,
      payableUzs,
    },
  });
}
