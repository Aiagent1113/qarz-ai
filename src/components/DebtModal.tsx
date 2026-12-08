"use client";

import { useState, useEffect } from "react";
import { X, Check, ShieldCheck, Copy, ExternalLink, Info } from "lucide-react";

export interface EditableDebt {
  id: string;
  customerName: string;
  phone: string;
  amountMinor: number;
  currency: "UZS" | "USD";
  dueDate: string;
  itemsNote: string;
  installmentCount: number;
}

interface DebtModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  direction?: "receivable" | "payable";
  editingDebt?: EditableDebt | null;
}

const INSTALLMENT_OPTIONS = [
  { value: 1, label: "1 marta (oddiy)" },
  { value: 3, label: "3 oyga bo'lib" },
  { value: 6, label: "6 oyga bo'lib" },
  { value: 12, label: "12 oyga bo'lib" },
];

export function DebtModal({
  open,
  onClose,
  onSaved,
  direction = "receivable",
  editingDebt = null,
}: DebtModalProps) {
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [currency, setCurrency] = useState<"UZS" | "USD">("UZS");
  const [dueDate, setDueDate] = useState(
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  const [itemsNote, setItemsNote] = useState("");
  const [installmentCount, setInstallmentCount] = useState(1);
  const [requireConfirmation, setRequireConfirmation] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [inviteResult, setInviteResult] = useState<{
    inviteUrl: string;
    sentTelegram: boolean;
  } | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError("");
    setInviteResult(null);
    if (editingDebt) {
      setCustomerName(editingDebt.customerName);
      setPhone(editingDebt.phone);
      setCurrency(editingDebt.currency);
      setAmountInput(
        editingDebt.currency === "USD"
          ? String(editingDebt.amountMinor / 100)
          : String(editingDebt.amountMinor)
      );
      setDueDate(editingDebt.dueDate || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
      setItemsNote(editingDebt.itemsNote);
      setInstallmentCount(
        [1, 3, 6, 12].includes(editingDebt.installmentCount)
          ? editingDebt.installmentCount
          : 1
      );
      setRequireConfirmation(true);
    } else {
      setCustomerName("");
      setPhone("");
      setAmountInput("");
      setCurrency("UZS");
      setDueDate(new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
      setItemsNote("");
      setInstallmentCount(1);
      setRequireConfirmation(direction === "receivable");
    }
  }, [open, editingDebt, direction]);

  if (!open) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const num = parseFloat(amountInput.replace(/\s+/g, "").replace(",", "."));
      if (Number.isNaN(num) || num <= 0) {
        throw new Error("Summani to'g'ri kiriting");
      }
      const amountMinor =
        currency === "USD" ? Math.round(num * 100) : Math.round(num);

      const url = editingDebt ? `/api/debts/${editingDebt.id}` : "/api/debts";
      const method = editingDebt ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          phone: phone.trim() || null,
          amountMinor,
          currency,
          dueDate,
          itemsNote,
          installmentCount,
          direction,
          requireConfirmation: direction === "receivable" ? requireConfirmation : false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Saqlashda xatolik");

      onSaved();

      if (requireConfirmation && data.inviteUrl && !data.sentTelegram) {
        setInviteResult({ inviteUrl: data.inviteUrl, sentTelegram: false });
      } else {
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xatolik");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4">
      <div className="w-full max-w-lg rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-3xl sm:p-6 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#E5E5E0] pb-3.5">
          <h2 className="text-base font-bold">
            {editingDebt
              ? "Qarzni tahrirlash va qayta yuborish"
              : direction === "payable"
              ? "Ta'minotchiga qarz qo'shish"
              : "Yangi qarz yozish"}
          </h2>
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
          <div className="mt-3 rounded-xl bg-[#FEE2E2] px-3.5 py-2 text-xs font-medium text-[#991B1B]">
            {error}
          </div>
        )}

        {inviteResult ? (
          <div className="mt-4 space-y-4">
            <div className="rounded-2xl border border-[#0F766E]/30 bg-[#0F766E]/5 p-4">
              <p className="text-sm font-bold text-[#0F766E]">
                Qarz «Tasdiqlanishi kutilmoqda» ro&apos;yxatiga saqlandi
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#4B4E54]">
                Mijoz hali Telegram botga ulanmagan ekan. Quyidagi shaxsiy havolani
                mijozga yuboring — u botga kirishi bilan qarzni tasdiqlay oladi:
              </p>
              <div className="mt-3 rounded-xl border border-[#D4D4CD] bg-white p-2.5 text-xs font-mono break-all">
                {inviteResult.inviteUrl}
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(inviteResult.inviteUrl);
                    setCopiedInvite(true);
                    setTimeout(() => setCopiedInvite(false), 1500);
                  }}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#111214] py-2.5 text-xs font-semibold text-white"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copiedInvite ? "Nusxa olindi" : "Havolani nusxalash"}
                </button>
                <a
                  href={inviteResult.inviteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1 rounded-full border border-[#D4D4CD] px-4 py-2.5 text-xs font-semibold"
                >
                  Ochish
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-full border border-[#D4D4CD] py-2.5 text-sm font-semibold"
            >
              Yopish
            </button>
          </div>
        ) : (
          <form onSubmit={handleSave} className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#5C6068]">
                {direction === "payable" ? "Ta'minotchi nomi" : "Mijoz ismi"}
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Masalan: Sadulla aka"
                className="w-full rounded-xl border border-[#D4D4CD] px-3.5 py-2.5 text-sm outline-none focus:border-[#111214]"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#5C6068]">
                  Summa
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="500000"
                  className="w-full rounded-xl border border-[#D4D4CD] px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#111214]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5C6068]">
                  Valyuta
                </label>
                <select
                  value={currency}
                  onChange={(e) =>
                    setCurrency(e.target.value === "USD" ? "USD" : "UZS")
                  }
                  className="w-full rounded-xl border border-[#D4D4CD] bg-white px-3 py-2.5 text-sm font-semibold outline-none"
                >
                  <option value="UZS">So&apos;m (UZS)</option>
                  <option value="USD">Dollar ($)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5C6068]">
                  Telefon (ixtiyoriy)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+998 90 ..."
                  className="w-full rounded-xl border border-[#D4D4CD] px-3.5 py-2.5 text-sm outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5C6068]">
                  Qaytarish muddati
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded-xl border border-[#D4D4CD] px-3.5 py-2.5 text-sm outline-none"
                />
              </div>
            </div>

            {direction === "receivable" && (
              <div className="flex items-start gap-2 rounded-2xl border border-[#0F766E]/25 bg-[#0F766E]/5 p-3 text-xs leading-relaxed text-[#374151]">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
                <span>
                  Telefon raqamini kiritsangiz, to&apos;lov vaqti yaqinlashganda mijozga
                  avtomatik eslatma yuborish va qarzni ikki tomonlama tasdiqlatish mumkin.
                  Ishonchli oldi-berdi uchun <b>ikki tomonlama tasdiqlash</b> afzal.
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5C6068]">
                  Bo&apos;lib to&apos;lash (Rassrochka)
                </label>
                <select
                  value={installmentCount}
                  onChange={(e) => setInstallmentCount(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#D4D4CD] bg-white px-3 py-2.5 text-sm outline-none"
                >
                  {INSTALLMENT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5C6068]">
                  Izoh / Tovarlar
                </label>
                <input
                  type="text"
                  value={itemsNote}
                  onChange={(e) => setItemsNote(e.target.value)}
                  placeholder="Non, yog', shakar..."
                  className="w-full rounded-xl border border-[#D4D4CD] px-3.5 py-2.5 text-sm outline-none"
                />
              </div>
            </div>

            {direction === "receivable" && !editingDebt && (
              <div className="rounded-2xl border border-[#E5E5E0] bg-[#F7F7F5] p-3">
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={requireConfirmation}
                    onChange={(e) => setRequireConfirmation(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#0F766E]"
                  />
                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-bold">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#0F766E]" />
                      Mijozga tasdiqlash uchun yuborish (tavsiya etiladi)
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#5C6068]">
                      {requireConfirmation
                        ? "Qarz mijoz tasdiqlamaguncha alohida «Tasdiqlanishi kutilmoqda» ro'yxatida turadi."
                        : "Tasdiqlashsiz to'g'ridan-to'g'ri asosiy qarzlar ro'yxatiga qo'shiladi."}
                    </p>
                  </div>
                </label>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#111214] py-3 text-sm font-semibold text-white transition hover:bg-[#26282C] disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              {saving
                ? "Saqlanmoqda..."
                : editingDebt
                ? "Tahrirlab qayta yuborish"
                : requireConfirmation && direction === "receivable"
                ? "Saqlash va tasdiqlashga yuborish"
                : "To'g'ridan-to'g'ri ro'yxatga qo'shish"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
