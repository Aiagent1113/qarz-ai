"use client";

import { useState, useEffect } from "react";
import { FileSpreadsheet, Printer, AlertCircle } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { formatMoney } from "@/lib/format";
import { Lang } from "@/lib/i18n";
import { safeFetchJson } from "@/lib/http";
import { cn } from "cn";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface ReportEntry {
  id: string;
  direction: string;
  amountMinor: number;
  paidMinor: number;
  currency: string;
  status: string;
  confirmationStatus: string;
  dueDate: string | null;
  createdAt: string;
  customer: { name: string };
}

interface Forecast {
  confirmedTotalUzs: number;
  confirmedTotalUsd: number;
  pendingCount: number;
  pendingUzs: number;
  overdueUzs: number;
  todayUzs: number;
  next7DaysUzs: number;
  next30DaysUzs: number;
  topDebtors: Array<{ name: string; uzs: number; usd: number }>;
}

export default function ReportsPage() {
  const [lang, setLang] = useState<Lang>("uz");
  const [entries, setEntries] = useState<ReportEntry[]>([]);
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    safeFetchJson<{ entries?: ReportEntry[]; forecast?: Forecast | null }>(
      "/api/reports/export"
    ).then((res) => {
      if (!res.ok) {
        setError(res.error || "Ruxsat yo'q");
        return;
      }
      setEntries(res.data.entries || []);
      setForecast(res.data.forecast || null);
    });
  }, []);

  return (
    <AppShell lang={lang} onLangChange={setLang}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h1 className="text-2xl font-bold">Hisobotlar va Qaytish prognozi</h1>
          <p className="text-xs text-muted-foreground">
            Tasdiqlangan qarzlar tahlili, Excel (CSV) va PDF eksport
          </p>
        </div>

        <div className="no-print flex gap-2">
          <a
            href="/api/reports/export?format=csv"
            className={cn(
              buttonVariants({ variant: "default" }),
              "min-h-10 rounded-full px-4 text-xs font-semibold"
            )}
          >
            <FileSpreadsheet data-icon="inline-start" />
            Excel (CSV)
          </a>
          <Button
            type="button"
            variant="outline"
            onClick={() => window.print()}
            className="min-h-10 rounded-full px-4 text-xs font-semibold"
          >
            <Printer data-icon="inline-start" />
            PDF chop etish
          </Button>
        </div>
      </div>

      {forecast && (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Card size="sm" className="rounded-2xl border-destructive/30 bg-destructive/10">
            <CardHeader className="pb-1">
              <CardTitle className="text-[11px] font-semibold uppercase text-destructive">
                Muddati o&apos;tgan
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-base font-bold text-destructive">
                {formatMoney(forecast.overdueUzs, "UZS")}
              </p>
            </CardContent>
          </Card>
          <Card size="sm" className="rounded-2xl border-chart-3/40 bg-chart-3/10">
            <CardHeader className="pb-1">
              <CardTitle className="text-[11px] font-semibold uppercase text-muted-foreground">
                Bugun qaytadi
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-base font-bold">
                {formatMoney(forecast.todayUzs, "UZS")}
              </p>
            </CardContent>
          </Card>
          <Card size="sm" className="rounded-2xl">
            <CardHeader className="pb-1">
              <CardTitle className="text-[11px] font-semibold uppercase text-muted-foreground">
                7 kun ichida
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-base font-bold">
                {formatMoney(forecast.next7DaysUzs, "UZS")}
              </p>
            </CardContent>
          </Card>
          <Card size="sm" className="rounded-2xl">
            <CardHeader className="pb-1">
              <CardTitle className="text-[11px] font-semibold uppercase text-muted-foreground">
                30 kun ichida
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-base font-bold">
                {formatMoney(forecast.next30DaysUzs, "UZS")}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {error ? (
        <Alert variant="destructive" className="mt-5">
          <AlertCircle className="size-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : (
        <Card className="mt-5 overflow-hidden rounded-2xl">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mijoz / Ta&apos;minotchi</TableHead>
                <TableHead>Turi</TableHead>
                <TableHead>Summa</TableHead>
                <TableHead>To&apos;langan</TableHead>
                <TableHead>Muddat</TableHead>
                <TableHead>Holat</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="font-semibold">{e.customer.name}</TableCell>
                  <TableCell>
                    {e.direction === "payable" ? "Ta'minotchi" : "Mijoz"}
                  </TableCell>
                  <TableCell className="font-semibold">
                    {formatMoney(e.amountMinor, e.currency)}
                  </TableCell>
                  <TableCell className="text-primary">
                    {formatMoney(e.paidMinor, e.currency)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {e.dueDate ? e.dueDate.slice(0, 10) : "—"}
                  </TableCell>
                  <TableCell className="capitalize">{e.status}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </AppShell>
  );
}
