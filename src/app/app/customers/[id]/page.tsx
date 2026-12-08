"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import { ArrowLeft, Star, Phone, MessageSquareText, AlertCircle } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { SmsReminderModal } from "@/components/PaymentSmsModals";
import { formatMoney } from "@/lib/format";
import { Lang } from "@/lib/i18n";
import { safeFetchJson } from "@/lib/http";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";

interface CustomerDetailData {
  customer: {
    id: string;
    name: string;
    phone: string | null;
    addressNote: string | null;
    ratingScore: number;
    ratingSummary: string | null;
  };
  balanceUzs: number;
  balanceUsd: number;
  debts: Array<{
    id: string;
    amountMinor: number;
    paidMinor: number;
    remainingMinor: number;
    currency: string;
    status: string;
    confirmationStatus: string;
    itemsNote: string | null;
    createdAt: string;
    createdBy: { fullName: string };
    payments: Array<{
      id: string;
      amountMinor: number;
      currency: string;
      note: string | null;
      createdAt: string;
      recordedBy: { fullName: string };
    }>;
  }>;
}

export default function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [lang, setLang] = useState<Lang>("uz");
  const [data, setData] = useState<CustomerDetailData | null>(null);
  const [error, setError] = useState("");
  const [showSms, setShowSms] = useState(false);

  useEffect(() => {
    setError("");
    safeFetchJson<CustomerDetailData>(`/api/customers/${id}`).then((res) => {
      if (res.ok) setData(res.data);
      else setError(res.error || "Mijoz ma'lumotlarini yuklab bo'lmadi");
    });
  }, [id]);

  return (
    <AppShell lang={lang} onLangChange={setLang}>
      <Link
        href="/app"
        className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Daftarga qaytish
      </Link>

      {error ? (
        <Alert variant="destructive" className="mt-4">
          <AlertCircle className="size-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : !data ? (
        <Card className="mt-4 rounded-2xl p-8 text-center text-sm text-muted-foreground">
          Yuklanmoqda...
        </Card>
      ) : (
        <div className="mt-4 flex flex-col gap-5">
          <Card className="rounded-3xl">
            <CardContent className="flex flex-col gap-4 pt-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2.5">
                    <h1 className="text-2xl font-bold">{data.customer.name}</h1>
                    <Badge variant="secondary" className="gap-1">
                      <Star className="size-3.5 fill-current text-chart-3" />
                      {data.customer.ratingScore}/5
                    </Badge>
                  </div>
                  {data.customer.phone && (
                    <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <Phone className="size-3.5" />
                      {data.customer.phone}
                    </p>
                  )}
                  {data.customer.ratingSummary && (
                    <p className="text-xs text-muted-foreground">
                      {data.customer.ratingSummary}
                    </p>
                  )}
                </div>

                <Button
                  type="button"
                  onClick={() => setShowSms(true)}
                  className="min-h-10 rounded-full px-4 text-xs font-semibold"
                >
                  <MessageSquareText data-icon="inline-start" />
                  Eslatma yuborish
                </Button>
              </div>

              <Separator />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-muted-foreground">Qoldiq (So&apos;m)</p>
                  <p className="text-lg font-bold">
                    {formatMoney(data.balanceUzs, "UZS")}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Qoldiq (Dollar)</p>
                  <p className="text-lg font-bold">
                    {formatMoney(data.balanceUsd, "USD")}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <h2 className="text-lg font-bold">Amallar tarixi</h2>
          <div className="flex flex-col gap-3">
            {data.debts.map((d) => (
              <Card key={d.id} size="sm" className="rounded-2xl">
                <CardContent className="flex flex-col gap-3 pt-1">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold">
                        {formatMoney(d.amountMinor, d.currency)} ({d.status}
                        {d.confirmationStatus === "pending"
                          ? " • kutilmoqda"
                          : d.confirmationStatus === "disputed"
                          ? " • rad etilgan"
                          : ""})
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {d.itemsNote || "Izohsiz"} • {d.createdAt.slice(0, 10)} •{" "}
                        {d.createdBy.fullName}
                      </p>
                    </div>
                    <p className="text-sm font-bold text-primary">
                      Qoldiq: {formatMoney(d.remainingMinor, d.currency)}
                    </p>
                  </div>

                  {d.payments.length > 0 && (
                    <>
                      <Separator />
                      <div className="flex flex-col gap-1.5">
                        {d.payments.map((p) => (
                          <div
                            key={p.id}
                            className="flex justify-between text-xs text-muted-foreground"
                          >
                            <span>
                              + To&apos;lov ({p.recordedBy.fullName})
                              {p.note ? ` — ${p.note}` : ""}
                            </span>
                            <span className="font-semibold text-primary">
                              {formatMoney(p.amountMinor, p.currency)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>

          <SmsReminderModal
            customerId={showSms ? data.customer.id : null}
            customerName={data.customer.name}
            onClose={() => setShowSms(false)}
          />
        </div>
      )}
    </AppShell>
  );
}
