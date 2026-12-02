"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Sparkles, Phone, KeyRound, ArrowRight, Store } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [phone, setPhone] = useState("+998 90 123 45 67");
  const [shopName, setShopName] = useState("Baraka Market");
  const [code, setCode] = useState("1234");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function requestOtp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Xatolik");
      setStep("otp");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xatolik yuz berdi");
    } finally {
      setLoading(false);
    }
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code, shopName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Kod xato");
      router.push("/app");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xatolik yuz berdi");
    } finally {
      setLoading(false);
    }
  }

  async function quickDemoLogin(demoPhone: string) {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: demoPhone, code: "1234", shopName: "Baraka Market" }),
      });
      if (!res.ok) throw new Error("Kirishda xatolik");
      router.push("/app");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xatolik");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F7F5] px-4 py-10">
      <Link href="/" className="mb-6 flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#111214] text-white">
          <Sparkles className="h-4 w-4 text-[#2DD4BF]" />
        </span>
        <span className="text-xl font-bold tracking-tight">QARZ AI</span>
      </Link>

      <div className="w-full max-w-md rounded-3xl border border-[#E5E5E0] bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold">Ilovaga kirish</h1>
        <p className="mt-1 text-sm text-[#5C6068]">
          Telefon raqamingiz va SMS kod orqali kiring (Demo kod: <b>1234</b>)
        </p>

        {error && (
          <div className="mt-4 rounded-xl bg-[#FEE2E2] px-4 py-2.5 text-sm font-medium text-[#991B1B]">
            {error}
          </div>
        )}

        {step === "phone" ? (
          <form onSubmit={requestOtp} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-[#5C6068]">
                Telefon raqam
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-[#D4D4CD] bg-[#F7F7F5] px-3.5 py-2.5">
                <Phone className="h-4 w-4 text-[#5C6068]" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-transparent text-sm font-medium outline-none"
                  placeholder="+998 90 123 45 67"
                  required
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-[#5C6068]">
                Do&apos;kon nomi (yangi bo&apos;lsa)
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-[#D4D4CD] bg-[#F7F7F5] px-3.5 py-2.5">
                <Store className="h-4 w-4 text-[#5C6068]" />
                <input
                  type="text"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  className="w-full bg-transparent text-sm font-medium outline-none"
                  placeholder="Baraka Market"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#111214] py-3 text-sm font-semibold text-white transition hover:bg-[#26282C] disabled:opacity-50"
            >
              {loading ? "Yuborilmoqda..." : "SMS kod olish"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        ) : (
          <form onSubmit={verifyOtp} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-[#5C6068]">
                SMS kod ({phone})
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-[#D4D4CD] bg-[#F7F7F5] px-3.5 py-2.5">
                <KeyRound className="h-4 w-4 text-[#5C6068]" />
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full bg-transparent text-base font-bold tracking-widest outline-none"
                  placeholder="1234"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#111214] py-3 text-sm font-semibold text-white transition hover:bg-[#26282C] disabled:opacity-50"
            >
              {loading ? "Tekshirilmoqda..." : "Tasdiqlash va kirish"}
            </button>
            <button
              type="button"
              onClick={() => setStep("phone")}
              className="w-full text-center text-xs font-medium text-[#5C6068] hover:text-[#111214]"
            >
              Raqamni o&apos;zgartirish
            </button>
          </form>
        )}

        <div className="mt-6 border-t border-[#E5E5E0] pt-5">
          <p className="mb-2.5 text-xs font-semibold uppercase text-[#5C6068]">
            Tezkor demo kirish
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={() => quickDemoLogin("+998901234567")}
              className="rounded-xl border border-[#D4D4CD] bg-[#F7F7F5] px-3 py-2 text-xs font-semibold hover:bg-[#EFEFE9]"
            >
              Egasi (Owner)
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => quickDemoLogin("+998909876543")}
              className="rounded-xl border border-[#D4D4CD] bg-[#F7F7F5] px-3 py-2 text-xs font-semibold hover:bg-[#EFEFE9]"
            >
              Sotuvchi (Seller)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
