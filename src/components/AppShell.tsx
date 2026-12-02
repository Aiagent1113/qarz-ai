"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  Truck,
  Sparkles,
  BarChart3,
  Users,
  Camera,
  LogOut,
} from "lucide-react";
import { dict, Lang } from "@/lib/i18n";

interface AppShellProps {
  children: React.ReactNode;
  shopName: string;
  role: "owner" | "manager" | "seller";
  lang: Lang;
  onLangChange: (l: Lang) => void;
}

export function AppShell({
  children,
  shopName,
  role,
  lang,
  onLangChange,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const t = dict[lang];

  const isPrivileged = role === "owner" || role === "manager";

  const navItems = [
    { href: "/app", label: t.nav.ledger, icon: BookOpen, show: true },
    { href: "/app/suppliers", label: t.nav.suppliers, icon: Truck, show: true },
    { href: "/app/scan", label: t.nav.scan, icon: Camera, show: true },
    { href: "/app/ai", label: t.nav.ai, icon: Sparkles, show: isPrivileged },
    { href: "/app/reports", label: t.nav.reports, icon: BarChart3, show: isPrivileged },
    { href: "/app/staff", label: t.nav.staff, icon: Users, show: isPrivileged },
  ].filter((i) => i.show);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#111214] pb-20 md:pb-0 md:flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden md:flex md:w-64 md:flex-col md:border-r md:border-[#E5E5E0] md:bg-white md:p-5">
        <Link href="/app" className="flex items-center gap-2.5 px-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#111214] text-white">
            <Sparkles className="h-4 w-4 text-[#2DD4BF]" />
          </span>
          <div>
            <p className="text-base font-bold leading-none">QARZ AI</p>
            <p className="mt-0.5 text-xs text-[#5C6068] truncate max-w-[150px]">
              {shopName}
            </p>
          </div>
        </Link>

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
            <span className="rounded-full bg-[#EFEFE9] px-2.5 py-0.5 text-xs font-semibold capitalize">
              {role === "owner" ? "Egasi" : role === "manager" ? "Boshqaruvchi" : "Sotuvchi"}
            </span>
            <div className="flex rounded-full border border-[#D4D4CD] p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => onLangChange("uz")}
                className={`rounded-full px-2 py-0.5 ${
                  lang === "uz" ? "bg-[#111214] text-white" : "text-[#5C6068]"
                }`}
              >
                UZ
              </button>
              <button
                type="button"
                onClick={() => onLangChange("ru")}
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
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#111214] text-white">
            <Sparkles className="h-3.5 w-3.5 text-[#2DD4BF]" />
          </span>
          <div>
            <p className="text-sm font-bold leading-none">{shopName}</p>
            <p className="text-[11px] text-[#5C6068]">
              {role === "owner" ? "Egasi" : role === "manager" ? "Boshqaruvchi" : "Sotuvchi"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-full border border-[#D4D4CD] p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => onLangChange("uz")}
              className={`rounded-full px-2 py-0.5 ${
                lang === "uz" ? "bg-[#111214] text-white" : "text-[#5C6068]"
              }`}
            >
              UZ
            </button>
            <button
              type="button"
              onClick={() => onLangChange("ru")}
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
      <nav className="no-print fixed bottom-0 left-0 right-0 z-20 flex items-center justify-around border-t border-[#E5E5E0] bg-white px-1 py-1.5 md:hidden">
        {navItems.slice(0, 5).map((item) => {
          const active =
            item.href === "/app"
              ? pathname === "/app"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-1 text-[11px] font-medium ${
                active ? "text-[#0F766E] font-semibold" : "text-[#5C6068]"
              }`}
            >
              <item.icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
