"use client";

import { useState, useEffect, useCallback } from "react";
import { UserPlus, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Lang } from "@/lib/i18n";

export default function StaffPage() {
  const [lang, setLang] = useState<Lang>("uz");
  const [members, setMembers] = useState<
    Array<{
      id: string;
      role: string;
      user: { fullName: string; phone: string };
    }>
  >([]);
  const [logs, setLogs] = useState<
    Array<{
      id: string;
      action: string;
      createdAt: string;
      actor: { fullName: string };
    }>
  >([]);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<"seller" | "manager">("seller");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/staff");
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || "Ruxsat yo'q");
      return;
    }
    setMembers(d.members || []);
    setLogs(d.logs || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function addStaff(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName, phone, role }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || "Xatolik");
      return;
    }
    setFullName("");
    setPhone("");
    load();
  }

  return (
    <AppShell lang={lang} onLangChange={setLang}>
      <h1 className="text-2xl font-bold">Xodimlar va Nazorat</h1>
      <p className="mt-1 text-xs text-[#5C6068]">
        Sotuvchi qarz yozadi, to&apos;lov oladi va hisobot ko&apos;radi; qarzni
        bekor qilish va xodimlarni boshqarish esa faqat Egasi va Boshqaruvchida.
      </p>

      {/* Trial Banner */}
      <div className="mt-4 flex items-center justify-between rounded-2xl border border-[#0F766E]/30 bg-[#0F766E]/10 p-4">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-[#0F766E]" />
          <div>
            <p className="text-sm font-bold">30 kunlik bepul sinov faol</p>
            <p className="text-xs text-[#4B4E54]">
              Barcha AI va eksport imkoniyatlari ochiq (247 000 so&apos;m / yil)
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-2xl bg-[#FEE2E2] p-3.5 text-sm font-medium text-[#991B1B]">
          {error}
        </div>
      )}

      <form
        onSubmit={addStaff}
        className="mt-5 grid gap-2.5 rounded-2xl border border-[#E5E5E0] bg-white p-4 sm:grid-cols-4"
      >
        <input
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Xodim ismi"
          className="rounded-xl border border-[#D4D4CD] px-3 py-2 text-sm"
        />
        <input
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="+998 90 ..."
          className="rounded-xl border border-[#D4D4CD] px-3 py-2 text-sm"
        />
        <select
          value={role}
          onChange={(e) =>
            setRole(e.target.value === "manager" ? "manager" : "seller")
          }
          className="rounded-xl border border-[#D4D4CD] bg-white px-3 py-2 text-sm"
        >
          <option value="seller">Sotuvchi</option>
          <option value="manager">Boshqaruvchi</option>
        </select>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#111214] px-4 py-2 text-sm font-semibold text-white"
        >
          <UserPlus className="h-4 w-4" />
          Qo&apos;shish
        </button>
      </form>

      <div className="mt-5 space-y-2.5">
        {members.map((m) => (
          <div
            key={m.id}
            className="flex items-center justify-between rounded-2xl border border-[#E5E5E0] bg-white p-4"
          >
            <div>
              <p className="font-bold">{m.user.fullName}</p>
              <p className="text-xs text-[#5C6068]">{m.user.phone}</p>
            </div>
            <span className="rounded-full bg-[#EFEFE9] px-3 py-1 text-xs font-semibold capitalize">
              {m.role}
            </span>
          </div>
        ))}
      </div>

      <h2 className="mt-7 text-lg font-bold">So&apos;nggi amallar (Audit Log)</h2>
      <div className="mt-3 space-y-2">
        {logs.map((l) => (
          <div
            key={l.id}
            className="flex items-center justify-between rounded-xl border border-[#E5E5E0] bg-white px-4 py-2.5 text-xs"
          >
            <span>
              <b>{l.actor.fullName}</b> — {l.action}
            </span>
            <span className="text-[#5C6068]">
              {l.createdAt.slice(0, 16).replace("T", " ")}
            </span>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
