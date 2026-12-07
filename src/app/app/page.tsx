"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  MessageSquareText,
  Wallet,
  Star,
  Ban,
  Trash2,
  Pencil,
  AlertTriangle,
  CheckCircle2,
  Send,
  Copy,
} from "lucide-react";
import { AppShell, type MeSession } from "@/components/AppShell";
import { DebtModal, type EditableDebt } from "@/components/DebtModal";
import { PaymentModal, SmsReminderModal } from "@/components/PaymentSmsModals";
import { formatMoney } from "@/lib/format";
import { dict, Lang } from "@/lib/i18n";

interface DebtItem {
  id: string;
  amountMinor: number;
  paidMinor: number;
  remainingMinor: number;
  currency: "UZS" | "USD";
  dueDate: string | null;
  itemsNote: string | null;
  source: string;
  status: string;
  confirmationStatus: "pending" | "confirmed" | "disputed" | "not_required";
  disputeReason: string | null;
  minutesWaiting?: number;
  isStale5Min?: boolean;
  inviteUrl?: string | null;
  dueInfo: { kind: "paid" | "cancelled" | "overdue" | "upcoming" | "active"; daysDiff: number };
  customer: {
    id: string;
    name: string;
    phone: string | null;
    ratingScore: number;
  };
  createdBy: { id: string; fullName: string };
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
  const [me, setMe] = useState<MeSession | null>(null);
  const [entries, setEntries] = useState<DebtItem[]>([]);
  const [pendingEntries, setPendingEntries] = useState<DebtItem[]>([]);
  const [summary, setSummary] = useState({
    totalUzs: 0,
    totalUsd: 0,
    overdueCount: 0,
    upcomingCount: 0,
  });
  const [pendingSummary, setPendingSummary] = useState({
    count: 0,
    disputedCount: 0,
    totalUzs: 0,
    totalUsd: 0,
  });
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState("");

  const [debtModalOpen, setDebtModalOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<EditableDebt | null>(null);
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
      const meData: MeSession = await meRes.json();
      setMe(meData);
      if (meData.user?.language === "uz" || meData.user?.language === "ru") {
        setLang(meData.user.language);
      }

      if (!meData.shop) {
        router.replace("/app/my-debts");
        return;
      }

      const res = await fetch(
        `/api/debts?direction=receivable&filter=${filter}&q=${encodeURIComponent(q)}`
      );
      if (res.ok) {
        const data = await res.json();
        setEntries(data.entries || []);
        setPendingEntries(data.pendingEntries || []);
        setSummary(
          data.summary || { totalUzs: 0, totalUsd: 0, overdueCount: 0, upcomingCount: 0 }
        );
        setPendingSummary(
          data.pendingSummary || { count: 0, disputedCount: 0, totalUzs: 0, totalUsd: 0 }
        );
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
      body: JSON.stringify({ reason: "Do'kon tomonidan bekor qilindi" }),
    });
    if (res.ok) loadData();
    else {
      const d = await res.json();
      alert(d.error || "Xatolik");
    }
  }

  async function handleHardDelete(id: string) {
    if (!confirm("Sinov/xato qarzni bazadan BUTUNLAY o'chirasizmi? Bu amalni ortga qaytarib bo'lmaydi.")) {
      return;
    }
    const res = await fetch(`/api/debts/${id}`, { method: "DELETE" });
    if (res.ok) {
      setActionMsg("Qarz butunlay o'chirildi.");
      loadData();
    } else {
      const d = await res.json();
      alert(d.error || "O'chirishda xatolik");
    }
  }

  async function handleActivateWithoutConfirm(id: string) {
    const res = await fetch(`/api/debts/${id}/activate-without-confirm`, {
      method: "POST",
    });
    if (res.ok) {
      setActionMsg("Qarz asosiy ro'yxatga qo'shildi.");
      loadData();
    } else {
      const d = await res.json();
      alert(d.error || "Xatolik");
    }
  }

  async function handleResendConfirmation(id: string) {
    const res = await fetch(`/api/debts/${id}/resend-confirmation`, {
      method: "POST",
    });
    const d = await res.json();
    if (res.ok) {
      setActionMsg(
        d.sentTelegram
          ? "Mijozning Telegram botiga qayta tasdiqlash xabari yuborildi."
          : "Tasdiqlash taymeri yangilandi. Mijozga taklif havolasini yuboring."
      );
      loadData();
    } else {
      alert(d.error || "Xatolik");
    }
  }

  const role = me?.role || "customer";
  const isPrivileged = role === "owner" || role === "manager";

  return (
    <AppShell sessionData={me} lang={lang} onLangChange={setLang}>
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t.nav.ledger}</h1>
          <p className="text-xs text-[#5C6068]">
            Tasdiqlangan qarzlar asosiy balansda, kutilayotganlari alohida bo&apos;limda
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingDebt(null);
            setDebtModalOpen(true);
          }}
          className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#111214] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#26282C]"
        >
          <Plus className="h-4 w-4" />
          {t.actions.manualAdd}
        </button>
      </div>

      {actionMsg && (
        <div className="mt-4 flex items-center justify-between rounded-2xl border border-[#0F766E]/30 bg-[#0F766E]/10 px-4 py-2.5 text-xs font-semibold text-[#0F766E]">
          <span>{actionMsg}</span>
          <button type="button" onClick={() => setActionMsg("")} className="underline">
            Yopish
          </button>
        </div>
      )}

      {/* Summary KPIs (Confirmed + Not-required only!) */}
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

      {/* Separate Pending / Disputed Confirmation Section */}
      {pendingEntries.length > 0 && (
        <section className="mt-6 rounded-3xl border border-[#F59E0B]/40 bg-[#FFFBEB] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#92400E]">
                ⏳ Tasdiqlanishi kutilmoqda ({pendingSummary.count} ta)
              </h2>
              <p className="text-xs text-[#92400E]/80">
                Bu qarzlar mijoz tasdiqlamaguncha asosiy balansga qo&apos;shilmaydi va to&apos;lov bloklangan.
              </p>
            </div>
            <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-[#92400E] border border-[#F59E0B]/30">
              {formatMoney(pendingSummary.totalUzs, "UZS")}
              {pendingSummary.totalUsd > 0 ? ` • ${formatMoney(pendingSummary.totalUsd, "USD")}` : ""}
            </span>
          </div>

          <div className="mt-3.5 space-y-3">
            {pendingEntries.map((entry) => (
              <div
                key={entry.id}
                className="rounded-2xl border border-[#F59E0B]/30 bg-white p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold">{entry.customer.name}</span>
                      {entry.confirmationStatus === "disputed" ? (
                        <span className="rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[11px] font-semibold text-[#991B1B]">
                          ❌ Mijoz rad etdi
                        </span>
                      ) : (
                        <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-semibold text-[#92400E]">
                          Kutilmoqda ({entry.minutesWaiting || 0} daq)
                        </span>
                      )}
                    </div>
                    {entry.disputeReason && (
                      <p className="mt-1 text-xs font-medium text-[#991B1B]">
                        Sabab: {entry.disputeReason}
                      </p>
                    )}
                    {entry.itemsNote && (
                      <p className="mt-1 text-xs text-[#4B4E54]">{entry.itemsNote}</p>
                    )}
                    <p className="mt-1 text-[11px] text-[#5C6068]">
                      To&apos;lov vaqtincha bloklangan • Yozdi: {entry.createdBy.fullName}
                    </p>
                  </div>
                  <p className="text-base font-bold text-[#92400E]">
                    {formatMoney(entry.amountMinor, entry.currency)}
                  </p>
                </div>

                {/* 5-10 min stale confirmation warning with 2 actions */}
                {entry.isStale5Min && (
                  <div className="mt-3 rounded-2xl border border-[#F59E0B] bg-[#FEF3C7]/60 p-3">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-[#92400E]">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      Shu qarz 5+ daqiqadan beri tasdiqlanmadi. Nima qilishni istaysiz?
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleActivateWithoutConfirm(entry.id)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#0F766E] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0D5E58]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Qarz ro&apos;yxatiga qo&apos;shish
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResendConfirmation(entry.id)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#92400E]/30 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#92400E] hover:bg-[#FFFBEB]"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Mijozga yana eslatma yuborish
                      </button>
                    </div>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#EFEFE9] pt-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingDebt({
                        id: entry.id,
                        customerName: entry.customer.name,
                        phone: entry.customer.phone || "",
                        amountMinor: entry.amountMinor,
                        currency: entry.currency,
                        dueDate: entry.dueDate ? entry.dueDate.slice(0, 10) : "",
                        itemsNote: entry.itemsNote || "",
                        installmentCount: entry.installments?.length || 1,
                      });
                      setDebtModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-[#D4D4CD] bg-white px-3 py-1 text-xs font-semibold hover:bg-[#EFEFE9]"
                  >
                    <Pencil className="h-3 w-3" />
                    Tahrirlash va qayta yuborish
                  </button>

                  {!entry.isStale5Min && (
                    <button
                      type="button"
                      onClick={() => handleActivateWithoutConfirm(entry.id)}
                      className="inline-flex items-center gap-1 rounded-full border border-[#0F766E]/30 bg-[#0F766E]/5 px-3 py-1 text-xs font-semibold text-[#0F766E] hover:bg-[#0F766E]/10"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      Ro&apos;yxatga qo&apos;shish
                    </button>
                  )}

                  {entry.inviteUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(entry.inviteUrl!);
                        setActionMsg("Taklif havolasi nusxalandi.");
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-[#D4D4CD] px-3 py-1 text-xs font-semibold hover:bg-[#EFEFE9]"
                    >
                      <Copy className="h-3 w-3" />
                      Taklif havolasi
                    </button>
                  )}

                  {(isPrivileged || entry.createdBy.id === me?.user.id) && (
                    <button
                      type="button"
                      onClick={() => handleHardDelete(entry.id)}
                      className="ml-auto inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
                    >
                      <Trash2 className="h-3 w-3" />
                      Butunlay o&apos;chirish
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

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

      {/* Main Debt List */}
      <div className="mt-4 space-y-3">
        {loading ? (
          <div className="rounded-2xl border border-[#E5E5E0] bg-white p-8 text-center text-sm text-[#5C6068]">
            Yuklanmoqda...
          </div>
        ) : entries.length === 0 ? (
          <div className="rounded-2xl border border-[#E5E5E0] bg-white p-10 text-center">
            <p className="text-sm font-semibold">Asosiy ro&apos;yxatda qarzlar yo&apos;q</p>
            <p className="mt-1 text-xs text-[#5C6068]">
              «Qarz qo&apos;shish» tugmasini bosib yangi qarz kiriting.
            </p>
          </div>
        ) : (
          entries.map((entry) => {
            const st = entry.dueInfo;
            const canHardDelete =
              isPrivileged ||
              (role === "seller" &&
                entry.createdBy.id === me?.user.id &&
                entry.confirmationStatus !== "confirmed" &&
                entry.paidMinor === 0);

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
                      {entry.confirmationStatus === "confirmed" && (
                        <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-semibold text-[#166534]">
                          ✓ Mijoz tasdiqlagan
                        </span>
                      )}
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
                      <p className="mt-1 text-xs text-[#4B4E54]">{entry.itemsNote}</p>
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
                      {entry.dueDate ? ` • Muddat: ${entry.dueDate.slice(0, 10)}` : ""}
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

                    <div className="ml-auto flex items-center gap-1">
                      {isPrivileged && (
                        <button
                          type="button"
                          onClick={() => handleCancel(entry.id)}
                          className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-[#5C6068] hover:bg-[#EFEFE9]"
                        >
                          <Ban className="h-3.5 w-3.5" />
                          {t.actions.cancel}
                        </button>
                      )}
                      {canHardDelete && (
                        <button
                          type="button"
                          onClick={() => handleHardDelete(entry.id)}
                          className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {t.actions.deleteHard}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Mobile Floating Action Button */}
      <div className="no-print fixed bottom-20 right-4 z-30 sm:hidden">
        <button
          type="button"
          onClick={() => {
            setEditingDebt(null);
            setDebtModalOpen(true);
          }}
          aria-label="Qarz qo'shish"
          className="flex h-14 w-14 items-center justify-center rounded-full bg-[#111214] text-white shadow-lg"
        >
          <Plus className="h-6 w-6" />
        </button>
      </div>

      <DebtModal
        open={debtModalOpen}
        editingDebt={editingDebt}
        onClose={() => {
          setDebtModalOpen(false);
          setEditingDebt(null);
        }}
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
