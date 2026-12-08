import Link from "next/link";
import {
  MessageSquareText,
  ShieldCheck,
  FileSpreadsheet,
  Users,
  Clock,
  Sparkles,
  ArrowRight,
  Check,
  Send,
  Bell,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { ModeToggle } from "@/components/mode-toggle";
import { LandingFaq } from "@/components/landing-faq";
import { LandingMobileNav } from "@/components/landing-mobile-nav";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className="flex min-h-11 items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Sparkles className="size-4" />
            </span>
            <span className="text-lg font-bold tracking-tight">QARZ AI</span>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-muted-foreground md:flex">
            <a href="#how" className="transition-colors hover:text-foreground">
              Qanday ishlaydi
            </a>
            <a href="#features" className="transition-colors hover:text-foreground">
              Imkoniyatlar
            </a>
            <a href="#pricing" className="transition-colors hover:text-foreground">
              Narxlar
            </a>
            <a href="#faq" className="transition-colors hover:text-foreground">
              Savollar
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <ModeToggle />
            <Link
              href="/login"
              className={cn(
                buttonVariants({ variant: "default" }),
                "hidden min-h-11 rounded-full px-5 sm:inline-flex"
              )}
            >
              Telegram orqali kirish
            </Link>
            <LandingMobileNav />
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pt-12 pb-16 sm:px-6 sm:pt-20">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="flex flex-col items-start gap-5 lg:col-span-7">
            <Badge variant="outline" className="gap-1.5 px-3 py-1 text-xs uppercase tracking-wider text-primary">
              <Send className="size-3.5" />
              Telegram Bot + Mobil Ilova
            </Badge>
            <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
              <span className="text-muted-foreground">Qarz daftari — </span>
              <span>endi ikki tomonlama ishonchli</span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Do‘konchi va mijoz uchun yagona tizim. Telegram bot orqali 5 xonali
              kod bilan kiring, qarzni mijoz tasdig‘idan o‘tkazing va to‘lov
              muddati kelganda avtomatik eslatmalar yuboring.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/login"
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "min-h-12 rounded-full px-6 text-sm font-semibold"
                )}
              >
                30 kun bepul boshlash
                <ArrowRight data-icon="inline-end" />
              </Link>
              <Link
                href="/app"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "min-h-12 rounded-full px-6 text-sm font-semibold"
                )}
              >
                Kabinetni ochish
              </Link>
            </div>
          </div>

          {/* Preview Card */}
          <div className="lg:col-span-5">
            <Card className="rounded-3xl shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between border-b border-border pb-4">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <ShieldCheck className="size-5" />
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <CardTitle className="text-sm font-semibold">
                      Ikki tomonlama tasdiq
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Telegram bot &amp; Ilova
                    </CardDescription>
                  </div>
                </div>
                <Badge variant="secondary" className="text-primary">
                  Tasdiqlandi
                </Badge>
              </CardHeader>

              <CardContent className="flex flex-col gap-4 pt-4">
                <div className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">
                  “Sadulla aka — <b className="text-foreground">500 000 so‘m</b> qarz yozildi (2 oy muddat).
                  Tasdiqlash tugmasini bosing.”
                </div>

                <div className="flex flex-col gap-2.5 text-sm">
                  <div className="flex justify-between pb-1">
                    <span className="text-muted-foreground">Mijoz:</span>
                    <span className="font-semibold">Sadulla aka</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between py-1">
                    <span className="text-muted-foreground">Summa:</span>
                    <span className="font-semibold text-primary">
                      500 000 so‘m
                    </span>
                  </div>
                  <Separator />
                  <div className="flex justify-between py-1">
                    <span className="text-muted-foreground">Bo‘lib to‘lash:</span>
                    <span className="font-medium">1, 3, 6, 12 oy</span>
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-muted-foreground">Eslatma:</span>
                    <Badge variant="outline">Bot + Ilova</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* 3 Steps */}
      <section id="how" className="border-t border-border bg-muted/40 py-16">
        <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 sm:px-6">
          <div className="flex flex-col gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              QANDAY ISHLAYDI?
            </p>
            <h2 className="text-2xl font-bold sm:text-3xl">
              Uch qadam — va daftar tartibda
            </h2>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {[
              {
                step: "1-qadam",
                title: "Telegram botda 5 xonali kod oling",
                desc: "Ismingiz va telefon raqamingizni ulashing — alohida himoyalangan shaxsiy kabinetingiz ochiladi.",
              },
              {
                step: "2-qadam",
                title: "Qarz yozing va tasdiqlating",
                desc: "Tasdiqlashsiz to‘g‘ridan-to‘g‘ri qo‘shing yoki mijozning bot/ilovasiga yuborib ikki tomonlama tasdiqlating.",
              },
              {
                step: "3-qadam",
                title: "Avtomatik eslatma va hisobotlar",
                desc: "To‘lov kuni yaqinlashganda mijozga bot va ilovadan eslatma boradi, sotuvchi va egasi prognozni ko‘radi.",
              },
            ].map((item) => (
              <Card key={item.step} className="rounded-2xl">
                <CardHeader>
                  <span className="text-xs font-bold uppercase text-primary">
                    {item.step}
                  </span>
                  <CardTitle className="text-lg font-bold">{item.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {item.desc}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-16">
        <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 sm:px-6">
          <div className="flex flex-col gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              NIMA QILADI?
            </p>
            <h2 className="text-2xl font-bold sm:text-3xl">
              Har bir qarz — hisobda va nazoratda
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: ShieldCheck,
                title: "Ikki tomonlama tasdiqlash",
                desc: "Mijoz tasdiqlamaguncha qarz alohida kutish ro‘yxatida turadi va balansga qo‘shilmaydi.",
              },
              {
                icon: Bell,
                title: "Bot va Ilova eslatmalari",
                desc: "Ertaga to‘lov kuni bo‘lgan mijozlarga ham Telegram bot, ham ilova orqali eslatma boradi.",
              },
              {
                icon: Clock,
                title: "1, 3, 6, 12 oylik bo‘lib to‘lash",
                desc: "Bo‘lib to‘lash jadvali va qisman to‘lovlar avtomatik hisoblanadi.",
              },
              {
                icon: MessageSquareText,
                title: "Mijoz kabineti («Qarzlarim»)",
                desc: "Mijozlar ham ilovani yuklab, barcha do‘konlardagi qarzlari va qoldiqlarini ko‘radi.",
              },
              {
                icon: Users,
                title: "Sotuvchi va Egasi uchun nazorat",
                desc: "Sotuvchi qarz yozadi va hisobot ko‘radi, bekor qilish va sozlamalar egasi nazoratida.",
              },
              {
                icon: FileSpreadsheet,
                title: "Qaytish prognozi & Excel/PDF",
                desc: "Bugun, 7 kun va 30 kun ichida qaytishi kutilayotgan pullar tahlili.",
              },
            ].map((f) => (
              <Card key={f.title} className="rounded-2xl">
                <CardHeader>
                  <f.icon className="size-6 text-primary" />
                  <CardTitle className="pt-2 text-base font-bold">{f.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">{f.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="border-t border-border bg-muted/40 py-16">
        <div className="mx-auto flex max-w-4xl flex-col items-center gap-8 px-4 text-center sm:px-6">
          <div className="flex flex-col gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              NARXLAR
            </p>
            <h2 className="text-2xl font-bold sm:text-3xl">
              Bitta tarif — hamma imkoniyat bilan
            </h2>
          </div>

          <Card className="w-full max-w-md rounded-3xl border-primary/40 text-left">
            <CardHeader>
              <Badge className="w-fit">30 KUN BEPUL SINOV</Badge>
              <div className="flex items-baseline gap-2 pt-3">
                <CardTitle className="text-3xl font-bold">247 000 so‘m</CardTitle>
                <span className="text-sm text-muted-foreground">/ yil</span>
              </div>
              <CardDescription>
                Mijozlar uchun ilova va Telegram botdan foydalanish doim bepul.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col gap-2.5 text-sm">
                {[
                  "Telegram bot bilan ikki tomonlama tasdiqlash",
                  "Bot va ilova orqali avtomatik eslatmalar",
                  "Xodimlar rollari va to‘liq audit tarixi",
                  "1, 3, 6, 12 oylik bo‘lib to‘lash jadvali",
                  "Excel va PDF hisobotlar",
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <Check className="size-4 shrink-0 text-primary" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
            <CardFooter>
              <Link
                href="/login"
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "min-h-11 w-full rounded-full font-semibold"
                )}
              >
                Hoziroq boshlash
              </Link>
            </CardFooter>
          </Card>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-t border-border py-16">
        <div className="mx-auto flex max-w-3xl flex-col gap-8 px-4 sm:px-6">
          <div className="flex flex-col gap-2 text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              SAVOL-JAVOBLAR
            </p>
            <h2 className="text-2xl font-bold sm:text-3xl">
              Ko‘p beriladigan savollar
            </h2>
          </div>
          <Card className="rounded-2xl px-6 py-2">
            <LandingFaq />
          </Card>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-sm text-muted-foreground sm:flex-row sm:px-6">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <ShieldCheck className="size-4 text-primary" />
            <span>Qarz AI — Xavfsiz qarz boshqaruvi</span>
          </div>
          <p>© {new Date().getFullYear()} Qarz AI. Barcha huquqlar himoyalangan.</p>
        </div>
      </footer>
    </div>
  );
}
