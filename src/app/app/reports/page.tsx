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
  createdAt: string;
  customer: { name: string };
}

export default function ReportsPage() {
  const [lang, setLang] = useState<Lang>("uz");
  const [entries, setEntries] = useState<ReportEntry[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/reports/export")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Ruxsat yo'q");
        setEntries(d.entries || []);
      })
      .catch((err) => setError(err.message));
  }, []);

  return (
    <AppShell shopName="Qarz AI" role="owner" lang={lang} onLangChange={setLang}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Hisobotlar va Eksport</h1>
          <p className="text-xs text-[#5C6068]">
            Excel (CSV) va PDF ko&apos;rinishida yuklab oling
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
