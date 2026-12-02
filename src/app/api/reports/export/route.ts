import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canViewReports, getSession } from "@/lib/auth";
import { getDueStatus } from "@/lib/format";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canViewReports(session.role)) {
    return NextResponse.json(
      { error: "Hisobotlar faqat Egasi va Boshqaruvchi uchun" },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(req.url);
  const format = searchParams.get("format") || "json";

  const entries = await prisma.debtEntry.findMany({
    where: { shopId: session.shop.id },
    include: {
      customer: true,
      createdBy: { select: { fullName: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  if (format === "csv") {
    const header = [
      "Mijoz",
      "Telefon",
      "Yo'nalish",
      "Jami summa",
      "To'langan",
      "Qoldiq",
      "Valyuta",
      "Holat",
      "Muddat",
      "Izoh",
      "Kim yozgan",
    ].join(",");

    const lines = entries.map((e) => {
      const rem = Math.max(0, e.amountMinor - e.paidMinor);
      const st = getDueStatus(e.dueDate, e.status).kind;
      const cols = [
        `"${e.customer.name.replace(/"/g, '""')}"`,
        `"${e.customer.phone || ""}"`,
        e.direction,
        e.currency === "USD" ? (e.amountMinor / 100).toFixed(2) : e.amountMinor,
        e.currency === "USD" ? (e.paidMinor / 100).toFixed(2) : e.paidMinor,
        e.currency === "USD" ? (rem / 100).toFixed(2) : rem,
        e.currency,
        st,
        e.dueDate ? e.dueDate.toISOString().slice(0, 10) : "",
        `"${(e.itemsNote || "").replace(/"/g, '""')}"`,
        `"${e.createdBy.fullName.replace(/"/g, '""')}"`,
      ];
      return cols.join(",");
    });

    const csv = "\uFEFF" + [header, ...lines].join("\n");
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="qarz-ai-hisobot.csv"`,
      },
    });
  }

  return NextResponse.json({ entries });
}
