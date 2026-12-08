"use client";

import { useState, useEffect, useCallback } from "react";
import { UserPlus, ShieldCheck, AlertCircle } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Lang } from "@/lib/i18n";
import { safeFetchJson } from "@/lib/http";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const ROLE_ITEMS = [
  { value: "seller", label: "Sotuvchi" },
  { value: "manager", label: "Boshqaruvchi" },
];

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
    const res = await safeFetchJson<{
      members?: typeof members;
      logs?: typeof logs;
    }>("/api/staff");
    if (!res.ok) {
      setError(res.error || "Ruxsat yo'q");
      return;
    }
    setMembers(res.data.members || []);
    setLogs(res.data.logs || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function addStaff(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await safeFetchJson("/api/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName, phone, role }),
    });
    if (!res.ok) {
      setError(res.error || "Xatolik");
      return;
    }
    setFullName("");
    setPhone("");
    load();
  }

  return (
    <AppShell lang={lang} onLangChange={setLang}>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">Xodimlar va Nazorat</h1>
        <p className="text-xs text-muted-foreground">
          Sotuvchi qarz yozadi, to&apos;lov oladi va hisobot ko&apos;radi; qarzni
          bekor qilish va xodimlarni boshqarish esa faqat Egasi va Boshqaruvchida.
        </p>
      </div>

      {/* Trial Banner */}
      <Alert className="mt-4 border-primary/30 bg-accent/40">
        <ShieldCheck className="size-5 text-primary" />
        <AlertDescription className="flex flex-col gap-0.5">
          <span className="text-sm font-bold text-foreground">
            30 kunlik bepul sinov faol
          </span>
          <span className="text-xs text-muted-foreground">
            Barcha AI va eksport imkoniyatlari ochiq (247 000 so&apos;m / yil)
          </span>
        </AlertDescription>
      </Alert>

      {error && (
        <Alert variant="destructive" className="mt-4">
          <AlertCircle className="size-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card className="mt-5 rounded-2xl">
        <CardContent className="pt-4">
          <form onSubmit={addStaff} className="grid gap-2.5 sm:grid-cols-4">
            <Input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Xodim ismi"
              className="min-h-10"
            />
            <Input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+998 90 ..."
              className="min-h-10"
            />
            <Select
              items={ROLE_ITEMS}
              value={role}
              onValueChange={(val) =>
                setRole(val === "manager" ? "manager" : "seller")
              }
            >
              <SelectTrigger className="min-h-10 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {ROLE_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <Button type="submit" className="min-h-10 rounded-full font-semibold">
              <UserPlus data-icon="inline-start" />
              Qo&apos;shish
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="mt-5 flex flex-col gap-2.5">
        {members.map((m) => (
          <Card key={m.id} size="sm" className="rounded-2xl">
            <CardContent className="flex items-center justify-between pt-1">
              <div>
                <p className="font-bold">{m.user.fullName}</p>
                <p className="text-xs text-muted-foreground">{m.user.phone}</p>
              </div>
              <Badge variant="secondary" className="capitalize">
                {m.role}
              </Badge>
            </CardContent>
          </Card>
        ))}
      </div>

      <h2 className="mt-7 text-lg font-bold">So&apos;nggi amallar (Audit Log)</h2>
      <div className="mt-3 flex flex-col gap-2">
        {logs.map((l) => (
          <Card key={l.id} size="sm" className="rounded-xl">
            <CardContent className="flex items-center justify-between pt-1 text-xs">
              <span>
                <b>{l.actor.fullName}</b> — {l.action}
              </span>
              <span className="text-muted-foreground">
                {l.createdAt.slice(0, 16).replace("T", " ")}
              </span>
            </CardContent>
          </Card>
        ))}
      </div>
    </AppShell>
  );
}
