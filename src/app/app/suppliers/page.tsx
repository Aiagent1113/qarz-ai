"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, Wallet } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { VoiceDebtModal } from "@/components/VoiceDebtModal";
import { PaymentModal } from "@/components/PaymentSmsModals";
import { formatMoney } from "@/lib/format";
import { Lang } from "@/lib/i18n";

interface SupplierDebt {
  id: string;
  amountMinor: number;
  remainingMinor: number;
  currency: string;
  itemsNote: string | null;
  status: string;
  dueDate: string | null;
  customer: { name: string };
}

export default function SuppliersPage() {
  const [lang, setLang] = useState<Lang>("uz");
  const [entries, setEntries] = useState<SupplierDebt[]>([]);
  const [summary, setSummary] = useState({ totalUzs: 0, totalUsd: 0 });
  const [openAdd, setOpenAdd] = useState(false);
  const [payDebt, setPayDebt] = useState<{
    id: string;
    customerName: string;
    remainingMinor: number;
    currency: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    const res = await fetch("/api/debts?direction=payable");
    if (res.ok) {
      const d = await res.json();
      setEntries(d.entries || []);
      setSummary(d.summary || { totalUzs: 0, totalUsd: 0 });
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <AppShell shopName="Qarz AI" role="owner" lang={lang} onLangChange={setLang}>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Yetkazib beruvchilarga qarzlarim</h1>
          <p className="text-xs text-[#5C6068]">
            Do&apos;koningiz boshqalarga berishi kerak bo&apos;lgan qarzlar
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpenAdd(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#111214] px-4 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-4 w-4" />
          Qo&apos;shish
        </button>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-[#E5E5E0] bg-white p-4">
          <p className="text-xs text-[#5C6068]">Jami qarzim (So&apos;m)</p>
          <p className="mt-1 text-xl font-bold">
            {formatMoney(summary.totalUzs, "UZS")}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5E5E0] bg-white p-4">
          <p className="text-xs text-[#5C6068]">Jami qarzim (Dollar)</p>
          <p className="mt-1 text-xl font-bold">
            {formatMoney(summary.totalUsd, "USD")}
          </p>
        </div>
      </div>

      <div className="mt-5 space-y-3">
        {entries.map((e) => (
          <div
            key={e.id}
            className="flex items-center justify-between rounded-2xl border border-[#E5E5E0] bg-white p-4"
          >
            <div>
              <p className="font-bold">{e.customer.name}</p>
              <p className="text-xs text-[#5C6068]">
                {e.itemsNote || "Tovar partiyasi"}
                {e.dueDate ? ` • Muddat: ${e.dueDate.slice(0, 10)}` : ""}
              </p>
            </div>
            <div className="text-right">
              <p className="font-bold">
                {formatMoney(e.remainingMinor, e.currency)}
              </p>
              {e.status === "active" && (
                <button
                  type="button"
                  onClick={() =>
                    setPayDebt({
                      id: e.id,
                      customerName: e.customer.name,
                      remainingMinor: e.remainingMinor,
                      currency: e.currency,
                    })
                  }
                  className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#0F766E] px-3 py-1 text-[11px] font-semibold text-white"
                >
                  <Wallet className="h-3 w-3" />
                  To&apos;lash
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <VoiceDebtModal
        open={openAdd}
        direction="payable"
        initialMode="manual"
        onClose={() => setOpenAdd(false)}
        onSaved={loadData}
      />

      <PaymentModal
        debt={payDebt}
        onClose={() => setPayDebt(null)}
        onSaved={loadData}
      />
    </AppShell>
  );
}
