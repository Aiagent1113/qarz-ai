"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  MessageSquareText,
  Wallet,
  Star,
  Ban,
  Trash2,
  Pencil,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  Send,
  Copy,
} from "lucide-react";
import { AppShell, type MeSession } from "@/components/AppShell";
import { DebtModal, type EditableDebt } from "@/components/DebtModal";
import { PaymentModal, SmsReminderModal } from "@/components/PaymentSmsModals";
import { formatMoney } from "@/lib/format";
import { dict, Lang } from "@/lib/i18n";
import { safeFetchJson } from "@/lib/http";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";

interface DebtItem {
  id: string;
  amountMinor: number;
  paidMinor: number;
  remainingMinor: number;
  currency: "UZS" | "USD";
  dueDate: string | null;
  itemsNote: string | null;
  source: string;
  status: string;
  confirmationStatus: "pending" | "confirmed" | "disputed" | "not_required";
  disputeReason: string | null;
  minutesWaiting?: number;
  isStale5Min?: boolean;
  inviteUrl?: string | null;
  dueInfo: { kind: "paid" | "cancelled" | "overdue" | "upcoming" | "active"; daysDiff: number };
  customer: {
    id: string;
    name: string;
    phone: string | null;
    ratingScore: number;
  };
  createdBy: { id: string; fullName: string };
  installments?: Array<{
    id: string;
    sequenceNo: number;
    dueDate: string;
    amountMinor: number;
    paidMinor: number;
    status: string;
  }>;
}

export default function AppHomePage() {
  const router = useRouter();
  const [lang, setLang] = useState<Lang>("uz");
  const [me, setMe] = useState<MeSession | null>(null);
  const [entries, setEntries] = useState<DebtItem[]>([]);
  const [pendingEntries, setPendingEntries] = useState<DebtItem[]>([]);
  const [summary, setSummary] = useState({
    totalUzs: 0,
    totalUsd: 0,
    overdueCount: 0,
    upcomingCount: 0,
  });
  const [pendingSummary, setPendingSummary] = useState({
    count: 0,
    disputedCount: 0,
    totalUzs: 0,
    totalUsd: 0,
  });
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState("");

  const [debtModalOpen, setDebtModalOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<EditableDebt | null>(null);
  const [payDebt, setPayDebt] = useState<{
    id: string;
    customerName: string;
    remainingMinor: number;
    currency: string;
  } | null>(null);
  const [smsTarget, setSmsTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const t = dict[lang];

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const meRes = await safeFetchJson<MeSession>("/api/auth/me");
      if (!meRes.ok) {
        if (meRes.status === 401) {
          router.push("/login");
          return;
        }
        setActionMsg(meRes.error);
        return;
      }
      const meData = meRes.data;
      setMe(meData);
      if (meData.user?.language === "uz" || meData.user?.language === "ru") {
        setLang(meData.user.language);
      }

      if (!meData.shop) {
        router.replace("/app/my-debts");
        return;
      }

      const res = await safeFetchJson<{
        entries?: DebtItem[];
        pendingEntries?: DebtItem[];
        summary?: typeof summary;
        pendingSummary?: typeof pendingSummary;
      }>(`/api/debts?direction=receivable&filter=${filter}&q=${encodeURIComponent(q)}`);

      if (res.ok) {
        setEntries(res.data.entries || []);
        setPendingEntries(res.data.pendingEntries || []);
        setSummary(
          res.data.summary || { totalUzs: 0, totalUsd: 0, overdueCount: 0, upcomingCount: 0 }
        );
        setPendingSummary(
          res.data.pendingSummary || { count: 0, disputedCount: 0, totalUzs: 0, totalUsd: 0 }
        );
      } else {
        setActionMsg(res.error);
      }
    } finally {
      setLoading(false);
    }
  }, [filter, q, router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCancel(id: string) {
    if (!confirm("Ushbu qarzni bekor qilasizmi? (Tarixda saqlanib qoladi)")) return;
    const res = await safeFetchJson(`/api/debts/${id}/cancel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "Do'kon tomonidan bekor qilindi" }),
    });
    if (res.ok) loadData();
    else setActionMsg(res.error || "Xatolik");
  }

  async function handleHardDelete(id: string) {
    if (!confirm("Sinov/xato qarzni bazadan BUTUNLAY o'chirasizmi? Bu amalni ortga qaytarib bo'lmaydi.")) {
      return;
    }
    const res = await safeFetchJson(`/api/debts/${id}`, { method: "DELETE" });
    if (res.ok) {
      setActionMsg("Qarz butunlay o'chirildi.");
      loadData();
    } else {
      setActionMsg(res.error || "O'chirishda xatolik");
    }
  }

  async function handleActivateWithoutConfirm(id: string) {
    const res = await safeFetchJson(`/api/debts/${id}/activate-without-confirm`, {
      method: "POST",
    });
    if (res.ok) {
      setActionMsg("Qarz asosiy ro'yxatga qo'shildi.");
      loadData();
    } else {
      setActionMsg(res.error || "Xatolik");
    }
  }

  async function handleResendConfirmation(id: string) {
    const res = await safeFetchJson<{ sentTelegram?: boolean }>(
      `/api/debts/${id}/resend-confirmation`,
      { method: "POST" }
    );
    if (res.ok) {
      setActionMsg(
        res.data.sentTelegram
          ? "Mijozning Telegram botiga qayta tasdiqlash xabari yuborildi."
          : "Tasdiqlash taymeri yangilandi. Mijozga taklif havolasini yuboring."
      );
      loadData();
    } else {
      setActionMsg(res.error || "Xatolik");
    }
  }

  const role = me?.role || "customer";
  const isPrivileged = role === "owner" || role === "manager";

  return (
    <AppShell sessionData={me} lang={lang} onLangChange={setLang}>
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h1 className="text-2xl font-bold">{t.nav.ledger}</h1>
          <p className="text-xs text-muted-foreground">
            Tasdiqlangan qarzlar asosiy balansda, kutilayotganlari alohida bo&apos;limda
          </p>
        </div>

        <Button
          type="button"
          onClick={() => {
            setEditingDebt(null);
            setDebtModalOpen(true);
          }}
          className="hidden min-h-10 rounded-full px-5 text-xs font-semibold sm:inline-flex"
        >
          <Plus data-icon="inline-start" />
          {t.actions.manualAdd}
        </Button>
      </div>

      {actionMsg && (
        <Alert className="mt-4 border-primary/30 bg-accent/40">
          <AlertDescription className="flex items-center justify-between gap-2 text-xs font-semibold text-foreground">
            <span>{actionMsg}</span>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => setActionMsg("")}
            >
              Yopish
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Summary KPIs */}
      <div className="mt-5 grid grid-cols-3 gap-2.5 sm:gap-4">
        <Card size="sm" className="rounded-2xl">
          <CardHeader className="pb-1">
            <CardTitle className="text-[11px] font-semibold uppercase text-muted-foreground">
              So&apos;mda qarz
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-base font-bold sm:text-xl">
              {formatMoney(summary.totalUzs, "UZS")}
            </p>
          </CardContent>
        </Card>
        <Card size="sm" className="rounded-2xl">
          <CardHeader className="pb-1">
            <CardTitle className="text-[11px] font-semibold uppercase text-muted-foreground">
              Dollarda qarz
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-base font-bold sm:text-xl">
              {formatMoney(summary.totalUsd, "USD")}
            </p>
          </CardContent>
        </Card>
        <Card size="sm" className="rounded-2xl border-destructive/30 bg-destructive/10">
          <CardHeader className="pb-1">
            <CardTitle className="text-[11px] font-semibold uppercase text-destructive">
              Kechikkanlar
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-base font-bold text-destructive sm:text-xl">
              {summary.overdueCount} ta
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Pending / Disputed Confirmation Section */}
      {pendingEntries.length > 0 && (
        <Card className="mt-6 rounded-2xl border-border bg-muted/40 shadow-none">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <div className="flex flex-col gap-1">
              <CardTitle className="flex items-center gap-2 text-base font-bold">
                <Clock className="size-4 text-info" />
                Tasdiqlanishi kutilmoqda ({pendingSummary.count} ta)
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Bu qarzlar mijoz tasdiqlamaguncha asosiy balansga qo&apos;shilmaydi va to&apos;lov bloklangan.
              </p>
            </div>
            <Badge variant="outline">
              {formatMoney(pendingSummary.totalUzs, "UZS")}
              {pendingSummary.totalUsd > 0 ? ` / ${formatMoney(pendingSummary.totalUsd, "USD")}` : ""}
            </Badge>
          </CardHeader>

          <CardContent className="flex flex-col gap-3">
            {pendingEntries.map((entry) => (
              <Card key={entry.id} size="sm" className="rounded-xl shadow-none">
                <CardContent className="flex flex-col gap-3 pt-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold">{entry.customer.name}</span>
                        {entry.confirmationStatus === "disputed" ? (
                          <Badge variant="destructive" className="gap-1">
                            <XCircle className="size-3" />
                            Mijoz rad etdi
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="border-info/30 text-info">
                            Kutilmoqda ({entry.minutesWaiting || 0} daq)
                          </Badge>
                        )}
                      </div>
                      {entry.disputeReason && (
                        <p className="text-xs font-medium text-destructive">
                          Sabab: {entry.disputeReason}
                        </p>
                      )}
                      {entry.itemsNote && (
                        <p className="text-xs text-muted-foreground">{entry.itemsNote}</p>
                      )}
                      <p className="text-[11px] text-muted-foreground">
                        To&apos;lov vaqtincha bloklangan • Yozdi: {entry.createdBy.fullName}
                      </p>
                    </div>
                    <p className="text-base font-bold text-primary">
                      {formatMoney(entry.amountMinor, entry.currency)}
                    </p>
                  </div>

                  {entry.isStale5Min && (
                    <Alert className="border-chart-3/50 bg-chart-3/10">
                      <AlertTriangle className="size-4" />
                      <AlertDescription className="flex flex-col gap-2.5 text-xs">
                        <span className="font-bold text-foreground">
                          Shu qarz 5+ daqiqadan beri tasdiqlanmadi. Nima qilishni istaysiz?
                        </span>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            size="xs"
                            className="rounded-full"
                            onClick={() => handleActivateWithoutConfirm(entry.id)}
                          >
                            <CheckCircle2 data-icon="inline-start" />
                            Qarz ro&apos;yxatiga qo&apos;shish
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            className="rounded-full"
                            onClick={() => handleResendConfirmation(entry.id)}
                          >
                            <Send data-icon="inline-start" />
                            Mijozga yana eslatma yuborish
                          </Button>
                        </div>
                      </AlertDescription>
                    </Alert>
                  )}

                  <Separator />

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      className="rounded-full"
                      onClick={() => {
                        setEditingDebt({
                          id: entry.id,
                          customerName: entry.customer.name,
                          phone: entry.customer.phone || "",
                          amountMinor: entry.amountMinor,
                          currency: entry.currency,
                          dueDate: entry.dueDate ? entry.dueDate.slice(0, 10) : "",
                          itemsNote: entry.itemsNote || "",
                          installmentCount: entry.installments?.length || 1,
                        });
                        setDebtModalOpen(true);
                      }}
                    >
                      <Pencil data-icon="inline-start" />
                      Tahrirlash va qayta yuborish
                    </Button>

                    {!entry.isStale5Min && (
                      <Button
                        type="button"
                        size="xs"
                        variant="secondary"
                        className="rounded-full"
                        onClick={() => handleActivateWithoutConfirm(entry.id)}
                      >
                        <CheckCircle2 data-icon="inline-start" />
                        Ro&apos;yxatga qo&apos;shish
                      </Button>
                    )}

                    {entry.inviteUrl && (
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        className="rounded-full"
                        onClick={() => {
                          navigator.clipboard.writeText(entry.inviteUrl!);
                          setActionMsg("Taklif havolasi nusxalandi.");
                        }}
                      >
                        <Copy data-icon="inline-start" />
                        Taklif havolasi
                      </Button>
                    )}

                    {(isPrivileged || entry.createdBy.id === me?.user.id) && (
                      <Button
                        type="button"
                        size="xs"
                        variant="destructive"
                        className="ml-auto rounded-full"
                        onClick={() => handleHardDelete(entry.id)}
                      >
                        <Trash2 data-icon="inline-start" />
                        Butunlay o&apos;chirish
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Search & Filter Tabs */}
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {(
            [
              ["all", t.filters.all],
              ["debtors", t.filters.debtors],
              ["overdue", t.filters.overdue],
              ["upcoming", t.filters.upcoming],
            ] as const
          ).map(([k, label]) => (
            <Button
              key={k}
              type="button"
              size="sm"
              variant={filter === k ? "default" : "outline"}
              onClick={() => setFilter(k)}
              className="rounded-full whitespace-nowrap"
            >
              {label}
            </Button>
          ))}
        </div>

        <div className="relative flex items-center sm:w-64">
          <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
          <Input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Mijoz ismi yoki telefon..."
            className="min-h-10 rounded-full pl-9 text-xs"
          />
        </div>
      </div>

      {/* Main Debt List */}
      <div className="mt-4 flex flex-col gap-3">
        {loading ? (
          <Card className="rounded-2xl p-8 text-center text-sm text-muted-foreground">
            Yuklanmoqda...
          </Card>
        ) : entries.length === 0 ? (
          <Card className="rounded-2xl p-10 text-center">
            <p className="text-sm font-semibold">Asosiy ro&apos;yxatda qarzlar yo&apos;q</p>
            <p className="mt-1 text-xs text-muted-foreground">
              «Qarz qo&apos;shish» tugmasini bosib yangi qarz kiriting.
            </p>
          </Card>
        ) : (
          entries.map((entry) => {
            const st = entry.dueInfo;
            const canHardDelete =
              isPrivileged ||
              (role === "seller" &&
                entry.createdBy.id === me?.user.id &&
                entry.confirmationStatus !== "confirmed" &&
                entry.paidMinor === 0);

            return (
              <Card key={entry.id} size="sm" className="rounded-2xl transition hover:border-ring/50">
                <CardContent className="flex flex-col gap-3 pt-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/app/customers/${entry.customer.id}`}
                          className="text-base font-bold hover:underline"
                        >
                          {entry.customer.name}
                        </Link>
                        <Badge variant="secondary" className="gap-1">
                          <Star className="size-3 fill-current text-chart-3" />
                          {entry.customer.ratingScore}/5
                        </Badge>
                        {entry.confirmationStatus === "confirmed" && (
                          <Badge variant="outline" className="gap-1 border-success/40 text-success">
                            <CheckCircle2 className="size-3" />
                            Mijoz tasdiqlagan
                          </Badge>
                        )}
                        {st.kind === "overdue" && (
                          <Badge variant="destructive">
                            {t.status.overdueDays(st.daysDiff)}
                          </Badge>
                        )}
                        {st.kind === "upcoming" && (
                          <Badge variant="outline">
                            {st.daysDiff === 0
                              ? t.status.today
                              : st.daysDiff === 1
                              ? t.status.tomorrow
                              : t.status.daysLeft(st.daysDiff)}
                          </Badge>
                        )}
                        {st.kind === "paid" && (
                          <Badge variant="secondary" className="text-primary">
                            {t.status.paid}
                          </Badge>
                        )}
                        {st.kind === "cancelled" && (
                          <Badge variant="outline" className="line-through">
                            {t.status.cancelled}
                          </Badge>
                        )}
                      </div>
                      {entry.itemsNote && (
                        <p className="text-xs text-muted-foreground">{entry.itemsNote}</p>
                      )}
                      {entry.installments && entry.installments.length > 1 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {entry.installments.map((inst) => (
                            <Badge
                              key={inst.id}
                              variant={inst.status === "paid" ? "default" : "secondary"}
                              className="text-[10px]"
                            >
                              {inst.sequenceNo}-oy: {inst.dueDate.slice(5, 10)}
                            </Badge>
                          ))}
                        </div>
                      )}
                      <p className="text-[11px] text-muted-foreground">
                        Yozdi: {entry.createdBy.fullName}
                        {entry.dueDate ? ` • Muddat: ${entry.dueDate.slice(0, 10)}` : ""}
                      </p>
                    </div>

                    <div className="text-right">
                      <p
                        className={cn(
                          "text-base font-bold sm:text-lg",
                          st.kind === "overdue" && "text-destructive",
                          st.kind === "cancelled" && "text-muted-foreground line-through"
                        )}
                      >
                        {formatMoney(entry.remainingMinor, entry.currency)}
                      </p>
                      {entry.paidMinor > 0 && entry.status === "active" && (
                        <p className="text-[11px] text-primary">
                          Jami: {formatMoney(entry.amountMinor, entry.currency)}
                        </p>
                      )}
                    </div>
                  </div>

                  {entry.status === "active" && (
                    <>
                      <Separator />
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          size="xs"
                          className="rounded-full"
                          onClick={() =>
                            setPayDebt({
                              id: entry.id,
                              customerName: entry.customer.name,
                              remainingMinor: entry.remainingMinor,
                              currency: entry.currency,
                            })
                          }
                        >
                          <Wallet data-icon="inline-start" />
                          {t.actions.pay}
                        </Button>

                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          className="rounded-full"
                          onClick={() =>
                            setSmsTarget({
                              id: entry.customer.id,
                              name: entry.customer.name,
                            })
                          }
                        >
                          <MessageSquareText data-icon="inline-start" />
                          {t.actions.sms}
                        </Button>

                        <div className="ml-auto flex items-center gap-1">
                          {isPrivileged && (
                            <Button
                              type="button"
                              size="xs"
                              variant="ghost"
                              className="rounded-full"
                              onClick={() => handleCancel(entry.id)}
                            >
                              <Ban data-icon="inline-start" />
                              {t.actions.cancel}
                            </Button>
                          )}
                          {canHardDelete && (
                            <Button
                              type="button"
                              size="xs"
                              variant="destructive"
                              className="rounded-full"
                              onClick={() => handleHardDelete(entry.id)}
                            >
                              <Trash2 data-icon="inline-start" />
                              {t.actions.deleteHard}
                            </Button>
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Mobile Floating Action Button */}
      <div className="no-print fixed right-4 bottom-20 z-30 sm:hidden">
        <Button
          type="button"
          size="icon-lg"
          onClick={() => {
            setEditingDebt(null);
            setDebtModalOpen(true);
          }}
          aria-label="Qarz qo'shish"
          className="size-14 rounded-full shadow-lg"
        >
          <Plus className="size-6" />
        </Button>
      </div>

      <DebtModal
        open={debtModalOpen}
        editingDebt={editingDebt}
        onClose={() => {
          setDebtModalOpen(false);
          setEditingDebt(null);
        }}
        onSaved={loadData}
      />

      <PaymentModal
        debt={payDebt}
        onClose={() => setPayDebt(null)}
        onSaved={loadData}
      />

      <SmsReminderModal
        customerId={smsTarget?.id || null}
        customerName={smsTarget?.name || ""}
        onClose={() => setSmsTarget(null)}
      />
    </AppShell>
  );
}
