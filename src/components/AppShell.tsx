"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  Truck,
  Sparkles,
  BarChart3,
  Users,
  Settings,
  WalletCards,
  LogOut,
  Bell,
  X,
  CheckCheck,
} from "lucide-react";
import { dict, Lang } from "@/lib/i18n";
import { safeFetchJson } from "@/lib/http";

export interface MeSession {
  authenticated: boolean;
  user: {
    id: string;
    phone: string;
    fullName: string;
    language: Lang;
    telegramConnected: boolean;
    telegramNotificationsEnabled: boolean;
  };
  shop: {
    id: string;
    name: string;
    isDemo: boolean;
    subscriptionStatus: string;
  } | null;
  shops: Array<{ id: string; name: string; role: "owner" | "manager" | "seller"; isDemo: boolean }>;
  role: "owner" | "manager" | "seller" | "customer";
  unreadNotificationsCount: number;
}

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

interface AppShellProps {
  children: React.ReactNode;
  lang?: Lang;
  onLangChange?: (l: Lang) => void;
  sessionData?: MeSession | null;
  onSessionLoaded?: (session: MeSession) => void;
}

export function AppShell({
  children,
  lang: propLang,
  onLangChange,
  sessionData,
  onSessionLoaded,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [localLang, setLocalLang] = useState<Lang>(propLang || "uz");
  const [me, setMe] = useState<MeSession | null>(sessionData ?? null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const lang = propLang ?? localLang;
  const t = dict[lang];

  useEffect(() => {
    if (sessionData) {
      setMe(sessionData);
      setUnreadCount(sessionData.unreadNotificationsCount || 0);
      return;
    }
    let cancelled = false;
    safeFetchJson<MeSession>("/api/auth/me")
      .then((res) => {
        if (cancelled) return;
        if (!res.ok) {
          if (res.status === 401) {
            router.push("/login");
          }
          return;
        }
        const data = res.data;
        if (data?.authenticated) {
          setMe(data);
          setUnreadCount(data.unreadNotificationsCount || 0);
          if (!propLang && (data.user.language === "uz" || data.user.language === "ru")) {
            setLocalLang(data.user.language);
          }
          onSessionLoaded?.(data);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [sessionData, router, propLang, onSessionLoaded]);

  async function openNotifications() {
    setNotifOpen(true);
    const res = await safeFetchJson<{ notifications?: NotificationItem[]; unreadCount?: number }>(
      "/api/notifications"
    );
    if (res.ok) {
      setNotifications(res.data.notifications || []);
      setUnreadCount(res.data.unreadCount || 0);
    }
  }

  async function markAllRead() {
    await fetch("/api/notifications/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  }

  async function handleLang(next: Lang) {
    setLocalLang(next);
    onLangChange?.(next);
    await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ language: next }),
    }).catch(() => {});
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const role = me?.role ?? "customer";
  const hasShop = Boolean(me?.shop);
  const isOwnerOrManager = role === "owner" || role === "manager";
  const canReports = role === "owner" || role === "manager" || role === "seller";

  const navItems = [
    { href: "/app", label: t.nav.ledger, icon: BookOpen, show: hasShop },
    { href: "/app/suppliers", label: t.nav.suppliers, icon: Truck, show: hasShop },
    { href: "/app/reports", label: t.nav.reports, icon: BarChart3, show: hasShop && canReports },
    { href: "/app/ai", label: t.nav.ai, icon: Sparkles, show: hasShop && canReports },
    { href: "/app/staff", label: t.nav.staff, icon: Users, show: hasShop && isOwnerOrManager },
    { href: "/app/my-debts", label: t.nav.myDebts, icon: WalletCards, show: true },
    { href: "/app/settings", label: t.nav.settings, icon: Settings, show: true },
  ].filter((i) => i.show);

  const displayShopName = me?.shop?.name || me?.user.fullName || "Qarz AI";
  const roleLabel =
    role === "owner"
      ? "Egasi"
      : role === "manager"
      ? "Boshqaruvchi"
      : role === "seller"
      ? "Sotuvchi"
      : "Mijoz kabineti";

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#111214] pb-20 md:pb-0 md:flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden md:flex md:w-64 md:flex-col md:border-r md:border-[#E5E5E0] md:bg-white md:p-5">
        <div className="flex items-center justify-between px-2">
          <Link href={hasShop ? "/app" : "/app/my-debts"} className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#111214] text-white">
              <Sparkles className="h-4 w-4 text-[#2DD4BF]" />
            </span>
            <div className="min-w-0">
              <p className="text-base font-bold leading-none">QARZ AI</p>
              <p className="mt-0.5 text-xs text-[#5C6068] truncate">
                {displayShopName}
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={openNotifications}
            aria-label="Bildirishnomalar"
            className="relative rounded-full p-2 text-[#4B4E54] hover:bg-[#F7F7F5]"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </button>
        </div>

        <nav className="mt-7 flex-1 space-y-1">
          {navItems.map((item) => {
            const active =
              item.href === "/app"
                ? pathname === "/app"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-[#111214] text-white"
                    : "text-[#4B4E54] hover:bg-[#F7F7F5] hover:text-[#111214]"
                }`}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[#E5E5E0] pt-4 space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="rounded-full bg-[#EFEFE9] px-2.5 py-0.5 text-xs font-semibold">
              {roleLabel}
            </span>
            <div className="flex rounded-full border border-[#D4D4CD] p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => handleLang("uz")}
                className={`rounded-full px-2 py-0.5 ${
                  lang === "uz" ? "bg-[#111214] text-white" : "text-[#5C6068]"
                }`}
              >
                UZ
              </button>
              <button
                type="button"
                onClick={() => handleLang("ru")}
                className={`rounded-full px-2 py-0.5 ${
                  lang === "ru" ? "bg-[#111214] text-white" : "text-[#5C6068]"
                }`}
              >
                RU
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-[#5C6068] hover:bg-[#FEE2E2] hover:text-[#991B1B]"
          >
            <LogOut className="h-4 w-4" />
            {t.actions.logout}
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="no-print sticky top-0 z-20 flex items-center justify-between border-b border-[#E5E5E0] bg-white/95 px-4 py-3 backdrop-blur md:hidden">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#111214] text-white">
            <Sparkles className="h-3.5 w-3.5 text-[#2DD4BF]" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold leading-none truncate">{displayShopName}</p>
            <p className="text-[11px] text-[#5C6068]">{roleLabel}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openNotifications}
            aria-label="Bildirishnomalar"
            className="relative rounded-full p-1.5 text-[#4B4E54] hover:bg-[#EFEFE9]"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </button>
          <div className="flex rounded-full border border-[#D4D4CD] p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => handleLang("uz")}
              className={`rounded-full px-2 py-0.5 ${
                lang === "uz" ? "bg-[#111214] text-white" : "text-[#5C6068]"
              }`}
            >
              UZ
            </button>
            <button
              type="button"
              onClick={() => handleLang("ru")}
              className={`rounded-full px-2 py-0.5 ${
                lang === "ru" ? "bg-[#111214] text-white" : "text-[#5C6068]"
              }`}
            >
              RU
            </button>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Logout"
            className="rounded-full p-1.5 text-[#5C6068] hover:bg-[#EFEFE9]"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 py-5 sm:px-6 md:px-8 md:py-7">
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="no-print fixed bottom-0 left-0 right-0 z-20 flex items-center gap-1 overflow-x-auto border-t border-[#E5E5E0] bg-white px-2 py-1.5 md:hidden">
        {navItems.map((item) => {
          const active =
            item.href === "/app"
              ? pathname === "/app"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex shrink-0 flex-col items-center gap-0.5 rounded-xl px-2.5 py-1 text-[11px] font-medium ${
                active ? "text-[#0F766E] font-semibold" : "text-[#5C6068]"
              }`}
            >
              <item.icon className="h-4 w-4" />
              <span className="whitespace-nowrap">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Notifications Drawer */}
      {notifOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
          <div className="flex h-full w-full max-w-md flex-col bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E5E5E0] pb-3.5">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[#0F766E]" />
                <h3 className="text-base font-bold">Bildirishnomalar</h3>
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="inline-flex items-center gap-1 rounded-full bg-[#EFEFE9] px-3 py-1 text-xs font-semibold hover:bg-[#E5E5E0]"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    O&apos;qildi
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  aria-label="Yopish"
                  className="rounded-full p-1.5 text-[#5C6068] hover:bg-[#EFEFE9]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="mt-4 flex-1 space-y-2.5 overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#5C6068]">
                  Hozircha bildirishnomalar yo&apos;q.
                </p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-2xl border p-3.5 ${
                      n.isRead
                        ? "border-[#E5E5E0] bg-white"
                        : "border-[#0F766E]/30 bg-[#0F766E]/5"
                    }`}
                  >
                    <p className="text-sm font-bold">{n.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#4B4E54]">{n.body}</p>
                    <p className="mt-1.5 text-[10px] text-[#5C6068]">
                      {n.createdAt.slice(0, 16).replace("T", " ")}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
