"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  User,
  Store,
  Trash2,
  Check,
  Send,
  Plus,
  Palette,
  Sun,
  Moon,
  Monitor,
  AlertCircle,
} from "lucide-react";
import { AppShell, type MeSession } from "@/components/AppShell";
import { Lang } from "@/lib/i18n";
import { safeFetchJson } from "@/lib/http";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";

export default function SettingsPage() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [lang, setLang] = useState<Lang>("uz");

  useEffect(() => {
    setMounted(true);
  }, []);
  const [me, setMe] = useState<MeSession | null>(null);
  const [fullName, setFullName] = useState("");
  const [shopName, setShopName] = useState("");
  const [newShopName, setNewShopName] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await safeFetchJson<MeSession>("/api/auth/me");
    if (!res.ok) {
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      setErr(res.error);
      return;
    }
    const data = res.data;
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
      const res = await safeFetchJson("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, language: lang }),
      });
      if (!res.ok) throw new Error(res.error || "Xatolik");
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
      const res = await safeFetchJson("/api/shop", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: shopName }),
      });
      if (!res.ok) throw new Error(res.error || "Xatolik");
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
      const res = await safeFetchJson("/api/shop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newShopName }),
      });
      if (!res.ok) throw new Error(res.error || "Xatolik");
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
    const res = await safeFetchJson("/api/shop/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shopId }),
    });
    if (res.ok) {
      setMsg("Faol do'kon almashtirildi.");
      load();
      router.refresh();
    } else {
      setErr(res.error);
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
    const res = await safeFetchJson("/api/shop/reset-demo", { method: "POST" });
    if (res.ok) {
      setMsg("Barcha demo/sinov yozuvlari tozalandi.");
      load();
    } else {
      setErr(res.error || "Xatolik");
    }
  }

  async function handleToggleTelegram() {
    if (!me) return;
    setErr("");
    const res = await safeFetchJson("/api/profile/telegram-toggle", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: !me.user.telegramNotificationsEnabled }),
    });
    if (res.ok) {
      load();
    } else {
      setErr(res.error || "Telegram sozlamasini saqlab bo'lmadi");
    }
  }

  return (
    <AppShell sessionData={me} lang={lang} onLangChange={setLang}>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">Shaxsiy kabinet va Sozlamalar</h1>
        <p className="text-xs text-muted-foreground">
          Ism, do&apos;kon nomi, Telegram bildirishnomalari, tema va demo ma&apos;lumotlarni boshqarish
        </p>
      </div>

      {msg && (
        <Alert className="mt-4 border-primary/30 bg-accent/40">
          <AlertDescription className="text-xs font-semibold text-foreground">
            {msg}
          </AlertDescription>
        </Alert>
      )}
      {err && (
        <Alert variant="destructive" className="mt-4">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs font-semibold">{err}</AlertDescription>
        </Alert>
      )}

      {/* Theme Mode (Oq / Qora Dark Mode) */}
      <Card className="mt-5 rounded-3xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base font-bold">
            <Palette className="size-4 text-primary" />
            Ko&apos;rinish mavzusi (Oq / Qora fon)
          </CardTitle>
          <CardDescription>
            Ilova va veb-sayt yorug‘ (oq) yoki qora (Dark Mode) fonda ishlashini tanlang.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {[
            { id: "light", label: "Yorug‘ (Oq)", icon: Sun },
            { id: "dark", label: "Qora (Dark)", icon: Moon },
            { id: "system", label: "Tizim bo‘yicha", icon: Monitor },
          ].map((opt) => (
            <Button
              key={opt.id}
              type="button"
              variant={mounted && theme === opt.id ? "default" : "outline"}
              onClick={() => setTheme(opt.id)}
              className="min-h-10 rounded-full"
            >
              <opt.icon data-icon="inline-start" />
              {opt.label}
            </Button>
          ))}
        </CardContent>
      </Card>

      {/* Personal Profile */}
      <Card className="mt-5 rounded-3xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base font-bold">
            <User className="size-4 text-primary" />
            Profil ma&apos;lumotlari
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveProfile} className="flex flex-col gap-4">
            <FieldGroup>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="settings-full-name">Ism-familiya</FieldLabel>
                  <Input
                    id="settings-full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="min-h-10"
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="settings-phone">Telefon (tasdiqlangan)</FieldLabel>
                  <Input
                    id="settings-phone"
                    type="text"
                    disabled
                    value={me?.user.phone || ""}
                    className="min-h-10"
                  />
                </Field>
              </div>
              <div>
                <Button type="submit" disabled={saving} className="min-h-10 rounded-full px-5 text-xs font-semibold">
                  <Check data-icon="inline-start" />
                  Profilni saqlash
                </Button>
              </div>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>

      {/* Telegram Notification Toggle */}
      <Card className="mt-5 rounded-3xl">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-4">
          <div className="flex items-center gap-2.5">
            <Send className="size-4 text-primary" />
            <div className="flex flex-col gap-0.5">
              <p className="text-sm font-bold">Telegram bot bildirishnomalari</p>
              <p className="text-xs text-muted-foreground">
                {me?.user.telegramConnected
                  ? "Telegram bot ulangan"
                  : "Bot bilan ulash uchun Telegram botdan /start bosing"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-semibold text-muted-foreground">
              {me?.user.telegramNotificationsEnabled ? "Yoqilgan" : "O'chirilgan"}
            </span>
            <Switch
              checked={Boolean(me?.user.telegramNotificationsEnabled)}
              onCheckedChange={handleToggleTelegram}
              aria-label="Telegram bot bildirishnomalarini yoqish/o'chirish"
            />
          </div>
        </CardContent>
      </Card>

      {/* Active Shop Settings */}
      {me?.shop && (
        <Card className="mt-5 rounded-3xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-bold">
              <Store className="size-4 text-primary" />
              Do&apos;kon sozlamalari
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {me.shops.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {me.shops.map((s) => (
                  <Button
                    key={s.id}
                    type="button"
                    size="sm"
                    variant={s.id === me.shop?.id ? "default" : "outline"}
                    onClick={() => handleSwitchShop(s.id)}
                    className="rounded-full"
                  >
                    {s.name}
                  </Button>
                ))}
              </div>
            )}

            {me.role === "owner" ? (
              <>
                <form onSubmit={saveShopName} className="flex flex-wrap gap-2.5">
                  <Input
                    type="text"
                    required
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="Do'koningiz nomi"
                    className="min-h-10 min-w-[200px] flex-1"
                  />
                  <Button
                    type="submit"
                    disabled={saving}
                    className="min-h-10 rounded-full px-5 text-xs font-semibold"
                  >
                    Do&apos;kon nomini saqlash
                  </Button>
                </form>

                <Separator />

                <div className="flex flex-col items-start gap-2">
                  <p className="text-xs font-bold text-destructive">
                    Demo / Sinov ma&apos;lumotlarini tozalash
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Agar do&apos;koningizda eski test yozuvlari bo&apos;lsa, hammasini o&apos;chirib
                    o&apos;zingizning real daftaringizni toza holda boshlang.
                  </p>
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={handleResetDemo}
                    className="min-h-10 rounded-full px-4 text-xs font-semibold"
                  >
                    <Trash2 data-icon="inline-start" />
                    Demo ma&apos;lumotlarni o&apos;chirish
                  </Button>
                </div>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">
                Faol do&apos;kon: <b className="text-foreground">{me.shop.name}</b> (Nomini faqat egasi o&apos;zgartira oladi).
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Open New Shop */}
      <Card className="mt-5 rounded-3xl">
        <CardHeader>
          <CardTitle className="text-base font-bold">
            {me?.shop ? "Yana yangi do'kon ochish" : "O'z do'koningizni oching"}
          </CardTitle>
          <CardDescription>
            Do&apos;kon ochsangiz mijozlarga qarz yozish, sotuvchilar qo&apos;shish va hisobot olish imkoniyati ochiladi.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateShop} className="flex flex-wrap gap-2.5">
            <Input
              type="text"
              required
              value={newShopName}
              onChange={(e) => setNewShopName(e.target.value)}
              placeholder="Masalan: Baraka Savdo"
              className="min-h-10 min-w-[200px] flex-1"
            />
            <Button
              type="submit"
              disabled={saving}
              className="min-h-10 rounded-full px-5 text-xs font-semibold"
            >
              <Plus data-icon="inline-start" />
              Do&apos;kon ochish
            </Button>
          </form>
        </CardContent>
      </Card>
    </AppShell>
  );
}
