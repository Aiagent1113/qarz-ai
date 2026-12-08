"use client";

import { useState, useEffect } from "react";
import { Check, Copy, Send, AlertCircle } from "lucide-react";
import { formatMoney } from "@/lib/format";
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
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { cn } from "cn";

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

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!debt) return;
    setSaving(true);
    setError("");
    try {
      const val = parseFloat(amountInput.replace(/\s+/g, "").replace(",", "."));
      const amountMinor =
        debt.currency === "USD" ? Math.round(val * 100) : Math.round(val);
      const res = await safeFetchJson(`/api/debts/${debt.id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amountMinor, note }),
      });
      if (!res.ok) throw new Error(res.error || "Xatolik");
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xatolik");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={Boolean(debt)} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="rounded-3xl p-5 sm:max-w-md sm:p-6">
        <DialogHeader>
          <DialogTitle className="text-base font-bold">To&apos;lov qabul qilish</DialogTitle>
          <DialogDescription>
            {debt
              ? `${debt.customerName} • Qoldiq: ${formatMoney(
                  debt.remainingMinor,
                  debt.currency
                )}`
              : ""}
          </DialogDescription>
        </DialogHeader>

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {debt && (
          <form onSubmit={submit} className="flex flex-col gap-4">
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() =>
                  setAmountInput(
                    debt.currency === "USD"
                      ? String(Math.round(debt.remainingMinor / 2) / 100)
                      : String(Math.round(debt.remainingMinor / 2))
                  )
                }
              >
                50% qisman
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() =>
                  setAmountInput(
                    debt.currency === "USD"
                      ? String(debt.remainingMinor / 100)
                      : String(debt.remainingMinor)
                  )
                }
              >
                100% to&apos;liq
              </Button>
            </div>

            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="pay-amount">
                  To&apos;lov summasi ({debt.currency})
                </FieldLabel>
                <Input
                  id="pay-amount"
                  type="number"
                  step="any"
                  required
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="min-h-11 text-base font-bold"
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="pay-note">Izoh (ixtiyoriy)</FieldLabel>
                <Input
                  id="pay-note"
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Naqd / Karta orqali"
                  className="min-h-10"
                />
              </Field>

              <Button
                type="submit"
                size="lg"
                disabled={saving}
                className="min-h-11 w-full rounded-full font-semibold"
              >
                <Check data-icon="inline-start" />
                {saving ? "Saqlanmoqda..." : "To'lovni tasdiqlash"}
              </Button>
            </FieldGroup>
          </form>
        )}
      </DialogContent>
    </Dialog>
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
    safeFetchJson<{ message?: string; smsUri?: string }>("/api/ai/sms-reminder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customerId, tone }),
    })
      .then((res) => {
        if (res.ok) {
          if (res.data.message) setMessage(res.data.message);
          if (res.data.smsUri) setSmsUri(res.data.smsUri);
        } else {
          setSentResult(res.error || "Eslatma matnini tayyorlab bo'lmadi");
        }
      })
      .finally(() => setLoading(false));
  }, [customerId, tone]);

  async function sendDualReminder() {
    if (!customerId) return;
    setSending(true);
    setSentResult("");
    try {
      const res = await safeFetchJson<{
        sentTelegram?: boolean;
        sentInApp?: boolean;
      }>("/api/reminders/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId, tone, customMessage: message }),
      });
      if (!res.ok) throw new Error(res.error || "Xatolik");
      if (res.data.sentTelegram && res.data.sentInApp) {
        setSentResult("Eslatma mijozning Telegram botiga va ilovasiga yuborildi!");
      } else if (res.data.sentInApp) {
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
    <Dialog open={Boolean(customerId)} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="rounded-3xl p-5 sm:max-w-md sm:p-6">
        <DialogHeader>
          <DialogTitle className="text-base font-bold">Eslatma yuborish</DialogTitle>
          <DialogDescription>{customerName}</DialogDescription>
        </DialogHeader>

        <div className="flex gap-2">
          {(
            [
              ["soft", "Yumshoq"],
              ["normal", "Odatiy"],
              ["strict", "Qat'iy"],
            ] as const
          ).map(([k, label]) => (
            <Button
              key={k}
              type="button"
              size="sm"
              variant={tone === k ? "default" : "secondary"}
              onClick={() => setTone(k)}
              className="flex-1 rounded-full"
            >
              {label}
            </Button>
          ))}
        </div>

        <Textarea
          rows={4}
          value={loading ? "Matn tayyorlanmoqda..." : message}
          onChange={(e) => setMessage(e.target.value)}
        />

        {sentResult && (
          <Alert className="border-primary/30 bg-accent/50">
            <AlertDescription className="text-xs font-medium text-foreground">
              {sentResult}
            </AlertDescription>
          </Alert>
        )}

        <div className="flex flex-col gap-2">
          <Button
            type="button"
            size="lg"
            disabled={sending || loading}
            onClick={sendDualReminder}
            className="min-h-11 w-full rounded-full font-semibold"
          >
            <Send data-icon="inline-start" />
            {sending ? "Yuborilmoqda..." : "Bot + Ilovaga yuborish"}
          </Button>

          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                navigator.clipboard.writeText(message);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="min-h-10 flex-1 rounded-full text-xs font-semibold"
            >
              <Copy data-icon="inline-start" />
              {copied ? "Nusxa olindi" : "Nusxa olish"}
            </Button>
            <a
              href={smsUri || "#"}
              className={cn(
                buttonVariants({ variant: "outline" }),
                "min-h-10 flex-1 rounded-full text-xs font-semibold"
              )}
            >
              <Send data-icon="inline-start" />
              SMS ochish
            </a>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
