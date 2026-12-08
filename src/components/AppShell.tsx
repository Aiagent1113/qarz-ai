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
  CheckCheck,
} from "lucide-react";
import { dict, Lang } from "@/lib/i18n";
import { safeFetchJson } from "@/lib/http";
import { cn } from "cn";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ModeToggle } from "@/components/mode-toggle";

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
    await safeFetchJson("/api/notifications/read", {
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
    await safeFetchJson("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ language: next }),
    });
  }

  async function handleLogout() {
    await safeFetchJson("/api/auth/logout", { method: "POST" });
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
    <div className="min-h-screen bg-background text-foreground pb-20 md:flex md:pb-0">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden md:flex md:w-64 md:flex-col md:border-r md:border-sidebar-border md:bg-sidebar md:p-5 md:text-sidebar-foreground">
        <div className="flex items-center justify-between gap-2 px-1">
          <Link
            href={hasShop ? "/app" : "/app/my-debts"}
            className="flex min-w-0 items-center gap-2.5"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground">
              <Sparkles className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="text-base font-bold leading-none">QARZ AI</p>
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {displayShopName}
              </p>
            </div>
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={openNotifications}
            aria-label="Bildirishnomalar"
            className="relative shrink-0"
          >
            <Bell className="size-4" />
            {unreadCount > 0 && (
              <span className="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-primary-foreground">
                {unreadCount}
              </span>
            )}
          </Button>
        </div>

        <nav className="mt-7 flex flex-1 flex-col gap-1">
          {navItems.map((item) => {
            const active =
              item.href === "/app"
                ? pathname === "/app"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  buttonVariants({ variant: active ? "default" : "ghost" }),
                  "min-h-10 w-full justify-start gap-3 px-3 text-sm font-medium"
                )}
              >
                <item.icon className="size-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex flex-col gap-3 border-t border-sidebar-border pt-4">
          <div className="flex items-center justify-between gap-2 px-1">
            <Badge variant="secondary">{roleLabel}</Badge>
            <div className="flex items-center gap-1.5">
              <div className="flex rounded-full border border-border p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => handleLang("uz")}
                  className={cn(
                    "rounded-full px-2 py-0.5 transition-colors",
                    lang === "uz"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  UZ
                </button>
                <button
                  type="button"
                  onClick={() => handleLang("ru")}
                  className={cn(
                    "rounded-full px-2 py-0.5 transition-colors",
                    lang === "ru"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  RU
                </button>
              </div>
              <ModeToggle />
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            onClick={handleLogout}
            className="min-h-10 w-full justify-start gap-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          >
            <LogOut className="size-4" />
            {t.actions.logout}
          </Button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="no-print sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-border bg-background/95 px-4 py-2.5 backdrop-blur md:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Sparkles className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold leading-none">{displayShopName}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">{roleLabel}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={openNotifications}
            aria-label="Bildirishnomalar"
            className="relative"
          >
            <Bell className="size-4" />
            {unreadCount > 0 && (
              <span className="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-primary-foreground">
                {unreadCount}
              </span>
            )}
          </Button>
          <ModeToggle />
          <div className="flex rounded-full border border-border p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => handleLang("uz")}
              className={cn(
                "rounded-full px-2 py-0.5",
                lang === "uz" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              )}
            >
              UZ
            </button>
            <button
              type="button"
              onClick={() => handleLang("ru")}
              className={cn(
                "rounded-full px-2 py-0.5",
                lang === "ru" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              )}
            >
              RU
            </button>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleLogout}
            aria-label="Logout"
          >
            <LogOut className="size-4" />
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 py-5 sm:px-6 md:px-8 md:py-7">
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="no-print fixed right-0 bottom-0 left-0 z-20 flex items-center gap-1 overflow-x-auto border-t border-border bg-background/95 px-2 py-1.5 backdrop-blur md:hidden">
        {navItems.map((item) => {
          const active =
            item.href === "/app"
              ? pathname === "/app"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex min-h-11 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-1 text-[11px] font-medium transition-colors",
                active ? "font-semibold text-primary" : "text-muted-foreground"
              )}
            >
              <item.icon className="size-4" />
              <span className="whitespace-nowrap">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Notifications Sheet */}
      <Sheet open={notifOpen} onOpenChange={setNotifOpen}>
        <SheetContent side="right" className="flex flex-col gap-4 p-5 sm:max-w-md">
          <SheetHeader className="flex flex-row items-center justify-between gap-2 p-0 pr-8">
            <SheetTitle className="flex items-center gap-2 text-base font-bold">
              <Bell className="size-4 text-primary" />
              Bildirishnomalar
            </SheetTitle>
            {unreadCount > 0 && (
              <Button type="button" variant="secondary" size="xs" onClick={markAllRead}>
                <CheckCheck data-icon="inline-start" />
                O&apos;qildi
              </Button>
            )}
          </SheetHeader>
          <Separator />
          <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                Hozircha bildirishnomalar yo&apos;q.
              </p>
            ) : (
              notifications.map((n) => (
                <Card
                  key={n.id}
                  size="sm"
                  className={cn(
                    "rounded-2xl",
                    !n.isRead && "border-primary/40 bg-accent/40"
                  )}
                >
                  <CardHeader className="pb-1">
                    <CardTitle className="text-sm font-bold">{n.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-1.5">
                    <p className="text-xs leading-relaxed text-muted-foreground">{n.body}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {n.createdAt.slice(0, 16).replace("T", " ")}
                    </p>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
