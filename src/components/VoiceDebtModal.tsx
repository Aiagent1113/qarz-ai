"use client";

import { useState, useRef } from "react";
import { Mic, MicOff, Sparkles, X, Check } from "lucide-react";

interface VoiceDebtModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  direction?: "receivable" | "payable";
  initialMode?: "voice" | "manual";
}

export function VoiceDebtModal({
  open,
  onClose,
  onSaved,
  direction = "receivable",
  initialMode = "voice",
}: VoiceDebtModalProps) {
  const [mode, setMode] = useState<"voice" | "manual">(initialMode);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [currency, setCurrency] = useState<"UZS" | "USD">("UZS");
  const [dueDate, setDueDate] = useState(
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  const [itemsNote, setItemsNote] = useState("");
  const [installmentCount, setInstallmentCount] = useState(1);
  const [source, setSource] = useState<"voice" | "manual">(initialMode);

  const recognitionRef = useRef<unknown>(null);

  if (!open) return null;

  function startSpeech() {
    setError("");
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };

    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setError(
        "Brauzeringizda ovoz aniqlash yo'q. Matnni pastga yozib AI tahlil qilishingiz mumkin."
      );
      return;
    }

    const rec = new SpeechRec();
    rec.lang = "uz-UZ";
    rec.interimResults = true;
    rec.onresult = (e) => {
      let text = "";
      for (let i = 0; i < e.results.length; i++) {
        text += e.results[i][0].transcript + " ";
      }
      setTranscript(text.trim());
    };
    rec.onerror = () => {
      setListening(false);
    };
    rec.onend = () => {
      setListening(false);
    };
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }

  function stopSpeech() {
    const rec = recognitionRef.current as { stop?: () => void } | null;
    rec?.stop?.();
    setListening(false);
  }

  async function parseWithAI(textOverride?: string) {
    const text = (textOverride ?? transcript).trim();
    if (!text) return;
    setParsing(true);
    setError("");
    try {
      const res = await fetch("/api/ai/parse-debt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI tahlil xatosi");

      const p = data.parsed;
      setCustomerName(p.customerName);
      setPhone(p.phone || "");
      setCurrency(p.currency);
      setAmountInput(
        p.currency === "USD"
          ? String(p.amountMinor / 100)
          : String(p.amountMinor)
      );
      setDueDate(p.dueDate);
      setItemsNote(p.itemsNote);
      setSource("voice");
      setMode("manual");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xatolik");
    } finally {
      setParsing(false);
    }
  }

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

      const res = await fetch("/api/debts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          phone,
          amountMinor,
          currency,
          dueDate,
          itemsNote,
          installmentCount,
          source,
          direction,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Saqlashda xatolik");

      onSaved();
      onClose();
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
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMode("voice")}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                mode === "voice"
                  ? "bg-[#0F766E] text-white"
                  : "bg-[#EFEFE9] text-[#4B4E54]"
              }`}
            >
              Ovozli AI
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("manual");
                setSource("manual");
              }}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                mode === "manual"
                  ? "bg-[#111214] text-white"
                  : "bg-[#EFEFE9] text-[#4B4E54]"
              }`}
            >
              Qo&apos;lda / Tekshirish
            </button>
          </div>
          <button
            type="button"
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

        {mode === "voice" ? (
          <div className="mt-5 space-y-4">
            <div className="flex flex-col items-center rounded-2xl bg-[#F7F7F5] p-5 text-center">
              <button
                type="button"
                onClick={listening ? stopSpeech : startSpeech}
                className={`flex h-16 w-16 items-center justify-center rounded-full text-white shadow-md transition ${
                  listening
                    ? "animate-pulse bg-[#DC2626]"
                    : "bg-[#0F766E] hover:bg-[#0D5E58]"
                }`}
              >
                {listening ? (
                  <MicOff className="h-7 w-7" />
                ) : (
                  <Mic className="h-7 w-7" />
                )}
              </button>
              <p className="mt-3 text-sm font-semibold">
                {listening
                  ? "Eshitmoqdaman... Gapiring"
                  : "Mikrofonni bosing va gapiring"}
              </p>
              <p className="mt-1 text-xs text-[#5C6068]">
                Masalan: &ldquo;Rustam aka 100 ming so&apos;m 10 kunda beradi&rdquo;
              </p>
            </div>

            <textarea
              rows={3}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Yoki matnni shu yerga yozing..."
              className="w-full rounded-2xl border border-[#D4D4CD] bg-white p-3 text-sm outline-none focus:border-[#111214]"
            />

            <div className="flex flex-wrap gap-1.5">
              {[
                "Rustam aka 120 ming 10 kunda beradi, non va yog'",
                "Dilshod usta 50 dollar ertaga, tel 90 555 44 33",
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => {
                    setTranscript(sample);
                    parseWithAI(sample);
                  }}
                  className="rounded-full border border-[#D4D4CD] bg-[#F7F7F5] px-3 py-1 text-[11px] font-medium text-[#4B4E54] hover:bg-[#EFEFE9]"
                >
                  Namuna: {sample.slice(0, 34)}...
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={!transcript.trim() || parsing}
              onClick={() => parseWithAI()}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#111214] py-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4 text-[#2DD4BF]" />
              {parsing ? "AI ajratmoqda..." : "AI bilan maydonlarni to'ldirish"}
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
                placeholder="Masalan: Rustam aka"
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
                  placeholder="100000"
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
                  Telefon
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
                  className="w-full rounded-xl border border-[#D4D4CD] px-3 py-2.5 text-sm outline-none"
                />
              </div>
            </div>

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
                  <option value={1}>1 marta (oddiy)</option>
                  <option value={2}>2 oyga bo&apos;lib</option>
                  <option value={3}>3 oyga bo&apos;lib</option>
                  <option value={4}>4 oyga bo&apos;lib</option>
                  <option value={6}>6 oyga bo&apos;lib</option>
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

            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#111214] py-3 text-sm font-semibold text-white transition hover:bg-[#26282C] disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              {saving ? "Saqlanmoqda..." : "Tasdiqlash va saqlash"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
