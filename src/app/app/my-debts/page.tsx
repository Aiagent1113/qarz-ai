"use client";

import { useState, useEffect, useCallback } from "react";
import { CheckCircle2, XCircle, Bell, Store, Clock } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { formatMoney } from "@/lib/format";
import { Lang } from "@/lib/i18n";
import { safeFetchJson } from "@/lib/http";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";

interface CustomerDebtRow {
  id: string;
  amountMinor: number;
  paidMinor: number;
  remainingMinor: number;
  currency: string;
  dueDate: string | null;
  itemsNote: string | null;
  status: string;
  confirmationStatus: string;
  disputeReason: string | null;
  shop: { id: string; name: string };
  payments: Array<{ id: string; amountMinor: number; currency: string; createdAt: string }>;
}

interface NotificationRow {
  id: string;
  type: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export default function MyDebtsPage() {
  const [lang, setLang] = useState<Lang>("uz");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<CustomerDebtRow[]>([]);
  const [disputed, setDisputed] = useState<CustomerDebtRow[]>([]);
  const [active, setActive] = useState<CustomerDebtRow[]>([]);
  const [paid, setPaid] = useState<CustomerDebtRow[]>([]);
  const [summary, setSummary] = useState({ totalUzs: 0, totalUsd: 0 });
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [disputeTargetId, setDisputeTargetId] = useState<string | null>(null);
  const [disputeReason, setDisputeReason] = useState("");
  const [feedback, setFeedback] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [debtsRes, notifRes] = await Promise.all([
        safeFetchJson<{
          pending?: CustomerDebtRow[];
          disputed?: CustomerDebtRow[];
          active?: CustomerDebtRow[];
          paid?: CustomerDebtRow[];
          summary?: { totalUzs: number; totalUsd: number };
        }>("/api/my-debts"),
        safeFetchJson<{ notifications?: NotificationRow[] }>("/api/notifications"),
      ]);
      if (debtsRes.ok) {
        setPending(debtsRes.data.pending || []);
        setDisputed(debtsRes.data.disputed || []);
        setActive(debtsRes.data.active || []);
        setPaid(debtsRes.data.paid || []);
        setSummary(debtsRes.data.summary || { totalUzs: 0, totalUsd: 0 });
      } else {
        setFeedback(debtsRes.error || "Qarzlarni yuklab bo'lmadi");
      }
      if (notifRes.ok) {
        setNotifications((notifRes.data.notifications || []).slice(0, 5));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleConfirm(id: string) {
    const res = await safeFetchJson(`/api/my-debts/${id}/confirm`, { method: "POST" });
    if (res.ok) {
      setFeedback("Qarz tasdiqlandi va asosiy ro'yxatingizga qo'shildi.");
      load();
    } else {
      setFeedback(res.error || "Xatolik");
    }
  }

  async function handleDispute(e: React.FormEvent) {
    e.preventDefault();
    if (!disputeTargetId) return;
    const res = await safeFetchJson(`/api/my-debts/${disputeTargetId}/dispute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: disputeReason }),
    });
    if (res.ok) {
      setDisputeTargetId(null);
      setDisputeReason("");
      setFeedback("Rad etish sababi do'konga yuborildi.");
      load();
    } else {
      setFeedback(res.error || "Xatolik");
    }
  }

  return (
    <AppShell lang={lang} onLangChange={setLang}>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">Mening qarzlarim</h1>
        <p className="text-xs text-muted-foreground">
          Barcha do&apos;konlardagi qarzlar, to&apos;lovlar tarixi va eslatmalar
        </p>
      </div>

      {feedback && (
        <Alert className="mt-4 border-primary/30 bg-accent/40">
          <AlertDescription className="flex items-center justify-between gap-2 text-xs font-semibold text-foreground">
            <span>{feedback}</span>
            <Button type="button" variant="ghost" size="xs" onClick={() => setFeedback("")}>
              Yopish
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Totals */}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Card size="sm" className="rounded-2xl">
          <CardHeader className="pb-1">
            <CardTitle className="text-xs text-muted-foreground">Jami qarzim (So&apos;m)</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold">{formatMoney(summary.totalUzs, "UZS")}</p>
          </CardContent>
        </Card>
        <Card size="sm" className="rounded-2xl">
          <CardHeader className="pb-1">
            <CardTitle className="text-xs text-muted-foreground">Jami qarzim (Dollar)</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold">{formatMoney(summary.totalUsd, "USD")}</p>
          </CardContent>
        </Card>
      </div>

      {/* In-app Reminders / Notifications */}
      {notifications.length > 0 && (
        <Card className="mt-5 rounded-2xl border-primary/25 bg-accent/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5 text-xs font-bold uppercase text-primary">
              <Bell className="size-3.5" />
              So&apos;nggi eslatmalar va xabarlar
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {notifications.map((n) => (
              <div key={n.id} className="rounded-xl border border-border bg-card p-3 text-xs">
                <p className="font-bold">{n.title}</p>
                <p className="mt-0.5 text-muted-foreground">{n.body}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Pending Customer Confirmations */}
      {pending.length > 0 && (
        <Card className="mt-6 rounded-3xl border-chart-3/40 bg-chart-3/10">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-bold">
              <Clock className="size-4 text-info" />
              Tasdiqlashingiz kutilmoqda ({pending.length} ta)
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Do&apos;kon yozgan qarz summasi to&apos;g&apos;ri bo&apos;lsa tasdiqlang, xato bo&apos;lsa rad eting.
            </p>
          </CardHeader>

          <CardContent className="flex flex-col gap-3">
            {pending.map((item) => (
              <Card key={item.id} size="sm" className="rounded-2xl">
                <CardContent className="flex flex-col gap-3 pt-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <p className="flex items-center gap-1.5 text-sm font-bold">
                        <Store className="size-4 text-primary" />
                        {item.shop.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.itemsNote || "Qarz yozuvi"}
                        {item.dueDate ? ` • Muddat: ${item.dueDate.slice(0, 10)}` : ""}
                      </p>
                    </div>
                    <p className="text-base font-bold">
                      {formatMoney(item.amountMinor, item.currency)}
                    </p>
                  </div>

                  {disputeTargetId === item.id ? (
                    <form onSubmit={handleDispute} className="flex flex-col gap-2">
                      <Input
                        type="text"
                        required
                        value={disputeReason}
                        onChange={(e) => setDisputeReason(e.target.value)}
                        placeholder="Nima xato? Masalan: summa 450 000 edi"
                        className="min-h-9 text-xs"
                      />
                      <div className="flex gap-2">
                        <Button
                          type="submit"
                          size="xs"
                          variant="destructive"
                          className="rounded-full px-4"
                        >
                          Rad etishni yuborish
                        </Button>
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          className="rounded-full px-4"
                          onClick={() => setDisputeTargetId(null)}
                        >
                          Bekor qilish
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="xs"
                        className="rounded-full px-4"
                        onClick={() => handleConfirm(item.id)}
                      >
                        <CheckCircle2 data-icon="inline-start" />
                        Tasdiqlayman
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        variant="destructive"
                        className="rounded-full px-4"
                        onClick={() => setDisputeTargetId(item.id)}
                      >
                        <XCircle data-icon="inline-start" />
                        Rad etish
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Disputed */}
      {disputed.length > 0 && (
        <section className="mt-5 flex flex-col gap-2">
          <h2 className="text-sm font-bold text-destructive">Rad etilganlar (tahrir kutilmoqda)</h2>
          {disputed.map((d) => (
            <Card key={d.id} size="sm" className="rounded-2xl border-destructive/30">
              <CardContent className="flex flex-col gap-1 pt-1 text-xs">
                <div className="flex justify-between font-bold">
                  <span>{d.shop.name}</span>
                  <span>{formatMoney(d.amountMinor, d.currency)}</span>
                </div>
                <p className="text-destructive">Sabab: {d.disputeReason}</p>
              </CardContent>
            </Card>
          ))}
        </section>
      )}

      {/* Confirmed Active Debts */}
      <section className="mt-6 flex flex-col gap-3">
        <h2 className="text-base font-bold">Tasdiqlangan qarzlar</h2>
        {loading ? (
          <Card className="rounded-2xl p-8 text-center text-sm text-muted-foreground">
            Yuklanmoqda...
          </Card>
        ) : active.length === 0 ? (
          <Card className="rounded-2xl p-8 text-center text-sm text-muted-foreground">
            Sizda hozircha tasdiqlangan faol qarz yo&apos;q.
          </Card>
        ) : (
          active.map((d) => (
            <Card key={d.id} size="sm" className="rounded-2xl">
              <CardContent className="flex flex-col gap-2.5 pt-1">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold">{d.shop.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {d.itemsNote || "Nasiya"}
                      {d.dueDate ? ` • Muddat: ${d.dueDate.slice(0, 10)}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-base font-bold">
                      {formatMoney(d.remainingMinor, d.currency)}
                    </p>
                    {d.paidMinor > 0 && (
                      <p className="text-[11px] text-primary">
                        To&apos;langan: {formatMoney(d.paidMinor, d.currency)}
                      </p>
                    )}
                  </div>
                </div>
                {d.payments && d.payments.length > 0 && (
                  <>
                    <Separator />
                    <div className="flex flex-col gap-1 text-[11px] text-muted-foreground">
                      {d.payments.map((p) => (
                        <div key={p.id} className="flex justify-between">
                          <span>To&apos;lov • {p.createdAt.slice(0, 10)}</span>
                          <span className="font-semibold text-primary">
                            +{formatMoney(p.amountMinor, p.currency)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </section>

      {paid.length > 0 && (
        <section className="mt-6 flex flex-col gap-2">
          <h2 className="text-sm font-bold text-muted-foreground">Yopilgan qarzlar ({paid.length})</h2>
          {paid.map((d) => (
            <Card key={d.id} size="sm" className="rounded-2xl">
              <CardContent className="flex items-center justify-between pt-1 text-xs">
                <span>
                  <b>{d.shop.name}</b> • {d.itemsNote || "Qarz"}
                </span>
                <Badge variant="outline" className="gap-1 border-success/40 text-success">
                  <CheckCircle2 className="size-3" />
                  {formatMoney(d.amountMinor, d.currency)}
                </Badge>
              </CardContent>
            </Card>
          ))}
        </section>
      )}
    </AppShell>
  );
}
