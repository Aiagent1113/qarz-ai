"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { User, Store, Trash2, Check, Send, Plus } from "lucide-react";
import { AppShell, type MeSession } from "@/components/AppShell";
import { Lang } from "@/lib/i18n";

export default function SettingsPage() {
  const router = useRouter();
  const [lang, setLang] = useState<Lang>("uz");
  const [me, setMe] = useState<MeSession | null>(null);
  const [fullName, setFullName] = useState("");
  const [shopName, setShopName] = useState("");
  const [newShopName, setNewShopName] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/auth/me");
    if (res.status === 401) {
      router.push("/login");
      return;
    }
    const data: MeSession = await res.json();
    setMe(data);
    setFullName(data.user.fullName || "");
    setShopName(data.shop?.name || "");
    if (data.user.language === "uz" || data.user.language === "ru") {
      setLang(data.user.language);
    }
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, language: lang }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Xatolik");
      setMsg("Profil ma'lumotlari saqlandi.");
      load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Xatolik");
    } finally {
      setSaving(false);
    }
  }

  async function saveShopName(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/api/shop", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: shopName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Xatolik");
      setMsg("Do'kon nomi yangilandi.");
      load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Xatolik");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateShop(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/api/shop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newShopName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Xatolik");
      setNewShopName("");
      setMsg("Yangi do'koningiz ochildi!");
      load();
      router.refresh();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Xatolik");
    } finally {
      setSaving(false);
    }
  }

  async function handleSwitchShop(shopId: string) {
    const res = await fetch("/api/shop/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shopId }),
    });
    if (res.ok) {
      setMsg("Faol do'kon almashtirildi.");
      load();
      router.refresh();
    }
  }

  async function handleResetDemo() {
    if (
      !confirm(
        "Ushbu do'kondagi BARCHA test/demo mijozlar va qarzlarni o'chirib, toza daftardan boshlaysizmi?"
      )
    ) {
      return;
    }
    const res = await fetch("/api/shop/reset-demo", { method: "POST" });
    const data = await res.json();
    if (res.ok) {
      setMsg("Barcha demo/sinov yozuvlari tozalandi.");
      load();
    } else {
      setErr(data.error || "Xatolik");
    }
  }

  async function handleToggleTelegram() {
    if (!me) return;
    const res = await fetch("/api/profile/telegram-toggle", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: !me.user.telegramNotificationsEnabled }),
    });
    if (res.ok) {
      load();
    }
  }

  return (
    <AppShell sessionData={me} lang={lang} onLangChange={setLang}>
      <h1 className="text-2xl font-bold">Shaxsiy kabinet va Sozlamalar</h1>
      <p className="mt-1 text-xs text-[#5C6068]">
        Ism, do&apos;kon nomi, Telegram bildirishnomalari va demo ma&apos;lumotlarni boshqarish
      </p>

      {msg && (
        <div className="mt-4 rounded-2xl bg-[#DCFCE7] px-4 py-2.5 text-xs font-semibold text-[#166534]">
          {msg}
        </div>
      )}
      {err && (
        <div className="mt-4 rounded-2xl bg-[#FEE2E2] px-4 py-2.5 text-xs font-semibold text-[#991B1B]">
          {err}
        </div>
      )}

      {/* Personal Profile */}
      <form
        onSubmit={saveProfile}
        className="mt-5 rounded-3xl border border-[#E5E5E0] bg-white p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 text-[#0F766E]" />
          <h2 className="text-base font-bold">Profil ma&apos;lumotlari</h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#5C6068]">
              Ism-familiya
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-[#D4D4CD] px-3.5 py-2.5 text-sm outline-none focus:border-[#111214]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#5C6068]">
              Telefon (tasdiqlangan)
            </label>
            <input
              type="text"
              disabled
              value={me?.user.phone || ""}
              className="w-full rounded-xl border border-[#E5E5E0] bg-[#F7F7F5] px-3.5 py-2.5 text-sm text-[#5C6068]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#111214] px-5 py-2.5 text-xs font-semibold text-white"
        >
          <Check className="h-3.5 w-3.5" />
          Profilni saqlash
        </button>
      </form>

      {/* Telegram Notification Toggle */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#E5E5E0] bg-white p-5">
        <div className="flex items-center gap-2.5">
          <Send className="h-4 w-4 text-[#0F766E]" />
          <div>
            <p className="text-sm font-bold">Telegram bot bildirishnomalari</p>
            <p className="text-xs text-[#5C6068]">
              {me?.user.telegramConnected
                ? "Telegram bot ulangan"
                : "Bot bilan ulash uchun Telegram botdan /start bosing"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleToggleTelegram}
          className={`rounded-full px-4 py-2 text-xs font-semibold ${
            me?.user.telegramNotificationsEnabled
              ? "bg-[#0F766E] text-white"
              : "border border-[#D4D4CD] bg-[#F7F7F5] text-[#4B4E54]"
          }`}
        >
          {me?.user.telegramNotificationsEnabled ? "Yoqilgan" : "O'chirilgan"}
        </button>
      </div>

      {/* Active Shop Settings (Owner) */}
      {me?.shop && (
        <div className="mt-5 rounded-3xl border border-[#E5E5E0] bg-white p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Store className="h-4 w-4 text-[#0F766E]" />
            <h2 className="text-base font-bold">Do&apos;kon sozlamalari</h2>
          </div>

          {me.shops.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {me.shops.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleSwitchShop(s.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    s.id === me.shop?.id
                      ? "bg-[#111214] text-white"
                      : "border border-[#D4D4CD] bg-[#F7F7F5]"
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>
          )}

          {me.role === "owner" ? (
            <>
              <form onSubmit={saveShopName} className="flex flex-wrap gap-2.5">
                <input
                  type="text"
                  required
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder="Do'koningiz nomi"
                  className="flex-1 min-w-[200px] rounded-xl border border-[#D4D4CD] px-3.5 py-2.5 text-sm outline-none focus:border-[#111214]"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-full bg-[#111214] px-5 py-2.5 text-xs font-semibold text-white"
                >
                  Do&apos;kon nomini saqlash
                </button>
              </form>

              <div className="border-t border-[#EFEFE9] pt-4">
                <p className="text-xs font-bold text-[#991B1B]">
                  Demo / Sinov ma&apos;lumotlarini tozalash
                </p>
                <p className="mt-0.5 text-xs text-[#5C6068]">
                  Agar do&apos;koningizda eski test yozuvlari bo&apos;lsa, hammasini o&apos;chirib
                  o&apos;zingizning real daftaringizni toza holda boshlang.
                </p>
                <button
                  type="button"
                  onClick={handleResetDemo}
                  className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#FEE2E2] bg-[#FEE2E2]/50 px-4 py-2 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Demo ma&apos;lumotlarni o&apos;chirish
                </button>
              </div>
            </>
          ) : (
            <p className="text-xs text-[#5C6068]">
              Faol do&apos;kon: <b>{me.shop.name}</b> (Nomini faqat egasi o&apos;zgartira oladi).
            </p>
          )}
        </div>
      )}

      {/* Open New Shop */}
      <form
        onSubmit={handleCreateShop}
        className="mt-5 rounded-3xl border border-[#E5E5E0] bg-white p-5 space-y-3"
      >
        <h2 className="text-base font-bold">
          {me?.shop ? "Yana yangi do'kon ochish" : "O'z do'koningizni oching"}
        </h2>
        <p className="text-xs text-[#5C6068]">
          Do&apos;kon ochsangiz mijozlarga qarz yozish, sotuvchilar qo&apos;shish va hisobot olish imkoniyati ochiladi.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <input
            type="text"
            required
            value={newShopName}
            onChange={(e) => setNewShopName(e.target.value)}
            placeholder="Masalan: Baraka Savdo"
            className="flex-1 min-w-[200px] rounded-xl border border-[#D4D4CD] px-3.5 py-2.5 text-sm outline-none focus:border-[#111214]"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0F766E] px-5 py-2.5 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            Do&apos;kon ochish
          </button>
        </div>
      </form>
    </AppShell>
  );
}
