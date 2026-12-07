"use client";

import { useState, useEffect } from "react";
import { X, Check, Copy, Send } from "lucide-react";
import { formatMoney } from "@/lib/format";

export function PaymentModal({
  debt,
  onClose,
  onSaved,
}: {
  debt: {
    id: string;
    customerName: string;
    remainingMinor: number;
    currency: string;
  } | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [amountInput, setAmountInput] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (debt) {
      setAmountInput(
        debt.currency === "USD"
          ? String(debt.remainingMinor / 100)
          : String(debt.remainingMinor)
      );
      setNote("");
      setError("");
    }
  }, [debt]);

  if (!debt) return null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!debt) return;
    setSaving(true);
    setError("");
    try {
      const val = parseFloat(amountInput.replace(/\s+/g, "").replace(",", "."));
      const amountMinor =
        debt.currency === "USD" ? Math.round(val * 100) : Math.round(val);
      const res = await fetch(`/api/debts/${debt.id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amountMinor, note }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Xatolik");
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xatolik");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-3xl sm:p-6">
        <div className="flex items-center justify-between border-b border-[#E5E5E0] pb-3">
          <div>
            <h3 className="text-base font-bold">To&apos;lov qabul qilish</h3>
            <p className="text-xs text-[#5C6068]">
              {debt.customerName} • Qoldiq:{" "}
              <b>{formatMoney(debt.remainingMinor, debt.currency)}</b>
            </p>
          </div>
          <button
            type="button"
            aria-label="Yopish"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#5C6068] hover:bg-[#EFEFE9]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mt-3 rounded-xl bg-[#FEE2E2] px-3 py-2 text-xs font-medium text-[#991B1B]">
            {error}
          </div>
        )}

        <form onSubmit={submit} className="mt-4 space-y-3.5">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                setAmountInput(
                  debt.currency === "USD"
                    ? String(Math.round(debt.remainingMinor / 2) / 100)
                    : String(Math.round(debt.remainingMinor / 2))
                )
              }
              className="rounded-full border border-[#D4D4CD] px-3 py-1 text-xs font-semibold hover:bg-[#EFEFE9]"
            >
              50% qisman
            </button>
            <button
              type="button"
              onClick={() =>
                setAmountInput(
                  debt.currency === "USD"
                    ? String(debt.remainingMinor / 100)
                    : String(debt.remainingMinor)
                )
              }
              className="rounded-full border border-[#D4D4CD] px-3 py-1 text-xs font-semibold hover:bg-[#EFEFE9]"
            >
              100% to&apos;liq
            </button>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#5C6068]">
              To&apos;lov summasi ({debt.currency})
            </label>
            <input
              type="number"
              step="any"
              required
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="w-full rounded-xl border border-[#D4D4CD] px-3.5 py-2.5 text-base font-bold outline-none focus:border-[#111214]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#5C6068]">
              Izoh (ixtiyoriy)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Naqd / Karta orqali"
              className="w-full rounded-xl border border-[#D4D4CD] px-3.5 py-2.5 text-sm outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0F766E] py-3 text-sm font-semibold text-white hover:bg-[#0D5E58] disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            {saving ? "Saqlanmoqda..." : "To'lovni tasdiqlash"}
          </button>
        </form>
      </div>
    </div>
  );
}

export function SmsReminderModal({
  customerId,
  customerName,
  onClose,
}: {
  customerId: string | null;
  customerName: string;
  onClose: () => void;
}) {
  const [tone, setTone] = useState<"soft" | "normal" | "strict">("normal");
  const [message, setMessage] = useState("");
  const [smsUri, setSmsUri] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [sentResult, setSentResult] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!customerId) return;
    setSentResult("");
    setLoading(true);
    fetch("/api/ai/sms-reminder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customerId, tone }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.message) setMessage(d.message);
        if (d.smsUri) setSmsUri(d.smsUri);
      })
      .finally(() => setLoading(false));
  }, [customerId, tone]);

  if (!customerId) return null;

  async function sendDualReminder() {
    if (!customerId) return;
    setSending(true);
    setSentResult("");
    try {
      const res = await fetch("/api/reminders/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId, tone, customMessage: message }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Xatolik");
      if (data.sentTelegram && data.sentInApp) {
        setSentResult("Eslatma mijozning Telegram botiga va ilovasiga yuborildi!");
      } else if (data.sentInApp) {
        setSentResult("Eslatma mijoz ilovasiga yuborildi (Telegram botga hali ulanmagan).");
      } else {
        setSentResult("Mijoz ilova/botga ulanmagan — SMS yoki nusxa olib yuborishingiz mumkin.");
      }
    } catch (err) {
      setSentResult(err instanceof Error ? err.message : "Xatolik");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-3xl sm:p-6">
        <div className="flex items-center justify-between border-b border-[#E5E5E0] pb-3">
          <div>
            <h3 className="text-base font-bold">Eslatma yuborish</h3>
            <p className="text-xs text-[#5C6068]">{customerName}</p>
          </div>
          <button
            type="button"
            aria-label="Yopish"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#5C6068] hover:bg-[#EFEFE9]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex gap-2">
          {(
            [
              ["soft", "Yumshoq"],
              ["normal", "Odatiy"],
              ["strict", "Qat'iy"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTone(k)}
              className={`flex-1 rounded-full py-1.5 text-xs font-semibold transition ${
                tone === k
                  ? "bg-[#111214] text-white"
                  : "bg-[#EFEFE9] text-[#4B4E54]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <textarea
          rows={4}
          value={loading ? "Matn tayyorlanmoqda..." : message}
          onChange={(e) => setMessage(e.target.value)}
          className="mt-3 w-full rounded-2xl border border-[#D4D4CD] p-3 text-sm outline-none focus:border-[#111214]"
        />

        {sentResult && (
          <div className="mt-3 rounded-xl bg-[#DCFCE7] px-3 py-2 text-xs font-medium text-[#166534]">
            {sentResult}
          </div>
        )}

        <div className="mt-4 space-y-2">
          <button
            type="button"
            disabled={sending || loading}
            onClick={sendDualReminder}
            className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#0F766E] py-2.5 text-sm font-semibold text-white hover:bg-[#0D5E58] disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {sending ? "Yuborilmoqda..." : "Bot + Ilovaga yuborish"}
          </button>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(message);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#D4D4CD] py-2 text-xs font-semibold hover:bg-[#EFEFE9]"
            >
              <Copy className="h-3.5 w-3.5" />
              {copied ? "Nusxa olindi" : "Nusxa olish"}
            </button>
            <a
              href={smsUri || "#"}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#D4D4CD] py-2 text-xs font-semibold hover:bg-[#EFEFE9]"
            >
              <Send className="h-3.5 w-3.5" />
              SMS ochish
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
