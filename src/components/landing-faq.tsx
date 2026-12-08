"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const FAQ_ITEMS = [
  {
    id: "telegram-otp",
    q: "Nima uchun kirishda Telegram botdan 5 xonali kod olinadi?",
    a: "SMS xarajatlarisiz va parol eslab qolmasdan kirish uchun. Telefon raqamingiz Telegram orqali tasdiqlanganda, qarz yozilganda ham bot orqali darhol xabar olasiz.",
  },
  {
    id: "two-way-confirm",
    q: "Ikki tomonlama tasdiqlash qanday ishlaydi?",
    a: "Do‘konchi qarzni kiritganda mijozga Telegram bot va ilova orqali tasdiqlash so‘rovi boradi. Mijoz tasdiqlamaguncha qarz alohida kutish ro‘yxatida turadi va asosiy balansga qo‘shilmaydi.",
  },
  {
    id: "installments",
    q: "Bo‘lib to‘lash (1, 3, 6, 12 oy) qanday hisoblanadi?",
    a: "Qarz yozishda muddatni tanlasangiz, to‘lov jadvali avtomatik bo‘linadi va har bir qisman to‘lov eng yaqin oydan boshlab yopib boriladi.",
  },
  {
    id: "pricing",
    q: "Mijozlar ham pul to‘laydimi?",
    a: "Yo‘q. Mijozlar uchun Telegram bot va «Qarzlarim» shaxsiy kabineti doim bepul. Faqat do‘konlar uchun 30 kunlik bepul sinovdan so‘ng yillik tarif amal qiladi.",
  },
];

export function LandingFaq() {
  return (
    <Accordion className="w-full">
      {FAQ_ITEMS.map((item) => (
        <AccordionItem key={item.id} value={item.id}>
          <AccordionTrigger className="min-h-12 text-base font-semibold">
            {item.q}
          </AccordionTrigger>
          <AccordionContent className="text-muted-foreground leading-relaxed">
            {item.a}
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
