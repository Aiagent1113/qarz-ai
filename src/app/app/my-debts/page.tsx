"use client";

import { useState, useEffect, useCallback } from "react";
import { CheckCircle2, XCircle, Bell, Store } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { formatMoney } from "@/lib/format";
import { Lang } from "@/lib/i18n";

interface CustomerDebtRow {
  id: string;
  amountMinor: number;
  paidMinor: number;
  remainingMinor: number;
  currency: string;
  dueDate: string | null;
  itemsNote: string | null;
  status: string;
  confirmationStatus: string;
  disputeReason: string | null;
  shop: { id: string; name: string };
  payments: Array<{ id: string; amountMinor: number; currency: string; createdAt: string }>;
}

interface NotificationRow {
  id: string;
  type: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export default function MyDebtsPage() {
  const [lang, setLang] = useState<Lang>("uz");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<CustomerDebtRow[]>([]);
  const [disputed, setDisputed] = useState<CustomerDebtRow[]>([]);
  const [active, setActive] = useState<CustomerDebtRow[]>([]);
  const [paid, setPaid] = useState<CustomerDebtRow[]>([]);
  const [summary, setSummary] = useState({ totalUzs: 0, totalUsd: 0 });
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [disputeTargetId, setDisputeTargetId] = useState<string | null>(null);
  const [disputeReason, setDisputeReason] = useState("");
  const [feedback, setFeedback] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [debtsRes, notifRes] = await Promise.all([
        fetch("/api/my-debts"),
        fetch("/api/notifications"),
      ]);
      if (debtsRes.ok) {
        const d = await debtsRes.json();
        setPending(d.pending || []);
        setDisputed(d.disputed || []);
        setActive(d.active || []);
        setPaid(d.paid || []);
        setSummary(d.summary || { totalUzs: 0, totalUsd: 0 });
      }
      if (notifRes.ok) {
        const n = await notifRes.json();
        setNotifications((n.notifications || []).slice(0, 5));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleConfirm(id: string) {
    const res = await fetch(`/api/my-debts/${id}/confirm`, { method: "POST" });
    if (res.ok) {
      setFeedback("Qarz tasdiqlandi va asosiy ro'yxatingizga qo'shildi.");
      load();
    } else {
      const d = await res.json();
      alert(d.error || "Xatolik");
    }
  }

  async function handleDispute(e: React.FormEvent) {
    e.preventDefault();
    if (!disputeTargetId) return;
    const res = await fetch(`/api/my-debts/${disputeTargetId}/dispute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: disputeReason }),
    });
    if (res.ok) {
      setDisputeTargetId(null);
      setDisputeReason("");
      setFeedback("Rad etish sababi do'konga yuborildi.");
      load();
    } else {
      const d = await res.json();
      alert(d.error || "Xatolik");
    }
  }

  return (
    <AppShell lang={lang} onLangChange={setLang}>
      <h1 className="text-2xl font-bold">Mening qarzlarim</h1>
      <p className="mt-1 text-xs text-[#5C6068]">
        Barcha do&apos;konlardagi qarzlar, to&apos;lovlar tarixi va eslatmalar
      </p>

      {feedback && (
        <div className="mt-4 flex items-center justify-between rounded-2xl bg-[#DCFCE7] px-4 py-2.5 text-xs font-semibold text-[#166534]">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback("")} className="underline">
            Yopish
          </button>
        </div>
      )}

      {/* Totals */}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-[#E5E5E0] bg-white p-4">
          <p className="text-xs text-[#5C6068]">Jami qarzim (So&apos;m)</p>
          <p className="mt-1 text-xl font-bold">{formatMoney(summary.totalUzs, "UZS")}</p>
        </div>
        <div className="rounded-2xl border border-[#E5E5E0] bg-white p-4">
          <p className="text-xs text-[#5C6068]">Jami qarzim (Dollar)</p>
          <p className="mt-1 text-xl font-bold">{formatMoney(summary.totalUsd, "USD")}</p>
        </div>
      </div>

      {/* In-app Reminders / Notifications */}
      {notifications.length > 0 && (
        <section className="mt-5 rounded-2xl border border-[#0F766E]/25 bg-[#0F766E]/5 p-4">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase text-[#0F766E]">
            <Bell className="h-3.5 w-3.5" />
            So&apos;nggi eslatmalar va xabarlar
          </p>
          <div className="mt-2.5 space-y-2">
            {notifications.map((n) => (
              <div key={n.id} className="rounded-xl bg-white p-3 text-xs border border-[#E5E5E0]">
                <p className="font-bold">{n.title}</p>
                <p className="mt-0.5 text-[#4B4E54]">{n.body}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Pending Customer Confirmations */}
      {pending.length > 0 && (
        <section className="mt-6 rounded-3xl border border-[#F59E0B]/40 bg-[#FFFBEB] p-4 sm:p-5">
          <h2 className="text-base font-bold text-[#92400E]">
            ⏳ Tasdiqlashingiz kutilmoqda ({pending.length} ta)
          </h2>
          <p className="text-xs text-[#92400E]/80">
            Do&apos;kon yozgan qarz summasi to&apos;g&apos;ri bo&apos;lsa tasdiqlang, xato bo&apos;lsa rad eting.
          </p>

          <div className="mt-3 space-y-3">
            {pending.map((item) => (
              <div key={item.id} className="rounded-2xl border border-[#F59E0B]/30 bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-1.5 text-sm font-bold">
                      <Store className="h-4 w-4 text-[#0F766E]" />
                      {item.shop.name}
                    </p>
                    <p className="mt-1 text-xs text-[#4B4E54]">
                      {item.itemsNote || "Qarz yozuvi"}
                      {item.dueDate ? ` • Muddat: ${item.dueDate.slice(0, 10)}` : ""}
                    </p>
                  </div>
                  <p className="text-base font-bold">
                    {formatMoney(item.amountMinor, item.currency)}
                  </p>
                </div>

                {disputeTargetId === item.id ? (
                  <form onSubmit={handleDispute} className="mt-3 space-y-2">
                    <input
                      type="text"
                      required
                      value={disputeReason}
                      onChange={(e) => setDisputeReason(e.target.value)}
                      placeholder="Nima xato? Masalan: summa 450 000 edi"
                      className="w-full rounded-xl border border-[#D4D4CD] px-3 py-2 text-xs outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        className="rounded-full bg-[#991B1B] px-4 py-1.5 text-xs font-semibold text-white"
                      >
                        Rad etishni yuborish
                      </button>
                      <button
                        type="button"
                        onClick={() => setDisputeTargetId(null)}
                        className="rounded-full border border-[#D4D4CD] px-4 py-1.5 text-xs font-semibold"
                      >
                        Bekor qilish
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleConfirm(item.id)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0F766E] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0D5E58]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Tasdiqlayman
                    </button>
                    <button
                      type="button"
                      onClick={() => setDisputeTargetId(item.id)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#FEE2E2] bg-[#FEE2E2]/50 px-4 py-1.5 text-xs font-semibold text-[#991B1B]"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Rad etish
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Disputed */}
      {disputed.length > 0 && (
        <section className="mt-5 space-y-2">
          <h2 className="text-sm font-bold text-[#991B1B]">Rad etilganlar (tahrir kutilmoqda)</h2>
          {disputed.map((d) => (
            <div key={d.id} className="rounded-2xl border border-[#FEE2E2] bg-white p-4 text-xs">
              <div className="flex justify-between font-bold">
                <span>{d.shop.name}</span>
                <span>{formatMoney(d.amountMinor, d.currency)}</span>
              </div>
              <p className="mt-1 text-[#991B1B]">Sabab: {d.disputeReason}</p>
            </div>
          ))}
        </section>
      )}

      {/* Confirmed Active Debts */}
      <section className="mt-6">
        <h2 className="text-base font-bold">Tasdiqlangan qarzlar</h2>
        <div className="mt-3 space-y-3">
          {loading ? (
            <div className="rounded-2xl border border-[#E5E5E0] bg-white p-8 text-center text-sm text-[#5C6068]">
              Yuklanmoqda...
            </div>
          ) : active.length === 0 ? (
            <div className="rounded-2xl border border-[#E5E5E0] bg-white p-8 text-center text-sm text-[#5C6068]">
              Sizda hozircha tasdiqlangan faol qarz yo&apos;q.
            </div>
          ) : (
            active.map((d) => (
              <div key={d.id} className="rounded-2xl border border-[#E5E5E0] bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold">{d.shop.name}</p>
                    <p className="mt-0.5 text-xs text-[#4B4E54]">
                      {d.itemsNote || "Nasiya"}
                      {d.dueDate ? ` • Muddat: ${d.dueDate.slice(0, 10)}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-base font-bold text-[#111214]">
                      {formatMoney(d.remainingMinor, d.currency)}
                    </p>
                    {d.paidMinor > 0 && (
                      <p className="text-[11px] text-[#0F766E]">
                        To&apos;langan: {formatMoney(d.paidMinor, d.currency)}
                      </p>
                    )}
                  </div>
                </div>
                {d.payments && d.payments.length > 0 && (
                  <div className="mt-2.5 space-y-1 border-t border-[#EFEFE9] pt-2 text-[11px] text-[#4B4E54]">
                    {d.payments.map((p) => (
                      <div key={p.id} className="flex justify-between">
                        <span>To&apos;lov • {p.createdAt.slice(0, 10)}</span>
                        <span className="font-semibold text-[#166534]">
                          +{formatMoney(p.amountMinor, p.currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </section>

      {paid.length > 0 && (
        <section className="mt-6">
          <h2 className="text-sm font-bold text-[#5C6068]">Yopilgan qarzlar ({paid.length})</h2>
          <div className="mt-2 space-y-2">
            {paid.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between rounded-2xl border border-[#E5E5E0] bg-white px-4 py-3 text-xs"
              >
                <span>
                  <b>{d.shop.name}</b> • {d.itemsNote || "Qarz"}
                </span>
                <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 font-semibold text-[#166534]">
                  {formatMoney(d.amountMinor, d.currency)} ✓
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </AppShell>
  );
}
