"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import { ArrowLeft, Star, Phone, MessageSquareText } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { SmsReminderModal } from "@/components/PaymentSmsModals";
import { formatMoney } from "@/lib/format";
import { Lang } from "@/lib/i18n";

export default function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [lang, setLang] = useState<Lang>("uz");
  const [data, setData] = useState<{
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
  } | null>(null);
  const [showSms, setShowSms] = useState(false);

  useEffect(() => {
    fetch(`/api/customers/${id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d));
  }, [id]);

  return (
    <AppShell lang={lang} onLangChange={setLang}>
      <Link
        href="/app"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C6068] hover:text-[#111214]"
      >
        <ArrowLeft className="h-4 w-4" />
        Daftarga qaytish
      </Link>

      {!data ? (
        <div className="mt-4 rounded-2xl bg-white p-8 text-center text-sm text-[#5C6068]">
          Yuklanmoqda...
        </div>
      ) : (
        <div className="mt-4 space-y-5">
          <div className="rounded-3xl border border-[#E5E5E0] bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <h1 className="text-2xl font-bold">{data.customer.name}</h1>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-bold text-[#92400E]">
                    <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                    {data.customer.ratingScore}/5
                  </span>
                </div>
                {data.customer.phone && (
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-[#4B4E54]">
                    <Phone className="h-3.5 w-3.5" />
                    {data.customer.phone}
                  </p>
                )}
                {data.customer.ratingSummary && (
                  <p className="mt-1 text-xs text-[#5C6068]">
                    {data.customer.ratingSummary}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowSms(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#111214] px-4 py-2 text-xs font-semibold text-white"
              >
                <MessageSquareText className="h-3.5 w-3.5" />
                Eslatma yuborish
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#EFEFE9] pt-4">
              <div>
                <p className="text-xs text-[#5C6068]">Qoldiq (So&apos;m)</p>
                <p className="text-lg font-bold">
                  {formatMoney(data.balanceUzs, "UZS")}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#5C6068]">Qoldiq (Dollar)</p>
                <p className="text-lg font-bold">
                  {formatMoney(data.balanceUsd, "USD")}
                </p>
              </div>
            </div>
          </div>

          <h2 className="text-lg font-bold">Amallar tarixi</h2>
          <div className="space-y-3">
            {data.debts.map((d) => (
              <div
                key={d.id}
                className="rounded-2xl border border-[#E5E5E0] bg-white p-4"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold">
                      {formatMoney(d.amountMinor, d.currency)} ({d.status}
                      {d.confirmationStatus === "pending"
                        ? " • kutilmoqda"
                        : d.confirmationStatus === "disputed"
                        ? " • rad etilgan"
                        : ""})
                    </p>
                    <p className="text-xs text-[#5C6068]">
                      {d.itemsNote || "Izohsiz"} • {d.createdAt.slice(0, 10)} •{" "}
                      {d.createdBy.fullName}
                    </p>
                  </div>
                  <p className="text-sm font-bold text-[#0F766E]">
                    Qoldiq: {formatMoney(d.remainingMinor, d.currency)}
                  </p>
                </div>

                {d.payments.length > 0 && (
                  <div className="mt-3 space-y-1.5 border-t border-[#EFEFE9] pt-2.5">
                    {d.payments.map((p) => (
                      <div
                        key={p.id}
                        className="flex justify-between text-xs text-[#4B4E54]"
                      >
                        <span>
                          + To&apos;lov ({p.recordedBy.fullName})
                          {p.note ? ` — ${p.note}` : ""}
                        </span>
                        <span className="font-semibold text-[#166534]">
                          {formatMoney(p.amountMinor, p.currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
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
