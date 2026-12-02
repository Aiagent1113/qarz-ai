import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getDueStatus } from "@/lib/format";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const filter = searchParams.get("filter") || "all";
  const direction = searchParams.get("direction") || "receivable";
  const q = (searchParams.get("q") || "").trim().toLowerCase();

  const rawEntries = await prisma.debtEntry.findMany({
    where: {
      shopId: session.shop.id,
      direction,
    },
    include: {
      customer: true,
      createdBy: { select: { id: true, fullName: true } },
      cancelledBy: { select: { id: true, fullName: true } },
      payments: { orderBy: { createdAt: "desc" } },
      installments: { orderBy: { sequenceNo: "asc" } },
    },
    orderBy: { createdAt: "desc" },
  });

  const enriched = rawEntries.map((entry) => {
    const dueInfo = getDueStatus(entry.dueDate, entry.status);
    const remainingMinor = Math.max(0, entry.amountMinor - entry.paidMinor);
    return {
      ...entry,
      remainingMinor,
      dueInfo,
    };
  });

  // Sort: overdue first (most overdue days first), then upcoming, then active, then paid/cancelled
  const rank = { overdue: 0, upcoming: 1, active: 2, paid: 3, cancelled: 4 };
  enriched.sort((a, b) => {
    const ra = rank[a.dueInfo.kind];
    const rb = rank[b.dueInfo.kind];
    if (ra !== rb) return ra - rb;
    if (a.dueInfo.kind === "overdue") return b.dueInfo.daysDiff - a.dueInfo.daysDiff;
    if (a.dueInfo.kind === "upcoming") return a.dueInfo.daysDiff - b.dueInfo.daysDiff;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const summary = {
    totalUzs: 0,
    totalUsd: 0,
    overdueCount: 0,
    upcomingCount: 0,
  };

  for (const e of enriched) {
    if (e.status === "active") {
      if (e.currency === "USD") summary.totalUsd += e.remainingMinor;
      else summary.totalUzs += e.remainingMinor;
      if (e.dueInfo.kind === "overdue") summary.overdueCount++;
      if (e.dueInfo.kind === "upcoming") summary.upcomingCount++;
    }
  }

  const filtered = enriched.filter((e) => {
    if (q) {
      const hay = `${e.customer.name} ${e.customer.phone || ""} ${e.itemsNote || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (filter === "debtors") return e.status === "active" && e.remainingMinor > 0;
    if (filter === "overdue") return e.status === "active" && e.dueInfo.kind === "overdue";
    if (filter === "upcoming") return e.status === "active" && e.dueInfo.kind === "upcoming";
    return true;
  });

  return NextResponse.json({ entries: filtered, summary });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.shop.subscriptionStatus === "expired") {
    return NextResponse.json(
      { error: "Obuna muddati tugagan — faqat ko'rish rejimi" },
      { status: 403 }
    );
  }

  const body = await req.json();
  const items = Array.isArray(body.items) ? body.items : [body];
  const created = [];

  for (const item of items) {
    const customerName = String(item.customerName || "").trim();
    const amountMinor = Math.round(Number(item.amountMinor) || 0);
    if (!customerName || amountMinor <= 0) continue;

    let customer = await prisma.customer.findFirst({
      where: {
        shopId: session.shop.id,
        name: { equals: customerName },
      },
    });

    if (!customer) {
      customer = await prisma.customer.create({
        data: {
          shopId: session.shop.id,
          name: customerName,
          phone: item.phone ? String(item.phone).trim() : null,
        },
      });
    } else if (item.phone && !customer.phone) {
      customer = await prisma.customer.update({
        where: { id: customer.id },
        data: { phone: String(item.phone).trim() },
      });
    }

    const installmentCount = Math.min(
      12,
      Math.max(1, Math.round(Number(item.installmentCount) || 1))
    );
    const startDue = item.dueDate ? new Date(item.dueDate) : new Date(Date.now() + 30 * 86400000);

    const debt = await prisma.debtEntry.create({
      data: {
        shopId: session.shop.id,
        customerId: customer.id,
        direction: item.direction === "payable" ? "payable" : "receivable",
        amountMinor,
        currency: item.currency === "USD" ? "USD" : "UZS",
        dueDate: startDue,
        itemsNote: item.itemsNote ? String(item.itemsNote).trim() : null,
        source: ["voice", "photo", "manual"].includes(item.source)
          ? item.source
          : "manual",
        createdById: session.user.id,
        ...(installmentCount > 1
          ? {
              installments: {
                create: Array.from({ length: installmentCount }, (_, idx) => {
                  const baseSlice = Math.floor(amountMinor / installmentCount);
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
                }),
              },
            }
          : {}),
      },
      include: { customer: true, installments: { orderBy: { sequenceNo: "asc" } } },
    });

    await prisma.auditLog.create({
      data: {
        shopId: session.shop.id,
        actorId: session.user.id,
        action: "DEBT_CREATED",
        entityType: "DebtEntry",
        entityId: debt.id,
        metadataJson: JSON.stringify({
          customerName,
          amountMinor,
          currency: debt.currency,
          source: debt.source,
        }),
      },
    });

    created.push(debt);
  }

  if (created.length === 0) {
    return NextResponse.json(
      { error: "Mijoz ismi va summa kiritilishi shart" },
      { status: 400 }
    );
  }

  return NextResponse.json({ ok: true, created }, { status: 201 });
}
