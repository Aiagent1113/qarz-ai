"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, Sparkles, Upload } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Lang } from "@/lib/i18n";

interface ScannedRow {
  customerName: string;
  phone: string;
  amountMinor: number;
  currency: "UZS" | "USD";
  dueDate: string;
  itemsNote: string;
  selected: boolean;
}

export default function ScanLedgerPage() {
  const router = useRouter();
  const [lang, setLang] = useState<Lang>("uz");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rows, setRows] = useState<ScannedRow[]>([]);
  const [modeNote, setModeNote] = useState("");

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await fetch("/api/ai/scan-ledger", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.rows)) {
        setRows(
          data.rows.map((r: Omit<ScannedRow, "selected">) => ({
            ...r,
            selected: true,
          }))
        );
        setModeNote(
          data.mode === "gemini-vision"
            ? "Gemini Vision orqali o'qildi"
            : "Demo OCR rejimi (haqiqiy rasm uchun .env ga GEMINI_API_KEY qo'shing)"
        );
      }
    } finally {
      setLoading(false);
    }
  }

  async function saveAll() {
    const items = rows.filter((r) => r.selected).map((r) => ({ ...r, source: "photo" }));
    if (items.length === 0) return;
    setSaving(true);
    try {
      const res = await fetch("/api/debts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });
      if (res.ok) router.push("/app");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell shopName="Qarz AI" role="owner" lang={lang} onLangChange={setLang}>
      <h1 className="text-2xl font-bold">Daftarni rasmga olib ko&apos;chirish</h1>
      <p className="mt-1 text-xs text-[#5C6068]">
        Qog&apos;oz daftaringiz sahifasini yuklang — AI qatorlarni ajratib beradi.
        Surat serverda saqlanmaydi.
      </p>

      <label className="mt-5 flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-[#D4D4CD] bg-white p-8 text-center transition hover:border-[#0F766E]">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EFEFE9]">
          {loading ? (
            <Sparkles className="h-6 w-6 animate-spin text-[#0F766E]" />
          ) : (
            <Camera className="h-6 w-6 text-[#0F766E]" />
          )}
        </div>
        <p className="mt-3 text-sm font-semibold">
          {loading ? "AI rasmni o'qimoqda..." : "Rasm tanlang yoki suratga oling"}
        </p>
        <p className="mt-1 inline-flex items-center gap-1 text-xs text-[#5C6068]">
          <Upload className="h-3.5 w-3.5" /> PNG, JPG, WEBP
        </p>
        <input
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleUpload}
          className="hidden"
        />
      </label>

      {rows.length > 0 && (
        <div className="mt-6 space-y-3">
          {modeNote && (
            <p className="text-xs font-medium text-[#0F766E]">{modeNote}</p>
          )}
          {rows.map((row, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-[#E5E5E0] bg-white p-4 space-y-2"
            >
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm font-bold">
                  <input
                    type="checkbox"
                    checked={row.selected}
                    onChange={(e) => {
                      const next = [...rows];
                      next[idx].selected = e.target.checked;
                      setRows(next);
                    }}
                  />
                  Qator #{idx + 1}
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={row.customerName}
                  onChange={(e) => {
                    const next = [...rows];
                    next[idx].customerName = e.target.value;
                    setRows(next);
                  }}
                  className="rounded-xl border border-[#D4D4CD] px-3 py-1.5 text-sm"
                  placeholder="Ism"
                />
                <input
                  type="number"
                  value={row.amountMinor}
                  onChange={(e) => {
                    const next = [...rows];
                    next[idx].amountMinor = Number(e.target.value);
                    setRows(next);
                  }}
                  className="rounded-xl border border-[#D4D4CD] px-3 py-1.5 text-sm font-bold"
                  placeholder="Summa"
                />
              </div>
            </div>
          ))}

          <button
            type="button"
            disabled={saving}
            onClick={saveAll}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#111214] py-3 text-sm font-semibold text-white"
          >
            <Check className="h-4 w-4" />
            {saving ? "Saqlanmoqda..." : "Tanlanganlarni daftarga saqlash"}
          </button>
        </div>
      )}
    </AppShell>
  );
}
