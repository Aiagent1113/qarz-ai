"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Mic,
  Plus,
  Search,
  MessageSquareText,
  Wallet,
  Star,
  Ban,
  Camera,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { VoiceDebtModal } from "@/components/VoiceDebtModal";
import { PaymentModal, SmsReminderModal } from "@/components/PaymentSmsModals";
import { formatMoney } from "@/lib/format";
import { dict, Lang } from "@/lib/i18n";

interface DebtItem {
  id: string;
  amountMinor: number;
  paidMinor: number;
  remainingMinor: number;
  currency: string;
  dueDate: string | null;
  itemsNote: string | null;
  source: string;
  status: string;
  dueInfo: { kind: "paid" | "cancelled" | "overdue" | "upcoming" | "active"; daysDiff: number };
  customer: {
    id: string;
    name: string;
    phone: string | null;
    ratingScore: number;
  };
  createdBy: { fullName: string };
  installments?: Array<{
    id: string;
    sequenceNo: number;
    dueDate: string;
    amountMinor: number;
    paidMinor: number;
    status: string;
  }>;
}

export default function AppHomePage() {
  const router = useRouter();
  const [lang, setLang] = useState<Lang>("uz");
  const [session, setSession] = useState<{
    shop: { name: string };
    role: "owner" | "manager" | "seller";
  } | null>(null);
  const [entries, setEntries] = useState<DebtItem[]>([]);
  const [summary, setSummary] = useState({
    totalUzs: 0,
    totalUsd: 0,
    overdueCount: 0,
    upcomingCount: 0,
  });
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  const [voiceModal, setVoiceModal] = useState<{
    open: boolean;
    mode: "voice" | "manual";
  }>({ open: false, mode: "voice" });
  const [payDebt, setPayDebt] = useState<{
    id: string;
    customerName: string;
    remainingMinor: number;
    currency: string;
  } | null>(null);
  const [smsTarget, setSmsTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const t = dict[lang];

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const meRes = await fetch("/api/auth/me");
      if (meRes.status === 401) {
        router.push("/login");
        return;
      }
      const meData = await meRes.json();
      setSession({ shop: meData.shop, role: meData.role });

      const res = await fetch(
        `/api/debts?direction=receivable&filter=${filter}&q=${encodeURIComponent(q)}`
      );
      if (res.ok) {
        const data = await res.json();
        setEntries(data.entries || []);
        setSummary(data.summary || { totalUzs: 0, totalUsd: 0, overdueCount: 0, upcomingCount: 0 });
      }
    } finally {
      setLoading(false);
    }
  }, [filter, q, router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCancel(id: string) {
    if (!confirm("Ushbu qarzni bekor qilasizmi? (Tarixda saqlanib qoladi)")) return;
    const res = await fetch(`/api/debts/${id}/cancel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "Egasi tomonidan bekor qilindi" }),
    });
    if (res.ok) loadData();
    else {
      const d = await res.json();
      alert(d.error || "Xatolik");
    }
  }

  const isPrivileged = session?.role === "owner" || session?.role === "manager";

  return (
    <AppShell
      shopName={session?.shop.name || "Qarz AI"}
      role={session?.role || "owner"}
      lang={lang}
      onLangChange={setLang}
    >
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t.nav.ledger}</h1>
          <p className="text-xs text-[#5C6068]">
            Muddati o&apos;tganlar avtomatik ro&apos;yxat boshida
          </p>
        </div>

        <div className="hidden sm:flex items-center gap-2">
          <Link
            href="/app/scan"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D4D4CD] bg-white px-4 py-2 text-xs font-semibold hover:bg-[#EFEFE9]"
          >
            <Camera className="h-3.5 w-3.5" />
            {t.actions.scanPhoto}
          </Link>
          <button
            type="button"
            onClick={() => setVoiceModal({ open: true, mode: "manual" })}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D4D4CD] bg-white px-4 py-2 text-xs font-semibold hover:bg-[#EFEFE9]"
          >
            <Plus className="h-3.5 w-3.5" />
            {t.actions.manualAdd}
          </button>
          <button
            type="button"
            onClick={() => setVoiceModal({ open: true, mode: "voice" })}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#0D5E58]"
          >
            <Mic className="h-3.5 w-3.5" />
            {t.actions.voiceAdd}
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="mt-5 grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="rounded-2xl border border-[#E5E5E0] bg-white p-3.5 sm:p-4">
          <p className="text-[11px] font-semibold uppercase text-[#5C6068]">
            So&apos;mda qarz
          </p>
          <p className="mt-1 text-base font-bold sm:text-xl">
            {formatMoney(summary.totalUzs, "UZS")}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5E5E0] bg-white p-3.5 sm:p-4">
          <p className="text-[11px] font-semibold uppercase text-[#5C6068]">
            Dollarda qarz
          </p>
          <p className="mt-1 text-base font-bold sm:text-xl">
            {formatMoney(summary.totalUsd, "USD")}
          </p>
        </div>
        <div className="rounded-2xl border border-[#FEE2E2] bg-[#FEE2E2]/50 p-3.5 sm:p-4">
          <p className="text-[11px] font-semibold uppercase text-[#991B1B]">
            Kechikkanlar
          </p>
          <p className="mt-1 text-base font-bold text-[#991B1B] sm:text-xl">
            {summary.overdueCount} ta
          </p>
        </div>
      </div>

      {/* Search & Filter Tabs */}
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {(
            [
              ["all", t.filters.all],
              ["debtors", t.filters.debtors],
              ["overdue", t.filters.overdue],
              ["upcoming", t.filters.upcoming],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                filter === k
                  ? "bg-[#111214] text-white"
                  : "border border-[#D4D4CD] bg-white text-[#4B4E54] hover:bg-[#EFEFE9]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 rounded-full border border-[#D4D4CD] bg-white px-3.5 py-2 sm:w-64">
          <Search className="h-4 w-4 text-[#5C6068]" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Mijoz ismi yoki telefon..."
            className="w-full bg-transparent text-xs outline-none"
          />
        </div>
      </div>

      {/* Debt List */}
      <div className="mt-4 space-y-3">
        {loading ? (
          <div className="rounded-2xl border border-[#E5E5E0] bg-white p-8 text-center text-sm text-[#5C6068]">
            Yuklanmoqda...
          </div>
        ) : entries.length === 0 ? (
          <div className="rounded-2xl border border-[#E5E5E0] bg-white p-10 text-center">
            <p className="text-sm font-semibold">Hozircha yozuvlar yo&apos;q</p>
            <p className="mt-1 text-xs text-[#5C6068]">
              Pastdagi mikrofon tugmasini bosib ovoz bilan birinchi qarzni yozing.
            </p>
          </div>
        ) : (
          entries.map((entry) => {
            const st = entry.dueInfo;
            return (
              <div
                key={entry.id}
                className="rounded-2xl border border-[#E5E5E0] bg-white p-4 transition hover:border-[#D4D4CD]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/app/customers/${entry.customer.id}`}
                        className="text-base font-bold hover:underline"
                      >
                        {entry.customer.name}
                      </Link>
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-[#EFEFE9] px-2 py-0.5 text-[11px] font-semibold text-[#4B4E54]">
                        <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
                        {entry.customer.ratingScore}/5
                      </span>
                      {st.kind === "overdue" && (
                        <span className="rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[11px] font-semibold text-[#991B1B]">
                          {t.status.overdueDays(st.daysDiff)}
                        </span>
                      )}
                      {st.kind === "upcoming" && (
                        <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-semibold text-[#92400E]">
                          {st.daysDiff === 0
                            ? t.status.today
                            : st.daysDiff === 1
                            ? t.status.tomorrow
                            : t.status.daysLeft(st.daysDiff)}
                        </span>
                      )}
                      {st.kind === "paid" && (
                        <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#166534]">
                          {t.status.paid}
                        </span>
                      )}
                      {st.kind === "cancelled" && (
                        <span className="rounded-full bg-[#EFEFE9] px-2.5 py-0.5 text-[11px] font-semibold text-[#5C6068] line-through">
                          {t.status.cancelled}
                        </span>
                      )}
                    </div>
                    {entry.itemsNote && (
                      <p className="mt-1 text-xs text-[#4B4E54]">
                        {entry.itemsNote}
                      </p>
                    )}
                    {entry.installments && entry.installments.length > 1 && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {entry.installments.map((inst) => (
                          <span
                            key={inst.id}
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              inst.status === "paid"
                                ? "bg-[#DCFCE7] text-[#166534]"
                                : "bg-[#EFEFE9] text-[#4B4E54]"
                            }`}
                          >
                            {inst.sequenceNo}-oy: {inst.dueDate.slice(5, 10)}
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="mt-1 text-[11px] text-[#5C6068]">
                      Yozdi: {entry.createdBy.fullName}
                      {entry.dueDate
                        ? ` • Muddat: ${entry.dueDate.slice(0, 10)}`
                        : ""}
                    </p>
                  </div>

                  <div className="text-right">
                    <p
                      className={`text-base font-bold sm:text-lg ${
                        st.kind === "overdue"
                          ? "text-[#991B1B]"
                          : st.kind === "cancelled"
                          ? "text-[#5C6068] line-through"
                          : "text-[#111214]"
                      }`}
                    >
                      {formatMoney(entry.remainingMinor, entry.currency)}
                    </p>
                    {entry.paidMinor > 0 && entry.status === "active" && (
                      <p className="text-[11px] text-[#0F766E]">
                        Jami: {formatMoney(entry.amountMinor, entry.currency)}
                      </p>
                    )}
                  </div>
                </div>

                {entry.status === "active" && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#EFEFE9] pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        setPayDebt({
                          id: entry.id,
                          customerName: entry.customer.name,
                          remainingMinor: entry.remainingMinor,
                          currency: entry.currency,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0F766E] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0D5E58]"
                    >
                      <Wallet className="h-3.5 w-3.5" />
                      {t.actions.pay}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setSmsTarget({
                          id: entry.customer.id,
                          name: entry.customer.name,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#D4D4CD] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#111214] hover:bg-[#EFEFE9]"
                    >
                      <MessageSquareText className="h-3.5 w-3.5" />
                      {t.actions.sms}
                    </button>

                    {isPrivileged && (
                      <button
                        type="button"
                        onClick={() => handleCancel(entry.id)}
                        className="ml-auto inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
                      >
                        <Ban className="h-3.5 w-3.5" />
                        {t.actions.cancel}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Mobile Floating Action Buttons */}
      <div className="no-print fixed bottom-20 right-4 z-30 flex items-center gap-2.5 sm:hidden">
        <button
          type="button"
          onClick={() => setVoiceModal({ open: true, mode: "manual" })}
          aria-label="Qo'lda qo'shish"
          className="flex h-12 w-12 items-center justify-center rounded-full border border-[#D4D4CD] bg-white text-[#111214] shadow-md"
        >
          <Plus className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => setVoiceModal({ open: true, mode: "voice" })}
          aria-label="Ovoz bilan yozish"
          className="flex h-14 w-14 items-center justify-center rounded-full bg-[#0F766E] text-white shadow-lg"
        >
          <Mic className="h-6 w-6" />
        </button>
      </div>

      <VoiceDebtModal
        open={voiceModal.open}
        initialMode={voiceModal.mode}
        onClose={() => setVoiceModal((v) => ({ ...v, open: false }))}
        onSaved={loadData}
      />

      <PaymentModal
        debt={payDebt}
        onClose={() => setPayDebt(null)}
        onSaved={loadData}
      />

      <SmsReminderModal
        customerId={smsTarget?.id || null}
        customerName={smsTarget?.name || ""}
        onClose={() => setSmsTarget(null)}
      />
    </AppShell>
  );
}
