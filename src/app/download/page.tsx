import Link from "next/link";
import {
  Download,
  Smartphone,
  ShieldCheck,
  ArrowLeft,
  Check,
  Info,
} from "lucide-react";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ModeToggle } from "@/components/mode-toggle";

export default async function DownloadPage({
  searchParams,
}: {
  searchParams: Promise<{ ios?: string; android?: string }>;
}) {
  const params = await searchParams;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className="flex min-h-11 items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
              Q
            </span>
            <span className="text-lg font-bold tracking-tight">Qarz AI</span>
          </Link>

          <div className="flex items-center gap-2">
            <ModeToggle />
            <Link
              href="/login"
              className={cn(
                buttonVariants({ variant: "default" }),
                "min-h-11 rounded-full px-5"
              )}
            >
              Kirish
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-12 sm:px-6">
        <div className="flex flex-col items-start gap-3">
          <Link
            href="/"
            className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            Bosh sahifaga qaytish
          </Link>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Qarz AI mobil ilovasini yuklab oling
          </h1>
          <p className="max-w-2xl text-base text-muted-foreground">
            Android va iOS uchun yagona, tezkor, Oq va Qora (Dark Mode) rejimli
            ilova. Bir bosishda o‘rnating va Telegram kodingiz bilan kiring.
          </p>
        </div>

        {(params.ios === "pending" || params.android === "pending") && (
          <Alert className="border-info/30 bg-info/5">
            <Info className="size-4 text-info" />
            <AlertDescription className="text-sm">
              {params.ios === "pending"
                ? "iOS (.ipa) reliz fayli GitHub Actions (macOS) orqali yig‘ilgandan so‘ng avtomatik yuklab olinadi. Ungacha Safari brauzerida «Ulashish» → «Ekran boshiga qo‘shish» orqali ilovadek ishlatishingiz mumkin."
                : "Android (.apk) reliz fayli hozir tayyorlanmoqda. Birozdan so‘ng qayta urinib ko‘ring."}
            </AlertDescription>
          </Alert>
        )}

        <div className="grid gap-6 md:grid-cols-2">
          {/* Android Card */}
          <Card className="rounded-2xl shadow-none">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <Badge variant="outline" className="border-success/40 text-success">
                  Android 8.0+
                </Badge>
                <Smartphone className="size-5 text-muted-foreground" />
              </div>
              <CardTitle className="pt-2 text-2xl font-bold">
                Android uchun (.apk)
              </CardTitle>
              <CardDescription>
                To‘g‘ridan-to‘g‘ri o‘rnatish fayli. Google Play’siz bir bosishda yuklab oling.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
                <li className="flex items-center gap-2">
                  <Check className="size-4 text-success" />
                  <span>Oq va Qora (Dark Mode) qo‘llab-quvvatlash</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="size-4 text-success" />
                  <span>Do‘kon daftari va «Qarzlarim» kabineti</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="size-4 text-success" />
                  <span>Telegram OTP orqali xavfsiz kirish</span>
                </li>
              </ul>
            </CardContent>
            <CardFooter>
              <a
                href="/api/download/android"
                download="qarz-ai.apk"
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "min-h-12 w-full rounded-full font-semibold"
                )}
              >
                <Download data-icon="inline-start" />
                Android APK yuklab olish
              </a>
            </CardFooter>
          </Card>

          {/* iOS Card */}
          <Card className="rounded-2xl shadow-none">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <Badge variant="outline" className="border-info/40 text-info">
                  iOS 14.0+
                </Badge>
                <Smartphone className="size-5 text-muted-foreground" />
              </div>
              <CardTitle className="pt-2 text-2xl font-bold">
                iOS uchun (.ipa)
              </CardTitle>
              <CardDescription>
                iPhone va iPad uchun moslangan reliz paketi (GitHub Releases orqali).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
                <li className="flex items-center gap-2">
                  <Check className="size-4 text-info" />
                  <span>iOS tizim mavzusiga mos Oq/Qora rejim</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="size-4 text-info" />
                  <span>Safe Area va iOS imo-ishoralari</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="size-4 text-info" />
                  <span>Bir bosishda reliz faylini yuklab olish</span>
                </li>
              </ul>
            </CardContent>
            <CardFooter>
              <a
                href="/api/download/ios"
                download="qarz-ai-ios.ipa"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "min-h-12 w-full rounded-full font-semibold"
                )}
              >
                <Download data-icon="inline-start" />
                iOS (.ipa) yuklab olish
              </a>
            </CardFooter>
          </Card>
        </div>

        <Card className="rounded-2xl border-border bg-muted/30 shadow-none">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-4 text-sm">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="size-5 text-success" />
              <span>
                Barcha reliz fayllar GitHub CI orqali avtomatik yig‘iladi va tekshiriladi.
              </span>
            </div>
            <a
              href="https://github.com/Aiagent1113/qarz-ai/releases"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-info underline"
            >
              GitHub Releases sahifasi
            </a>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
