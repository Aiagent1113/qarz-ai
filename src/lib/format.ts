export function formatMoney(amountMinor: number, currency: string): string {
  if (currency === "USD") {
    const dollars = amountMinor / 100;
    return `$${dollars.toLocaleString("en-US", {
      minimumFractionDigits: dollars % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `${Math.round(amountMinor).toLocaleString("ru-RU")} so'm`;
}

export function getTashkentTodayStart(): Date {
  const now = new Date();
  const tashkent = new Date(now.getTime() + 5 * 60 * 60 * 1000);
  const yyyy = tashkent.getUTCFullYear();
  const mm = tashkent.getUTCMonth();
  const dd = tashkent.getUTCDate();
  return new Date(Date.UTC(yyyy, mm, dd) - 5 * 60 * 60 * 1000);
}

export function getDueStatus(
  dueDate: Date | string | null,
  status: string
): {
  kind: "paid" | "cancelled" | "overdue" | "upcoming" | "active";
  daysDiff: number;
} {
  if (status === "paid") return { kind: "paid", daysDiff: 0 };
  if (status === "cancelled") return { kind: "cancelled", daysDiff: 0 };
  if (!dueDate) return { kind: "active", daysDiff: 999 };

  const due = typeof dueDate === "string" ? new Date(dueDate) : dueDate;
  const today = getTashkentTodayStart();
  const diffDays = Math.floor((due.getTime() - today.getTime()) / 86400000);

  if (diffDays < 0) return { kind: "overdue", daysDiff: Math.abs(diffDays) };
  if (diffDays <= 3) return { kind: "upcoming", daysDiff: diffDays };
  return { kind: "active", daysDiff: diffDays };
}

export function computeCustomerRating(
  entries: Array<{ status: string; dueDate: Date | null; amountMinor: number; paidMinor: number }>
): { score: number; summaryUz: string; summaryRu: string } {
  const active = entries.filter((e) => e.status !== "cancelled");
  if (active.length === 0) {
    return {
      score: 5,
      summaryUz: "Yangi mijoz — hali nasiya tarixi yo'q",
      summaryRu: "Новый клиент — истории долгов пока нет",
    };
  }

  let overdueCount = 0;
  let paidCount = 0;
  for (const e of active) {
    if (e.status === "paid") paidCount++;
    else if (getDueStatus(e.dueDate, e.status).kind === "overdue") overdueCount++;
  }

  let score = 5;
  if (overdueCount >= 3) score = 1;
  else if (overdueCount === 2) score = 2;
  else if (overdueCount === 1) score = 3;
  else if (paidCount > 0) score = 5;
  else score = 4;

  const summaryUz =
    overdueCount > 0
      ? `${overdueCount} ta kechikkan qarz, ${paidCount} ta yopilgan`
      : `Vaqtida to'laydi (${paidCount} ta yopilgan qarz)`;
  const summaryRu =
    overdueCount > 0
      ? `Просрочено: ${overdueCount}, закрыто: ${paidCount}`
      : `Платит вовремя (закрыто: ${paidCount})`;

  return { score, summaryUz, summaryRu };
}
