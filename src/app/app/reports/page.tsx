"use client";

import { useState, useEffect } from "react";
import { FileSpreadsheet, Printer } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { formatMoney } from "@/lib/format";
import { Lang } from "@/lib/i18n";

interface ReportEntry {
  id: string;
  direction: string;
  amountMinor: number;
  paidMinor: number;
  currency: string;
  status: string;
  confirmationStatus: string;
  dueDate: string | null;
  createdAt: string;
  customer: { name: string };
}

interface Forecast {
  confirmedTotalUzs: number;
  confirmedTotalUsd: number;
  pendingCount: number;
  pendingUzs: number;
  overdueUzs: number;
  todayUzs: number;
  next7DaysUzs: number;
  next30DaysUzs: number;
  topDebtors: Array<{ name: string; uzs: number; usd: number }>;
}

export default function ReportsPage() {
  const [lang, setLang] = useState<Lang>("uz");
  const [entries, setEntries] = useState<ReportEntry[]>([]);
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/reports/export")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Ruxsat yo'q");
        setEntries(d.entries || []);
        setForecast(d.forecast || null);
      })
      .catch((err) => setError(err.message));
  }, []);

  return (
    <AppShell lang={lang} onLangChange={setLang}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Hisobotlar va Qaytish prognozi</h1>
          <p className="text-xs text-[#5C6068]">
            Tasdiqlangan qarzlar tahlili, Excel (CSV) va PDF eksport
          </p>
        </div>

        <div className="no-print flex gap-2">
          <a
            href="/api/reports/export?format=csv"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Excel (CSV)
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D4D4CD] bg-white px-4 py-2 text-xs font-semibold"
          >
            <Printer className="h-4 w-4" />
            PDF chop etish
          </button>
        </div>
      </div>

      {forecast && (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-[#FEE2E2] bg-[#FEE2E2]/40 p-3.5">
            <p className="text-[11px] font-semibold uppercase text-[#991B1B]">Muddati o&apos;tgan</p>
            <p className="mt-1 text-base font-bold text-[#991B1B]">
              {formatMoney(forecast.overdueUzs, "UZS")}
            </p>
          </div>
          <div className="rounded-2xl border border-[#FEF3C7] bg-[#FFFBEB] p-3.5">
            <p className="text-[11px] font-semibold uppercase text-[#92400E]">Bugun qaytadi</p>
            <p className="mt-1 text-base font-bold text-[#92400E]">
              {formatMoney(forecast.todayUzs, "UZS")}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E5E5E0] bg-white p-3.5">
            <p className="text-[11px] font-semibold uppercase text-[#5C6068]">7 kun ichida</p>
            <p className="mt-1 text-base font-bold">
              {formatMoney(forecast.next7DaysUzs, "UZS")}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E5E5E0] bg-white p-3.5">
            <p className="text-[11px] font-semibold uppercase text-[#5C6068]">30 kun ichida</p>
            <p className="mt-1 text-base font-bold">
              {formatMoney(forecast.next30DaysUzs, "UZS")}
            </p>
          </div>
        </div>
      )}

      {error ? (
        <div className="mt-5 rounded-2xl bg-[#FEE2E2] p-4 text-sm font-medium text-[#991B1B]">
          {error}
        </div>
      ) : (
        <div className="mt-5 overflow-x-auto rounded-2xl border border-[#E5E5E0] bg-white">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-[#E5E5E0] bg-[#F7F7F5] text-[#5C6068]">
              <tr>
                <th className="px-4 py-3">Mijoz / Ta&apos;minotchi</th>
                <th className="px-4 py-3">Turi</th>
                <th className="px-4 py-3">Summa</th>
                <th className="px-4 py-3">To&apos;langan</th>
                <th className="px-4 py-3">Muddat</th>
                <th className="px-4 py-3">Holat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEFE9]">
              {entries.map((e) => (
                <tr key={e.id}>
                  <td className="px-4 py-3 font-semibold">{e.customer.name}</td>
                  <td className="px-4 py-3">
                    {e.direction === "payable" ? "Ta'minotchi" : "Mijoz"}
                  </td>
                  <td className="px-4 py-3 font-semibold">
                    {formatMoney(e.amountMinor, e.currency)}
                  </td>
                  <td className="px-4 py-3 text-[#0F766E]">
                    {formatMoney(e.paidMinor, e.currency)}
                  </td>
                  <td className="px-4 py-3 text-[#5C6068]">
                    {e.dueDate ? e.dueDate.slice(0, 10) : "—"}
                  </td>
                  <td className="px-4 py-3 capitalize">{e.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppShell>
  );
}
