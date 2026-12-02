import Link from "next/link";
import {
  Mic,
  Camera,
  MessageSquareText,
  ShieldCheck,
  FileSpreadsheet,
  Users,
  Clock,
  Sparkles,
  ArrowRight,
  Check,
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
              Bepul foydalanish
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pt-12 pb-16 sm:px-6 sm:pt-20">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4D4CD] bg-white px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
              <Mic className="h-3.5 w-3.5" />
              AI Qarz Daftari • Web &amp; Mobil PWA
            </span>
            <h1 className="mt-5 text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
              <span className="text-[#5C6068]">Qarz daftari — </span>
              <span>endi ovoz bilan</span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#4B4E54] sm:text-lg">
              Kim, qancha, qachongacha — bir gap bilan ayting. Sun’iy intellekt
              ism, summa, telefon va muddatni o‘zi yozadi, kechikkanlarni
              ro‘yxat boshiga chiqaradi.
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
                Ilovani ochish
              </Link>
            </div>
          </div>

          {/* Interactive Voice Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-[#E5E5E0] bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between border-b border-[#E5E5E0] pb-4">
                <div className="flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0F766E] text-white">
                    <Mic className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold">Ovozli kiritish AI</p>
                    <p className="text-xs text-[#5C6068]">O‘zbekcha / Ruscha</p>
                  </div>
                </div>
                <span className="rounded-full bg-[#DCFCE7] px-2.5 py-1 text-xs font-semibold text-[#166534]">
                  Tayyor
                </span>
              </div>

              <div className="mt-4 rounded-2xl bg-[#F7F7F5] p-4 text-sm italic text-[#4B4E54]">
                “Rustam aka qassob, bodring, pomidor va non oldi. 74 ming so‘m
                qarz, 10 kunda qaytaradi. Tel 99 122 14 15”
              </div>

              <div className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between border-b border-[#EFEFE9] pb-2">
                  <span className="text-[#5C6068]">Mijoz:</span>
                  <span className="font-semibold">Rustam aka (qassob)</span>
                </div>
                <div className="flex justify-between border-b border-[#EFEFE9] pb-2">
                  <span className="text-[#5C6068]">Summa:</span>
                  <span className="font-semibold text-[#0F766E]">
                    74 000 so‘m
                  </span>
                </div>
                <div className="flex justify-between border-b border-[#EFEFE9] pb-2">
                  <span className="text-[#5C6068]">Telefon:</span>
                  <span className="font-medium">+998 99 122 14 15</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5C6068]">Muddat:</span>
                  <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-semibold text-[#92400E]">
                    10 kundan keyin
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
                title: "Brauzerda oching (PWA)",
                desc: "Hech narsa yuklab olish shart emas. Telefon bosh ekraniga qo'ying va 30 kun bepul ishlating.",
              },
              {
                step: "2-qadam",
                title: "Gapiring yoki rasmga oling",
                desc: "Ovoz bilan ayting yoki eski qog'oz daftarni suratga oling — AI hamma maydonni to'ldiradi.",
              },
              {
                step: "3-qadam",
                title: "Muddati o'tganlar birinchi",
                desc: "Kechikkanlar qizil belgi bilan tepada turadi. Bir bosishda AI SMS eslatma yuboring.",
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
                icon: Mic,
                title: "Ovoz bilan qarz yozish",
                desc: "O'zbekcha yoki ruscha gapiring — ism, summa, telefon va muddat tayyor.",
              },
              {
                icon: Camera,
                title: "Daftardan surat orqali ko'chirish",
                desc: "Eski daftar sahifasini rasmga oling — qatorlar avtomatik ro'yxatga tushadi.",
              },
              {
                icon: Clock,
                title: "Kechikkanlar va qisman to'lov",
                desc: "Qoldiq avtomatik hisoblanadi, mijozga 1–5 ballik ishonch reytingi beriladi.",
              },
              {
                icon: MessageSquareText,
                title: "AI SMS eslatma & AI Agent",
                desc: "Yumshoq, odatiy yoki qat'iy SMS matni va do'kon raqamlari bo'yicha AI maslahat.",
              },
              {
                icon: Users,
                title: "Sotuvchi o'chira olmaydi",
                desc: "Xodim qarz yozadi va to'lov oladi, lekin bekor qilish va hisobot faqat egasida.",
              },
              {
                icon: FileSpreadsheet,
                title: "So'm/Dollar & Excel/PDF",
                desc: "UZS va USD alohida hisoblanadi. Istalgan vaqtda Excel yoki PDF eksport qiling.",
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
              Oylik to‘lov yo‘q. Obuna tugasa ham ma’lumotingiz o‘chmaydi —
              ko‘rish rejimida qoladi.
            </p>
            <ul className="mt-6 space-y-2.5 text-sm">
              {[
                "Ovozli AI kiritish va AI maslahatchi",
                "Daftar rasmini o'qish (OCR)",
                "SMS eslatmalar va mijoz reytingi",
                "Xodimlar rollari va to'liq audit tarixi",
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
            <span>Qarz AI — Clean-Room Smart Debt Ledger</span>
          </div>
          <p>© {new Date().getFullYear()} Qarz AI. Barcha huquqlar himoyalangan.</p>
        </div>
      </footer>
    </div>
  );
}
