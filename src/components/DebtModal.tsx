"use client";

import { useState, useEffect } from "react";
import { Check, ShieldCheck, Copy, ExternalLink, Info, AlertCircle } from "lucide-react";
import { safeFetchJson } from "@/lib/http";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { cn } from "cn";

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

const CURRENCY_ITEMS = [
  { value: "UZS", label: "So'm (UZS)" },
  { value: "USD", label: "Dollar ($)" },
];

const INSTALLMENT_OPTIONS = [
  { value: "1", label: "1 marta (oddiy)" },
  { value: "3", label: "3 oyga bo'lib" },
  { value: "6", label: "6 oyga bo'lib" },
  { value: "12", label: "12 oyga bo'lib" },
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
      setDueDate(
        editingDebt.dueDate || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
      );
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

      const res = await safeFetchJson<{
        inviteUrl?: string;
        sentTelegram?: boolean;
      }>(url, {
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
      if (!res.ok) throw new Error(res.error || "Saqlashda xatolik");

      onSaved();

      if (requireConfirmation && res.data.inviteUrl && !res.data.sentTelegram) {
        setInviteResult({ inviteUrl: res.data.inviteUrl, sentTelegram: false });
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
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-3xl p-5 sm:max-w-lg sm:p-6">
        <DialogHeader>
          <DialogTitle className="text-base font-bold">
            {editingDebt
              ? "Qarzni tahrirlash va qayta yuborish"
              : direction === "payable"
              ? "Ta'minotchiga qarz qo'shish"
              : "Yangi qarz yozish"}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Qarz ma&apos;lumotlarini kiritish va tasdiqlash oynasi
          </DialogDescription>
        </DialogHeader>

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {inviteResult ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-3 rounded-2xl border border-primary/30 bg-accent/50 p-4">
              <p className="text-sm font-bold text-primary">
                Qarz «Tasdiqlanishi kutilmoqda» ro&apos;yxatiga saqlandi
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Mijoz hali Telegram botga ulanmagan ekan. Quyidagi shaxsiy havolani
                mijozga yuboring — u botga kirishi bilan qarzni tasdiqlay oladi:
              </p>
              <div className="rounded-xl border border-border bg-card p-2.5 font-mono text-xs break-all">
                {inviteResult.inviteUrl}
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(inviteResult.inviteUrl);
                    setCopiedInvite(true);
                    setTimeout(() => setCopiedInvite(false), 1500);
                  }}
                  className="min-h-10 flex-1 rounded-full text-xs font-semibold"
                >
                  <Copy data-icon="inline-start" />
                  {copiedInvite ? "Nusxa olindi" : "Havolani nusxalash"}
                </Button>
                <a
                  href={inviteResult.inviteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(
                    buttonVariants({ variant: "outline" }),
                    "min-h-10 rounded-full px-4 text-xs font-semibold"
                  )}
                >
                  Ochish
                  <ExternalLink data-icon="inline-end" />
                </a>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="min-h-10 w-full rounded-full font-semibold"
            >
              Yopish
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSave}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="debt-customer-name">
                  {direction === "payable" ? "Ta'minotchi nomi" : "Mijoz ismi"}
                </FieldLabel>
                <Input
                  id="debt-customer-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Masalan: Sadulla aka"
                  className="min-h-10"
                />
              </Field>

              <div className="grid grid-cols-3 gap-2.5">
                <Field className="col-span-2">
                  <FieldLabel htmlFor="debt-amount">Summa</FieldLabel>
                  <Input
                    id="debt-amount"
                    type="number"
                    step="any"
                    required
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    placeholder="500000"
                    className="min-h-10 font-semibold"
                  />
                </Field>
                <Field>
                  <FieldLabel>Valyuta</FieldLabel>
                  <Select
                    items={CURRENCY_ITEMS}
                    value={currency}
                    onValueChange={(val) => setCurrency(val === "USD" ? "USD" : "UZS")}
                  >
                    <SelectTrigger className="min-h-10 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {CURRENCY_ITEMS.map((c) => (
                          <SelectItem key={c.value} value={c.value}>
                            {c.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <Field>
                  <FieldLabel htmlFor="debt-phone">Telefon (ixtiyoriy)</FieldLabel>
                  <Input
                    id="debt-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+998 90 ..."
                    className="min-h-10"
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="debt-due-date">Qaytarish muddati</FieldLabel>
                  <Input
                    id="debt-due-date"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="min-h-10"
                  />
                </Field>
              </div>

              {direction === "receivable" && (
                <Alert className="border-primary/25 bg-accent/40">
                  <Info className="size-4 text-primary" />
                  <AlertDescription className="text-xs leading-relaxed">
                    Telefon raqamini kiritsangiz, to&apos;lov vaqti yaqinlashganda mijozga
                    avtomatik eslatma yuborish va qarzni ikki tomonlama tasdiqlatish mumkin.
                  </AlertDescription>
                </Alert>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <Field>
                  <FieldLabel>Bo&apos;lib to&apos;lash</FieldLabel>
                  <Select
                    items={INSTALLMENT_OPTIONS}
                    value={String(installmentCount)}
                    onValueChange={(val) => setInstallmentCount(Number(val) || 1)}
                  >
                    <SelectTrigger className="min-h-10 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {INSTALLMENT_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel htmlFor="debt-note">Izoh / Tovarlar</FieldLabel>
                  <Input
                    id="debt-note"
                    type="text"
                    value={itemsNote}
                    onChange={(e) => setItemsNote(e.target.value)}
                    placeholder="Non, yog', shakar..."
                    className="min-h-10"
                  />
                </Field>
              </div>

              {direction === "receivable" && !editingDebt && (
                <div className="flex items-start justify-between gap-3 rounded-2xl border border-border bg-muted/40 p-3">
                  <div className="flex flex-col gap-1">
                    <p className="flex items-center gap-1.5 text-xs font-bold">
                      <ShieldCheck className="size-3.5 text-primary" />
                      Mijozga tasdiqlash uchun yuborish (tavsiya etiladi)
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {requireConfirmation
                        ? "Qarz mijoz tasdiqlamaguncha alohida «Tasdiqlanishi kutilmoqda» ro'yxatida turadi."
                        : "Tasdiqlashsiz to'g'ridan-to'g'ri asosiy qarzlar ro'yxatiga qo'shiladi."}
                    </p>
                  </div>
                  <Switch
                    checked={requireConfirmation}
                    onCheckedChange={setRequireConfirmation}
                    aria-label="Mijoz tasdig'ini talab qilish"
                  />
                </div>
              )}

              <Button
                type="submit"
                size="lg"
                disabled={saving}
                className="min-h-11 w-full rounded-full font-semibold"
              >
                <Check data-icon="inline-start" />
                {saving
                  ? "Saqlanmoqda..."
                  : editingDebt
                  ? "Tahrirlab qayta yuborish"
                  : requireConfirmation && direction === "receivable"
                  ? "Saqlash va tasdiqlashga yuborish"
                  : "To'g'ridan-to'g'ri ro'yxatga qo'shish"}
              </Button>
            </FieldGroup>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
