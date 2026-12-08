"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Phone,
  KeyRound,
  Send,
  ArrowRight,
  ExternalLink,
  AlertCircle,
  Smartphone,
} from "lucide-react";
import { safeFetchJson } from "@/lib/http";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { ModeToggle } from "@/components/mode-toggle";
import { cn } from "cn";

const loginSchema = z.object({
  phone: z.string().trim().optional(),
  code: z
    .string()
    .trim()
    .regex(/^\d{5}$/, "Telegram botdan olingan 5 xonali raqamli kodni kiriting"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const [linkToken, setLinkToken] = useState("");
  const [botUrl, setBotUrl] = useState("");
  const [loadingBot, setLoadingBot] = useState(false);
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      phone: "",
      code: "",
    },
  });

  const codeValue = watch("code") || "";

  async function openTelegramBot() {
    setLoadingBot(true);
    setServerError("");
    try {
      const res = await safeFetchJson<{
        linkToken?: string;
        botUrl?: string;
      }>("/api/auth/telegram-init", { method: "POST" });
      if (!res.ok) throw new Error(res.error || "Bot havolasini olishda xatolik");
      setLinkToken(res.data.linkToken || "");
      setBotUrl(res.data.botUrl || "");
      if (res.data.botUrl) {
        window.open(res.data.botUrl, "_blank", "noopener,noreferrer");
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Xatolik yuz berdi");
    } finally {
      setLoadingBot(false);
    }
  }

  async function onSubmit(values: LoginFormValues) {
    setServerError("");
    const phoneTrimmed = (values.phone || "").trim();
    if (!linkToken && phoneTrimmed.length < 7) {
      setError("phone", {
        type: "manual",
        message: "Telefon raqamni kiriting (yoki avval Telegram bot tugmasini bosing)",
      });
      return;
    }

    const res = await safeFetchJson<{ redirectTo?: string }>(
      "/api/auth/verify-telegram-otp",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: phoneTrimmed || undefined,
          linkToken: linkToken || undefined,
          code: values.code.trim(),
        }),
      }
    );

    if (!res.ok) {
      setServerError(res.error || "Kod xato");
      return;
    }

    router.push(res.data.redirectTo || "/app");
    router.refresh();
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10 text-foreground">
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <Link
          href="/download"
          className={cn(
            buttonVariants({ variant: "outline" }),
            "min-h-11 rounded-full px-4 text-xs font-semibold"
          )}
        >
          <Smartphone data-icon="inline-start" />
          Ilovani yuklash
        </Link>
        <ModeToggle />
      </div>

      <Link href="/" className="mb-6 flex min-h-11 items-center gap-2.5 px-2">
        <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
          Q
        </span>
        <span className="text-xl font-bold tracking-tight">Qarz AI</span>
      </Link>

      <Card className="w-full max-w-md rounded-2xl shadow-none">
        <CardHeader>
          <CardTitle className="text-2xl font-bold">
            Kirish va Ro‘yxatdan o‘tish
          </CardTitle>
          <CardDescription className="leading-relaxed">
            Xavfsizlik uchun Telegram botda ism va telefon raqamingizni tasdiqlang,
            so‘ng berilgan <b className="text-foreground">5 xonali kodni</b> shu yerga kiriting.
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-5">
          {serverError && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          )}

          <div className="flex flex-col gap-3 rounded-xl border border-info/30 bg-info/5 p-4">
            <p className="text-xs font-semibold text-info">
              1-qadam: Telegram botdan kod olish
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Botda <b className="text-foreground">/start</b> bosib ismingizni yozing va{" "}
              <b className="text-foreground">«Telefon raqamni ulashish»</b> tugmasini bosing.
            </p>
            <Button
              type="button"
              disabled={loadingBot}
              onClick={openTelegramBot}
              className="min-h-11 w-full rounded-full font-semibold"
            >
              <Send data-icon="inline-start" />
              {loadingBot ? "Tayyorlanmoqda..." : "Telegram bot orqali kod olish"}
            </Button>

            {botUrl && (
              <a
                href={botUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-9 items-center justify-center gap-1 text-xs font-semibold text-info underline"
              >
                Bot ochilmasa, bu havolani bosing
                <ExternalLink className="size-3" />
              </a>
            )}
          </div>

          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <FieldGroup>
              <Field data-invalid={Boolean(errors.phone)}>
                <FieldLabel htmlFor="login-phone">
                  Telefon raqam {linkToken ? "(ixtiyoriy — bot bilan ulangan)" : ""}
                </FieldLabel>
                <div className="relative flex items-center">
                  <Phone className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
                  <Input
                    id="login-phone"
                    type="tel"
                    placeholder="+998 90 000 00 00"
                    className="min-h-11 pl-9"
                    aria-invalid={Boolean(errors.phone)}
                    {...register("phone")}
                  />
                </div>
                {errors.phone ? (
                  <FieldError>{errors.phone.message}</FieldError>
                ) : (
                  <FieldDescription>
                    Masalan: +998 90 123 45 67
                  </FieldDescription>
                )}
              </Field>

              <Field data-invalid={Boolean(errors.code)}>
                <FieldLabel htmlFor="login-code">5 xonali Telegram kodi</FieldLabel>
                <div className="relative flex items-center">
                  <KeyRound className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
                  <Input
                    id="login-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={5}
                    placeholder="•••••"
                    className="min-h-11 pl-9 text-lg font-bold tracking-[0.35em]"
                    aria-invalid={Boolean(errors.code)}
                    value={codeValue}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "").slice(0, 5);
                      setValue("code", digits, { shouldValidate: errors.code !== undefined });
                    }}
                  />
                </div>
                {errors.code && <FieldError>{errors.code.message}</FieldError>}
              </Field>

              <Button
                type="submit"
                size="lg"
                disabled={isSubmitting}
                className="min-h-11 w-full rounded-full font-semibold"
              >
                {isSubmitting ? "Tekshirilmoqda..." : "Tasdiqlash va kirish"}
                <ArrowRight data-icon="inline-end" />
              </Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
