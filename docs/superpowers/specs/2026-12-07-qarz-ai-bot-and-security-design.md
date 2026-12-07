# Qarz AI — Telegram Bot, Shaxsiy Kabinet va Xavfsizlik Arxitekturasi (System Prompt & Final TZ)

**Version:** 2.1 (Finalized)  
**Date:** 2026-12-07  
**Status:** Ready for Approval  
**Branch:** `1telegram-bot`  

---

## 1. Kuchaytirilgan System Prompt (Master Engineering & AI Prompt)

```text
Sen Qarz AI (Next.js 15 App Router, TypeScript, Prisma, PostgreSQL/Supabase, Vercel, Capacitor Android) tizimining bosh arxitektori va xavfsizlik muhandisisan.

Sening vazifang — Qarz AI loyihasini demo prototipdan to'liq himoyalangan, ko'p foydalanuvchili (multi-tenant) real mahsulotga aylantirish va rasmiy Telegram bot ekotizimini qurish.

QAT'IY QOIDALAR VA TALABLAR:

1. XAVFSIZLIK VA MA'LUMOTLAR IZOLYATSIYASI (NOL SIZIB CHIQISH):
   - Demo kod ("1234"), oldindan to'ldirilgan telefon ("+998 90 123 45 67"), umumiy "Baraka Market" va "Tezkor demo kirish" tugmalarini butunlay olib tashla.
   - SESSION_SECRET production muhitda majburiy bo'lsin; cookie imzolari crypto.timingSafeEqual bilan tekshirilsin, productionda Secure flag yoqilsin.
   - Har bir API endpoint foydalanuvchi sessiyasini serverda tekshirsin:
     * Do'kon endpointlari faqat sessiyadagi faol ShopMember (shopId + userId) doirasida ishlasin.
     * Mijoz ("Qarzlarim") endpointlari faqat sessiyadagi tasdiqlangan telefon raqami (User.phone === Customer.normalizedPhone) va userId ga tegishli yozuvlarni qaytarsin.
     * Hech qachon mijozdan kelgan shopId/userId ga ishonma; IDOR urinishlariga 403/404 qaytar.
   - Telefon raqamlari hamma joyda (Auth, Customer, Staff, Telegram contact) yagona E.164 formatga (+998XXXXXXXXX) keltirilsin.
   - Telegram webhook faqat X-Telegram-Bot-Api-Secret-Token (timingSafeEqual) va update_id idempotentligi bilan qabul qilinsin.

2. KERAKSIZ YOKI SIFATSIZ MODULLARNI OLIB TASHLASH:
   - Daftar skaneri (/app/scan va /api/ai/scan-ledger) butunlay olib tashlansin.
   - Ovozli kiritish (Web SpeechRecognition mikrofon tugmasi va Telegram .ogg ovozli tahlil) hozircha butunlay to'xtatilsin (UI va API oqimidan olib tashlansin).
   - Qarz qo'shish oddiy qo'lda kiritish va xohishga ko'ra qisqa matn (botda/ilovada) orqali ishlasin; bo'lib to'lash (rassrochka) variantlari faqat 1, 3, 6, 12 oy bo'lsin.

3. TELEGRAM ORQALI RO'YXATDAN O'TISH VA 5 XONALI KOD BILAN ULASH:
   - Ilova (/login) ichidagi tugma foydalanuvchini deep-link orqali botga yo'naltiradi (/start).
   - Yangi foydalanuvchi /start bosganda bot uning ism-familiyasini so'raydi, so'ngra Telegramning rasmiy request_contact ("📱 Telefon raqamni ulashish") tugmasi orqali tasdiqlangan telefon raqamini oladi.
   - Avval ro'yxatdan o'tgan foydalanuvchidan ism qayta so'ralmaydi.
   - Bot bazada 5 daqiqa amal qiladigan, bir martalik, HMAC-hash qilingan 5 xonali OTP kod (maksimal 5 urinish) yaratadi.
   - Foydalanuvchi ilovaga qaytib 5 xonali kodni teradi; ilova hisobi va Telegram chatId bog'lanadi.
   - Do'koni yo'q foydalanuvchi majburan do'kon ochishga undalmaydi — to'g'ridan-to'g'ri Mijoz ("Qarzlarim") kabinetiga kiradi, xohlasa Sozlamalardan o'z do'konini ochadi.

4. SHAXSIY KABINET, PROFIL/DO'KON TAHRIRLASH VA BUTUNLAY O'CHIRISH:
   - Har bir foydalanuvchi /app/settings kabinetida o'z ismini, tilini (uz/ru), do'kon nomini (owner bo'lsa) o'zgartira olsin, Telegram bildirishnomalarini ulab/uzib qo'ya olsin.
   - Barcha ilova sahifalarida hardcoded role="owner" va shopName="Qarz AI" olib tashlansin; AppShell haqiqiy /api/auth/me sessiyasidan olsin.
   - Sinov uchun yozilgan yoki xato qarzlarni butunlay o'chirish (HARD DELETE — DELETE /api/debts/[id]) hamda owner uchun barcha demo/sinov yozuvlarni tozalash imkoniyati bo'lsin.

5. QARZ YARATISH, IXTIYORIY TELEFON VA IKKI TOMONLAMA TASDIQLASH:
   - Telefon raqami qarz yaratishda IXTIYORIY bo'lsin.
   - Do'kon qarzni ikki xil rejimda qo'sha olsin:
     a) Tasdiqlashsiz (mijozga tasdiqlatish uchun yuborilmasa — confirmationStatus = "not_required"): TO'G'RIDAN-TO'G'RI asosiy qarzlar ro'yxati va balansiga qo'shiladi.
     b) Tasdiqlash uchun yuborilsa (confirmationStatus = "pending"): alohida "Tasdiqlanishi kutilmoqda" bo'limida turadi, asosiy balansga QO'SHILMAYDI va to'lovlar vaqtincha bloklanadi. Mijoz tasdiqlasa avtomatik asosiy qarzlar ro'yxatiga o'tadi.
   - 5-10 DAQIQALIK KUTISH OGOHLANTIRISHI: Agar tasdiqlashga yuborilgan qarz 5 daqiqa (5-10 daqiqa oralig'ida) ichida mijoz tomonidan tasdiqlanmasa, sotuvchi/do'kon egasiga ogohlantirish chiqsin (ilova ichida va Telegram botda):
     "Shu qarz hali tasdiqlanmadi. Nima qilishni istaysiz?"
     va 2 ta aniq tanlov berilsin:
     [✅ Qarz ro'yxatiga qo'shish] -> qarzni mijoz tasdig'isiz ham to'g'ridan-to'g'ri asosiy ro'yxatga qo'shish;
     [📩 Mijozga yana eslatma yuborish] -> mijozga qayta tasdiqlash xabarini yuborish va kutish taymerini yangilash.
   - Qarz kiritish oynasida telefon raqami maydoni yonida aniq eslatma chiqsin: telefon raqami kiritilsa qaytarish kuni yaqinlashganda avtomatik eslatma yuborilishi hamda ikki tomonlama tasdiqlash ishonchli oldi-berdi uchun afzal ekani tushuntirilsin.
   - Agar mijoz Telegram botda ulangan bo'lsa, unga [✅ Tasdiqlayman] va [❌ Rad etish / Xato bor] tugmalari boradi; ulanmagan bo'lsa sotuvchiga taklif havolasi (t.me/<bot>?start=inv_<token>) beriladi.
   - Mijoz ilovadagi "Qarzlarim" bo'limidan ham pending qarzni tasdiqlashi yoki rad etishi mumkin.
   - Agar mijoz qarzni rad etsa (disputed) yoki u hali pending bo'lsa, sotuvchi/egasi o'sha qarzni QAYTA TAHRIRLAB (PATCH /api/debts/[id]) yana tasdiqlashga yubora olsin.
   - Tasdiqlanmagan (pending / disputed) qarzga to'lov (POST /api/debts/[id]/payments) QAT'IY BLOKLANSIN; qarz asosiy ro'yxatga o'tgachgina (confirmed / not_required) to'lovlar ochilsin.

6. MIJOZ KABINETI ("QARZLARIM") VA IKKI KANALLI ESLATMALAR:
   - Mijoz ham ilovada (/app/my-debts), ham Telegram botda ("💳 Mening qarzlarim") barcha do'konlar kesimida jami qarzini, to'langan summani, qolgan qoldiqni, valyutani, muddatni va to'lov tarixini ko'radi.
   - Sotuvchi to'lov qabul qilganda mijozning Telegram botiga va ilova bildirishnomalariga kvitansiya yuboriladi.
   - Eslatmalar (qo'lda va avtomatik Cron orqali -1 kun / 0 kun / +3 kun / +7 kun) HAM Telegram botga, HAM ilova ichidagi Bildirishnomalar (Notification) bo'limiga boradi (masalan: "Ertaga to'lov kuni, to'lovni kechiktirmang hurmatli mijoz").

7. SOTUVCHI VA DO'KON EGALARI UCHUN HISOBOT VA TAHLIL:
   - Mijozlarning qarz ro'yxati, hisobotlar va qaytish prognozi (bugun / 7 kun / 30 kun / kechikkan) owner, manager VA seller uchun ham ochiq bo'lsin (ham ilovada, ham botda).
   - Qarzni bekor qilish, xodimlarni boshqarish va demo tozalash faqat owner/manager uchun qolsin.
```

---

## 2. Mavjud kod bazasida aniqlangan teshiklar va o‘zgarishlar ro‘yxati

1. **Xavfsizlik teshiklari (Audit natijasi):**
   - [verify-otp/route.ts](file:///d:/ish%20uchun/qarz%20ai/src/app/api/auth/verify-otp/route.ts) va [request-otp/route.ts](file:///d:/ish%20uchun/qarz%20ai/src/app/api/auth/request-otp/route.ts) — hardcoded `"1234"` OTP bypass olib tashlanadi.
   - [login/page.tsx](file:///d:/ish%20uchun/qarz%20ai/src/app/login/page.tsx) — oldindan to‘ldirilgan `+998 90 123 45 67`, `"Baraka Market"` va `Tezkor demo kirish` tugmalari olib tashlanadi.
   - [auth.ts](file:///d:/ish%20uchun/qarz%20ai/src/lib/auth.ts) — production `SESSION_SECRET` majburiy, `crypto.timingSafeEqual`, `secure` cookie flag, `canViewReports` endi `seller` ga ham `true`.
   - [debts/route.ts](file:///d:/ish%20uchun/qarz%20ai/src/app/api/debts/route.ts) — telefon normalizatsiyasi (`+998XXXXXXXXX`), `Customer` ni `[shopId, normalizedPhone]` orqali ajratish, `confirmationStatus` qo‘llab-quvvatlash.
   - [payments/route.ts](file:///d:/ish%20uchun/qarz%20ai/src/app/api/debts/%5Bid%5D/payments/route.ts) — `pending` / `disputed` qarzlarga to‘lovni bloklash, `expired` obuna tekshiruvi, `installments` taqsimotini bitta `prisma.$transaction` ga olish, mijozga Telegram + Ilova kvitansiyasi yuborish.
   - [AppShell.tsx](file:///d:/ish%20uchun/qarz%20ai/src/components/AppShell.tsx) va barcha `/app/*` sahifalari — hardcoded `role="owner"` va `shopName="Qarz AI"` olib tashlanadi; sessiya `/api/auth/me` orqali olinadi; 401 da `/login` ga qaytadi.
   - [package.json](file:///d:/ish%20uchun/qarz%20ai/package.json) — `build` skriptidan `--accept-data-loss` olib tashlanadi.

2. **Olib tashlanadigan/to‘xtatiladigan qismlar:**
   - `/app/scan` sahifasi (`src/app/app/scan/page.tsx`) va `/api/ai/scan-ledger` (`src/app/api/ai/scan-ledger/route.ts`) butunlay o‘chiriladi; navigatsiya va tugmalardan Skaner olib tashlanadi.
   - Ovozli kiritish (`VoiceDebtModal.tsx` dagi mikrofon / `SpeechRecognition` UI) vaqinchalik olib tashlanadi -> toza **Qarz qo‘shish / tahrirlash** oynasi (`DebtModal.tsx`) qoladi, bo‘lib to‘lash variantlari esa faqat **`1, 3, 6, 12` oy** bo‘ladi.

---

## 3. Arxitektura va Ma’lumotlar Modeli (Variant A)

### 3.1 Tanlangan arxitektura
- **Next.js 15 App Router ichida Webhook Bot (`/api/telegram/webhook`) + Umumiy Prisma Servis Qatlami (`src/lib/services/*`) + Vercel Cron (`/api/cron/reminders`).**
- Lokal test uchun `scripts/bot-polling.mjs` skripti (xuddi shu handler’ni chaqiradi).

### 3.2 `prisma/schema.prisma` yangilanishlari
- `User`: `+ telegramUserId (unique?)`, `+ telegramChatId?`, `+ telegramUsername?`, `+ telegramNotificationsEnabled (default true)`, `+ activeShopId?`, `+ updatedAt`
- `Customer`: `+ normalizedPhone?`, `+ userId?`, `@@unique([shopId, normalizedPhone])`, `@@index([normalizedPhone])`
- `DebtEntry`:
  - `+ confirmationStatus String @default("not_required")` (`"pending" | "confirmed" | "disputed" | "not_required"`)
  - `+ confirmationRequestedAt DateTime?` (tasdiqlash yuborilgan vaqt — 5-10 daq taymeri uchun)
  - `+ staleWarningSentAt DateTime?` (5-10 daq ogohlantirishi yuborilgan vaqt, qayta dublikat yubormaslik uchun)
  - `+ confirmedAt DateTime?`
  - `+ disputeReason String?`
  - `+ inviteToken String? @unique`
  - `+ lastReminderAt DateTime?`
  - `+ lastReminderKey String?` (masalan `"d-1:2026-12-08"`, spamni oldini olish uchun)
- `Shop`: `+ isDemo Boolean @default(false)`
- `OtpChallenge`: `id`, `phone`, `codeHash`, `telegramUserId`, `telegramChatId`, `fullName`, `linkToken?`, `attempts`, `expiresAt`, `consumedAt?`, `createdAt`
- `TelegramSession`: `chatId @id`, `step`, `payloadJson?`, `updatedAt`
- `TelegramUpdateLog`: `updateId @id`, `processedAt`
- `Notification`: `id`, `userId`, `shopId?`, `debtId?`, `type`, `title`, `body`, `isRead (default false)`, `createdAt`

> **Balans formulasi:** Asosiy qarzdorlik (`totalUzs`, `totalUsd`, hisobotlar) **FAQAT** `status === "active"` **VA** `confirmationStatus IN ["confirmed", "not_required"]` yozuvlarni qo‘shadi. `pending` va `disputed` qarzlar alohida **"Tasdiqlanishi kutilmoqda"** bo‘limida ko‘rsatiladi.

---

## 4. API Spetsifikatsiyasi va Oqimlar

### 4.1 Auth & Kabinet
- `POST /api/auth/telegram-init` -> `{ linkToken, botUrl }` (yoki `/login` da to‘g‘ridan-to‘g‘ri `t.me/<BOT>?start=auth_<nonce>`).
- `POST /api/auth/verify-telegram-otp` -> `{ phone?, linkToken?, code }` -> `User` topish/yaratish, `OtpChallenge` tekshirish (5 daq TTL, max 5 urinish), cookie o‘rnatish, `redirectTo` (`/app` agar faol do‘koni bo‘lsa, aks holda `/app/my-debts`).
- `GET /api/auth/me` -> `{ user, activeShop, shops, role, unreadNotificationsCount }`.
- `PATCH /api/profile` -> `{ fullName, language }` (har bir foydalanuvchi o‘z kabinetida tahrirlaydi).
- `POST /api/shop` -> yangi do‘kon ochish (`name`).
- `PATCH /api/shop` -> faol do‘kon nomini tahrirlash (faqat `owner`).
- `POST /api/shop/switch` -> boshqa do‘konga o‘tish (xodim bir nechta do‘konda ishlasa).
- `POST /api/shop/reset-demo` -> faqat `owner` uchun o‘z do‘konidagi barcha test/demo yozuvlarni xavfsiz tozalash (`customers`, `debts`, `payments`, `installments`).
- `POST /api/profile/telegram-toggle` -> Telegram bildirishnomalarini yoqish/o‘chirish (`telegramNotificationsEnabled`).

### 4.2 Qarzlar (Yaratish, Tahrirlash, Hard Delete, To‘lov)
- `POST /api/debts`:
  - Input: `customerName`, `phone?`, `amountMinor`, `currency`, `dueDate`, `itemsNote?`, `installmentCount (1|3|6|12)`, `direction`, `requireConfirmation (boolean)`.
  - Agar `requireConfirmation === false` bo‘lsa `confirmationStatus = "not_required"` -> **to‘g‘ridan-to‘g‘ri asosiy qarzlar ro‘yxati va balansga qo‘shiladi**.
  - Agar `direction === "receivable"` va `requireConfirmation === true` bo‘lsa `confirmationStatus = "pending"`, `confirmationRequestedAt = now()`, `inviteToken` yaratiladi -> `"Tasdiqlanishi kutilmoqda"` ro‘yxatida turadi (balansga kirmaydi). Mijoz `User.telegramChatId` bilan ulangan bo‘lsa botga inline tasdiqlash xabari yuboriladi; aks holda `inviteUrl` qaytariladi.
- `PATCH /api/debts/[id]`:
  - Faqat `pending` yoki `disputed` holatdagi qarzlarni tahrirlash (`owner`, `manager`, `seller`).
  - Tahrirlangandan keyin `confirmationStatus = "pending"`, `disputeReason = null`, `confirmationRequestedAt = now()`, `staleWarningSentAt = null` bo‘ladi va mijozga qaytadan Telegram + Ilova xabari yuboriladi.
- `POST /api/debts/[id]/activate-without-confirm`:
  - 5-10 daqiqa kutib tasdiqlanmagan (`pending`) qarzni sotuvchi/egasi tanlovi bilan to‘g‘ridan-to‘g‘ri asosiy qarzlar ro‘yxatiga qo‘shadi (`confirmationStatus = "not_required"`, `AuditLog` yozuvi bilan).
- `POST /api/debts/[id]/resend-confirmation`:
  - 5-10 daqiqa kutib tasdiqlanmagan (`pending`) qarz bo‘yicha mijozga qayta Telegram + Ilova tasdiqlash eslatmasini yuboradi va `confirmationRequestedAt = now()`, `staleWarningSentAt = null` qilib taymerni yangilaydi (agar mijoz hali botda bo‘lmasa `inviteUrl` qaytaradi).
- `GET /api/cron/stale-confirmations`:
  - `confirmationStatus === "pending"`, `confirmationRequestedAt <= now - 5 daq`, `staleWarningSentAt IS NULL` qarzlarni topadi (ham cron chaqiruvida, ham `GET /api/debts` / `GET /api/notifications` ochilganda xavfsiz atomik tekshiruv orqali); sotuvchi/do‘kon egasining Telegram botiga va ilova `Notification` ga 2 ta tugmali ogohlantirish yuboradi: `[✅ Qarz ro'yxatiga qo'shish]` va `[📩 Mijozga yana eslatma yuborish]`.
- `DELETE /api/debts/[id]`:
  - **Hard Delete (Butunlay o‘chirish):** `owner`/`manager` har qanday xato/sinov qarzni, `seller` esa o‘zi yaratgan hali tasdiqlanmagan (`pending` / `disputed` / `not_required` to‘lovsiz) qarzni bazadan butunlay o‘chiradi (`AuditLog` yozuvi bilan).
- `POST /api/debts/[id]/payments`:
  - Agar `confirmationStatus === "pending"` yoki `"disputed"` bo‘lsa -> `400`: *"Avval mijoz qarzni tasdiqlashi kerak"*.
  - Aks holda atomik tranzaksiya bilan `Payment`, `DebtEntry`, `Installment` yangilanadi va mijozga Telegram + Ilova kvitansiyasi yuboriladi.

### 4.3 Mijoz Kabineti, Bildirishnomalar va Eslatmalar
- `GET /api/my-debts` -> Sessiyadagi `User.phone` ga mos barcha do‘konlardagi qarzlarni `pending` (tasdiqlash kutilayotgan), `disputed`, `active` (asosiy balans) va `paid` bo‘limlarga ajratib qaytaradi.
- `POST /api/my-debts/[id]/confirm` va `POST /api/my-debts/[id]/dispute` -> Mijoz qarzni ilovadan tasdiqlaydi yoki sabab bilan rad etadi; sotuvchiga Telegram + Ilova bildirishnomasi boradi.
- `GET /api/notifications` & `POST /api/notifications/read` -> Mijoz va do‘kon xodimlari uchun bildirishnomalar markazi.
- `POST /api/reminders/send` -> Sotuvchi tomonidan eslatma yuborish (Telegram + Ilova `Notification` + agar Telegram yo‘q bo‘lsa SMS fallback URI).
- `GET /api/cron/reminders` -> Har kuni 09:00 (`CRON_SECRET` bilan) ertaga (`-1 kun`), bugun (`0 kun`), va kechikkan (`+3`, `+7` kun) qarzlar uchun avtomatik ikki kanalli eslatma yuboradi.

### 4.4 Telegram Bot Menyusi va Oqimlari (`/api/telegram/webhook`)
1. **`/start` & Onboarding:**
   - Deep-link `auth_<nonce>` -> yangi foydalanuvchidan Ism -> `request_contact` -> 5 xonali kod.
   - Deep-link `inv_<token>` -> mijoz kontakt ulashishi bilan o‘sha `inviteToken` li (va shu telefon raqamiga tegishli barcha `pending`) qarzlar darhol inline `[✅ Tasdiqlayman]` / `[❌ Rad etish]` tugmalari bilan chiqadi.
2. **Asosiy tugmalar (Reply Keyboard):**
   - Mijoz uchun: `💳 Mening qarzlarim`, `⏳ Tasdiqlash kutilayotganlar`, `🔑 Ilovaga kirish kodi`.
   - Do‘kon xodimi (`owner`/`manager`/`seller`) uchun qo‘shimcha: `➕ Qarz yozish`, `📊 Hisobot va tahlil`, `🔔 Eslatma yuborish`, `💳 Mening qarzlarim`, `🔑 Ilovaga kirish kodi`.
3. **Botda qarz yozish:**
   - Matn kiritish (masalan: *"Sadulla aka 500 000 so'm 2 oyda beradi +998901234567"*) yoki bosqichma-bosqich forma -> Preview -> `[✅ Tasdiqlashga yuborish]` / `[📝 Tasdiqlashsiz ro'yxatga qo'shish]` / `[❌ Bekor qilish]`.
   - Agar mijoz 5-10 daqiqada tasdiqlamasa, sotuvchi/egasi botiga (va ilovaga) xabar keladi: `[✅ Qarz ro'yxatiga qo'shish]` (`activate-without-confirm`) yoki `[📩 Mijozga yana eslatma yuborish]` (`resend-confirmation`).
4. **Botda hisobot (`seller` + `owner`):**
   - Jami tasdiqlangan UZS/USD balans, tasdiqlanmagan qarzlar soni/summasi, qaytish prognozi (Kechikkan / Bugun / 7 kun / 30 kun), Top 5 qarzdor.

---

## 5. Tekshiruv va Test Talablari
- **Unit & Security testlar:** OTP hashing/expiry/rate-limit, `normalizePhoneUz`, `parseDebtLocal` (`2 oyda` oylik parsing), `confirmationStatus` balans izolyatsiyasi (`not_required` to‘g‘ridan-to‘g‘ri kirishi, `pending` kirmasligi), 5-10 daq kechikish ogohlantirishi + ikki tanlov (`activate-without-confirm` / `resend-confirmation`), cross-shop & cross-user IDOR himoyasi, `pending` qarzga to‘lov bloklanishi, webhook secret tekshiruvi.
- **E2E (Playwright):** Yangilangan login (Telegram OTP mock/challenge oqimi), Shaxsiy kabinet & Demo tozalash, `1/3/6/12` oy rassrochka, Tasdiqlashsiz to‘g‘ridan-to‘g‘ri qo‘shish vs Tasdiqlashga yuborish -> 5-10 daq ogohlantirish tanlovlari -> Mijoz tasdiqlash/rad etish -> qayta tahrirlash -> to‘lov bloklanishi/ochilishi, `seller` hisobot ruxsati, Skaner va Ovozli tugmalar yo‘qligi.
