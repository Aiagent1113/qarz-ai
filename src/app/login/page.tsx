"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Sparkles, Phone, KeyRound, Send, ArrowRight, ExternalLink } from "lucide-react";
import { safeFetchJson } from "@/lib/http";

export default function LoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [linkToken, setLinkToken] = useState("");
  const [botUrl, setBotUrl] = useState("");
  const [loadingBot, setLoadingBot] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function openTelegramBot() {
    setLoadingBot(true);
    setError("");
    try {
      const res = await safeFetchJson<{
        linkToken?: string;
        botUrl?: string;
      }>("/api/auth/telegram-init", { method: "POST" });
      if (!res.ok) throw new Error(res.error || "Bot havolasini olishda xatolik");
      setLinkToken(res.data.linkToken || "");
      setBotUrl(res.data.botUrl || "");
      if (res.data.botUrl) {
        window.open(res.data.botUrl, "_blank", "noopener,noreferrer");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xatolik yuz berdi");
    } finally {
      setLoadingBot(false);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await safeFetchJson<{ redirectTo?: string }>(
        "/api/auth/verify-telegram-otp",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phone: phone.trim() || undefined,
            linkToken: linkToken || undefined,
            code: code.trim(),
          }),
        }
      );
      if (!res.ok) throw new Error(res.error || "Kod xato");
      router.push(res.data.redirectTo || "/app");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xatolik yuz berdi");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F7F5] px-4 py-10 text-[#111214]">
      <Link href="/" className="mb-6 flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#111214] text-white">
          <Sparkles className="h-4 w-4 text-[#2DD4BF]" />
        </span>
        <span className="text-xl font-bold tracking-tight">QARZ AI</span>
      </Link>

      <div className="w-full max-w-md rounded-3xl border border-[#E5E5E0] bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold">Kirish va Ro‘yxatdan o‘tish</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[#5C6068]">
          Xavfsizlik uchun Telegram botda ism va telefon raqamingizni tasdiqlang,
          so‘ng berilgan <b>5 xonali kodni</b> shu yerga kiriting.
        </p>

        {error && (
          <div className="mt-4 rounded-xl bg-[#FEE2E2] px-4 py-2.5 text-sm font-medium text-[#991B1B]">
            {error}
          </div>
        )}

        <div className="mt-5 rounded-2xl border border-[#0F766E]/25 bg-[#0F766E]/5 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#0F766E]">
            1-qadam: Telegram botdan kod olish
          </p>
          <p className="mt-1 text-xs text-[#4B4E54]">
            Botda <b>/start</b> bosib ismingizni yozing va{" "}
            <b>«Telefon raqamni ulashish»</b> tugmasini bosing.
          </p>
          <button
            type="button"
            disabled={loadingBot}
            onClick={openTelegramBot}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-[#0F766E] py-2.5 text-sm font-semibold text-white transition hover:bg-[#0D5E58] disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {loadingBot ? "Tayyorlanmoqda..." : "Telegram bot orqali kod olish"}
          </button>

          {botUrl && (
            <a
              href={botUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2.5 flex items-center justify-center gap-1 text-xs font-semibold text-[#0F766E] underline"
            >
              Bot ochilmasa, bu havolani bosing
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        <form onSubmit={handleVerify} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase text-[#5C6068]">
              Telefon raqam {linkToken ? "(ixtiyoriy — bot bilan ulangan)" : ""}
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-[#D4D4CD] bg-[#F7F7F5] px-3.5 py-2.5">
              <Phone className="h-4 w-4 text-[#5C6068]" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-transparent text-sm font-medium outline-none"
                placeholder="+998 90 000 00 00"
                required={!linkToken}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase text-[#5C6068]">
              5 xonali Telegram kodi
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-[#D4D4CD] bg-[#F7F7F5] px-3.5 py-2.5">
              <KeyRound className="h-4 w-4 text-[#5C6068]" />
              <input
                type="text"
                inputMode="numeric"
                maxLength={5}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 5))}
                className="w-full bg-transparent text-lg font-bold tracking-[0.35em] outline-none"
                placeholder="•••••"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || code.length !== 5}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#111214] py-3 text-sm font-semibold text-white transition hover:bg-[#26282C] disabled:opacity-50"
          >
            {loading ? "Tekshirilmoqda..." : "Tasdiqlash va kirish"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
