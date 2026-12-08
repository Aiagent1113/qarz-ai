"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, Wallet, AlertCircle } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { DebtModal } from "@/components/DebtModal";
import { PaymentModal } from "@/components/PaymentSmsModals";
import { formatMoney } from "@/lib/format";
import { Lang } from "@/lib/i18n";
import { safeFetchJson } from "@/lib/http";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface SupplierDebt {
  id: string;
  amountMinor: number;
  remainingMinor: number;
  currency: string;
  itemsNote: string | null;
  status: string;
  dueDate: string | null;
  customer: { name: string };
}

export default function SuppliersPage() {
  const [lang, setLang] = useState<Lang>("uz");
  const [entries, setEntries] = useState<SupplierDebt[]>([]);
  const [summary, setSummary] = useState({ totalUzs: 0, totalUsd: 0 });
  const [error, setError] = useState("");
  const [openAdd, setOpenAdd] = useState(false);
  const [payDebt, setPayDebt] = useState<{
    id: string;
    customerName: string;
    remainingMinor: number;
    currency: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    setError("");
    const res = await safeFetchJson<{
      entries?: SupplierDebt[];
      summary?: { totalUzs: number; totalUsd: number };
    }>("/api/debts?direction=payable");
    if (res.ok) {
      setEntries(res.data.entries || []);
      setSummary(res.data.summary || { totalUzs: 0, totalUsd: 0 });
    } else {
      setError(res.error || "Ma'lumotlarni yuklab bo'lmadi");
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <AppShell lang={lang} onLangChange={setLang}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h1 className="text-2xl font-bold">Yetkazib beruvchilarga qarzlarim</h1>
          <p className="text-xs text-muted-foreground">
            Do&apos;koningiz boshqalarga berishi kerak bo&apos;lgan qarzlar
          </p>
        </div>
        <Button
          type="button"
          onClick={() => setOpenAdd(true)}
          className="min-h-10 rounded-full px-4 text-xs font-semibold"
        >
          <Plus data-icon="inline-start" />
          Qo&apos;shish
        </Button>
      </div>

      {error && (
        <Alert variant="destructive" className="mt-4">
          <AlertCircle className="size-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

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

      <div className="mt-5 flex flex-col gap-3">
        {entries.map((e) => (
          <Card key={e.id} size="sm" className="rounded-2xl">
            <CardContent className="flex items-center justify-between pt-1">
              <div>
                <p className="font-bold">{e.customer.name}</p>
                <p className="text-xs text-muted-foreground">
                  {e.itemsNote || "Tovar partiyasi"}
                  {e.dueDate ? ` • Muddat: ${e.dueDate.slice(0, 10)}` : ""}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <p className="font-bold">{formatMoney(e.remainingMinor, e.currency)}</p>
                {e.status === "active" && (
                  <Button
                    type="button"
                    size="xs"
                    className="rounded-full"
                    onClick={() =>
                      setPayDebt({
                        id: e.id,
                        customerName: e.customer.name,
                        remainingMinor: e.remainingMinor,
                        currency: e.currency,
                      })
                    }
                  >
                    <Wallet data-icon="inline-start" />
                    To&apos;lash
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <DebtModal
        open={openAdd}
        direction="payable"
        onClose={() => setOpenAdd(false)}
        onSaved={loadData}
      />

      <PaymentModal
        debt={payDebt}
        onClose={() => setPayDebt(null)}
        onSaved={loadData}
      />
    </AppShell>
  );
}
