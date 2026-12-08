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

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#111214]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[#E5E5E0] bg-[#F7F7F5]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#111214] text-white">
              <Sparkles className="h-4 w-4 text-[#2DD4BF]" />
            </span>
            <span className="text-lg font-bold tracking-tight">QARZ AI</span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-[#4B4E54] md:flex">
            <a href="#how" className="hover:text-[#111214]">
              Qanday ishlaydi
            </a>
            <a href="#features" className="hover:text-[#111214]">
              Imkoniyatlar
            </a>
            <a href="#pricing" className="hover:text-[#111214]">
              Narxlar
            </a>
            <a href="#faq" className="hover:text-[#111214]">
              Savollar
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-full bg-[#111214] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#26282C]"
            >
              <span className="h-2 w-2 rounded-full bg-[#2DD4BF]" />
              Telegram orqali kirish
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pt-12 pb-16 sm:px-6 sm:pt-20">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4D4CD] bg-white px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
              <Send className="h-3.5 w-3.5" />
              Telegram Bot + Mobil Ilova
            </span>
            <h1 className="mt-5 text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
              <span className="text-[#5C6068]">Qarz daftari — </span>
              <span>endi ikki tomonlama ishonchli</span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#4B4E54] sm:text-lg">
              Do‘konchi va mijoz uchun yagona tizim. Telegram bot orqali 5 xonali
              kod bilan kiring, qarzni mijoz tasdig‘idan o‘tkazing va to‘lov
              muddati kelganda avtomatik eslatmalar yuboring.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-full bg-[#111214] px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#26282C]"
              >
                30 kun bepul boshlash
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/app"
                className="inline-flex items-center gap-2 rounded-full border border-[#D4D4CD] bg-white px-6 py-3.5 text-sm font-semibold text-[#111214] transition hover:bg-[#EFEFE9]"
              >
                Kabinetni ochish
              </Link>
            </div>
          </div>

          {/* Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-[#E5E5E0] bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between border-b border-[#E5E5E0] pb-4">
                <div className="flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0F766E] text-white">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold">Ikki tomonlama tasdiq</p>
                    <p className="text-xs text-[#5C6068]">Telegram bot &amp; Ilova</p>
                  </div>
                </div>
                <span className="rounded-full bg-[#DCFCE7] px-2.5 py-1 text-xs font-semibold text-[#166534]">
                  Tasdiqlandi
                </span>
              </div>

              <div className="mt-4 rounded-2xl bg-[#F7F7F5] p-4 text-sm text-[#4B4E54]">
                “Sadulla aka — <b>500 000 so‘m</b> qarz yozildi (2 oy muddat).
                Tasdiqlash tugmasini bosing.”
              </div>

              <div className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between border-b border-[#EFEFE9] pb-2">
                  <span className="text-[#5C6068]">Mijoz:</span>
                  <span className="font-semibold">Sadulla aka</span>
                </div>
                <div className="flex justify-between border-b border-[#EFEFE9] pb-2">
                  <span className="text-[#5C6068]">Summa:</span>
                  <span className="font-semibold text-[#0F766E]">
                    500 000 so‘m
                  </span>
                </div>
                <div className="flex justify-between border-b border-[#EFEFE9] pb-2">
                  <span className="text-[#5C6068]">Bo‘lib to‘lash:</span>
                  <span className="font-medium">1, 3, 6, 12 oy</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5C6068]">Eslatma:</span>
                  <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-semibold text-[#92400E]">
                    Bot + Ilova
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3 Steps */}
      <section id="how" className="border-t border-[#E5E5E0] bg-white py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
            QANDAY ISHLAYDI?
          </p>
          <h2 className="mt-2 text-2xl font-bold sm:text-3xl">
            Uch qadam — va daftar tartibda
          </h2>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              {
                step: "1-qadam",
                title: "Telegram botda 5 xonali kod oling",
                desc: "Ismingiz va telefon raqamingizni ulashing — alohida himoyalangan shaxsiy kabinetingiz ochiladi.",
              },
              {
                step: "2-qadam",
                title: "Qarz yozing va tasdiqlating",
                desc: "Tasdiqlashsiz to'g'ridan-to'g'ri qo'shing yoki mijozning bot/ilovasiga yuborib ikki tomonlama tasdiqlating.",
              },
              {
                step: "3-qadam",
                title: "Avtomatik eslatma va hisobotlar",
                desc: "To'lov kuni yaqinlashganda mijozga bot va ilovadan eslatma boradi, sotuvchi va egasi prognozni ko'radi.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-[#E5E5E0] bg-[#F7F7F5] p-6"
              >
                <span className="text-xs font-bold uppercase text-[#0F766E]">
                  {item.step}
                </span>
                <h3 className="mt-2 text-lg font-bold">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4B4E54]">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
            NIMA QILADI?
          </p>
          <h2 className="mt-2 text-2xl font-bold sm:text-3xl">
            Har bir qarz — hisobda va nazoratda
          </h2>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: ShieldCheck,
                title: "Ikki tomonlama tasdiqlash",
                desc: "Mijoz tasdiqlamaguncha qarz alohida kutish ro'yxatida turadi va balansga qo'shilmaydi.",
              },
              {
                icon: Bell,
                title: "Bot va Ilova eslatmalari",
                desc: "Ertaga to'lov kuni bo'lgan mijozlarga ham Telegram bot, ham ilova orqali eslatma boradi.",
              },
              {
                icon: Clock,
                title: "1, 3, 6, 12 oylik bo‘lib to‘lash",
                desc: "Bo‘lib to‘lash jadvali va qisman to‘lovlar avtomatik hisoblanadi.",
              },
              {
                icon: MessageSquareText,
                title: "Mijoz kabineti («Qarzlarim»)",
                desc: "Mijozlar ham ilovani yuklab, barcha do'konlardagi qarzlari va qoldiqlarini ko'radi.",
              },
              {
                icon: Users,
                title: "Sotuvchi va Egasi uchun nazorat",
                desc: "Sotuvchi qarz yozadi va hisobot ko'radi, bekor qilish va sozlamalar egasi nazoratida.",
              },
              {
                icon: FileSpreadsheet,
                title: "Qaytish prognozi & Excel/PDF",
                desc: "Bugun, 7 kun va 30 kun ichida qaytishi kutilayotgan pullar tahlili.",
              },
            ].map((f) => (
              <div
                key={f.title}
                className="rounded-2xl border border-[#E5E5E0] bg-white p-6"
              >
                <f.icon className="h-6 w-6 text-[#0F766E]" />
                <h3 className="mt-3 text-base font-bold">{f.title}</h3>
                <p className="mt-1.5 text-sm text-[#4B4E54]">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="border-t border-[#E5E5E0] bg-white py-16">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
            NARXLAR
          </p>
          <h2 className="mt-2 text-2xl font-bold sm:text-3xl">
            Bitta tarif — hamma imkoniyat bilan
          </h2>
          <div className="mx-auto mt-8 max-w-md rounded-3xl border border-[#111214] bg-[#F7F7F5] p-8 text-left">
            <span className="rounded-full bg-[#111214] px-3 py-1 text-xs font-semibold text-white">
              30 KUN BEPUL SINOV
            </span>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="text-3xl font-bold">247 000 so‘m</span>
              <span className="text-sm text-[#5C6068]">/ yil</span>
            </div>
            <p className="mt-2 text-sm text-[#4B4E54]">
              Mijozlar uchun ilova va Telegram botdan foydalanish doim bepul.
            </p>
            <ul className="mt-6 space-y-2.5 text-sm">
              {[
                "Telegram bot bilan ikki tomonlama tasdiqlash",
                "Bot va ilova orqali avtomatik eslatmalar",
                "Xodimlar rollari va to'liq audit tarixi",
                "1, 3, 6, 12 oylik bo'lib to'lash jadvali",
                "Excel va PDF hisobotlar",
              ].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-[#0F766E]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <Link
              href="/login"
              className="mt-6 block w-full rounded-full bg-[#111214] py-3 text-center text-sm font-semibold text-white transition hover:bg-[#26282C]"
            >
              Hoziroq boshlash
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="faq" className="border-t border-[#E5E5E0] py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-sm text-[#5C6068] sm:flex-row sm:px-6">
          <div className="flex items-center gap-2 font-semibold text-[#111214]">
            <ShieldCheck className="h-4 w-4 text-[#0F766E]" />
            <span>Qarz AI — Xavfsiz qarz boshqaruvi</span>
          </div>
          <p>© {new Date().getFullYear()} Qarz AI. Barcha huquqlar himoyalangan.</p>
        </div>
      </footer>
    </div>
  );
}
