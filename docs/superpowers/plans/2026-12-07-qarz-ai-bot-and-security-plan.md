# Qarz AI — Telegram Bot, Shaxsiy Kabinet va Xavfsizlik Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform Qarz AI from a shared demo prototype into a strictly isolated multi-tenant + customer debt platform with a full Telegram Bot (5-digit OTP onboarding, two-way debt confirmation with 5–10 min stale alerts, customer debt cabinet, dual-channel reminders, and seller/owner reports), while removing the scanner and pausing voice input.

**Architecture:** Next.js 15 App Router monolith hosting both the web/Capacitor PWA and the Telegram Bot Webhook (`/api/telegram/webhook`), backed by shared TypeScript domain services (`src/lib/services/*`) and Supabase PostgreSQL via Prisma. Zero external bot framework bloat — lightweight native `fetch` Telegram Bot API client with DB-backed sessions (`TelegramSession`), update deduplication (`TelegramUpdateLog`), and dual-channel notifications (`Notification` + Telegram).

**Tech Stack:** Next.js 15, React 19, TypeScript 5.8, Prisma 6.5 (PostgreSQL), Tailwind CSS 4, Node 24 (`node:test` for unit/integration tests), Playwright + Axe (`e2e`).

**Spec:** [2026-12-07-qarz-ai-bot-and-security-design.md](file:///d:/ish%20uchun/qarz%20ai/docs/superpowers/specs/2026-12-07-qarz-ai-bot-and-security-design.md)

## Global Constraints
- Zero hardcoded `"1234"` OTP, zero pre-filled `+998 90 123 45 67` / `"Baraka Market"` / `Tezkor demo kirish` buttons on `/login`.
- `SESSION_SECRET` required when `NODE_ENV === "production"`; HMAC verified with `crypto.timingSafeEqual`; `secure` cookie flag in production.
- Every phone normalized via `normalizePhoneUz()` to `+998XXXXXXXXX` before storage or lookup.
- Main shop debt balances (`totalUzs`, `totalUsd`, reports) MUST include ONLY `status === "active"` AND `confirmationStatus IN ["confirmed", "not_required"]`.
- `pending` and `disputed` debts are blocked from payments (`POST /api/debts/[id]/payments` returns `400`).
- Installment choices strictly `[1, 3, 6, 12]` months.
- `/app/scan` and `/api/ai/scan-ledger` deleted completely; voice/mic UI paused/removed.
- `seller` role has access to customer debt lists and reports (`canViewReports(role) === true`).

## Review Focus
1. **Cross-shop / Cross-user IDOR:** Customer A or Shop A guessing a `debtId` or `customerId` from Shop B must receive `403`/`404` and zero data leakage.
2. **Phone-less & unlinked-Telegram customer debts:** Creating a debt with no phone (`not_required`) adds immediately to main balance; creating with `requireConfirmation=true` when customer has no Telegram returns `inviteUrl` and excludes from balance until confirmed or 5-min forced activation.
3. **Telegram `request_contact` spoofing:** Bot rejects contact cards where `message.contact.user_id !== ctx.from.id` and rejects typed phone text during `awaiting_contact`.
4. **5–10 min stale confirmation race condition:** Concurrent `/api/debts` or cron runs must send the 5-min stale warning at most once (`updateMany` where `staleWarningSentAt: null`).
5. **Hard delete vs settled payments:** Hard-deleting a `pending`/`disputed` test debt removes its `Installment` and `Notification` rows cleanly; `seller` cannot hard-delete someone else's confirmed debt with payments.

---

### Task 1: Schema, Phone Normalization, Hardened Auth & Environment Config

**Files:**
- Modify: `prisma/schema.prisma`
- Modify: `package.json`
- Modify: `.env.example`
- Create: `src/lib/phone.ts`
- Modify: `src/lib/auth.ts`
- Test: `tests/auth-and-phone.test.ts`

**Interfaces:**
- Produces:
  - `normalizePhoneUz(input: string): string | null`
  - `encodeSession(payload: Omit<SessionPayload, "exp">): string`
  - `decodeSession(token: string | undefined): SessionPayload | null`
  - `getSession(): Promise<ActiveSession | null>` (includes `user`, `activeShop`, `shops`, `role`)
  - `canViewReports(role: Role): boolean` (returns `true` for `owner | manager | seller`)

- [ ] **Step 1: Write failing unit tests for `normalizePhoneUz`, `timingSafeEqual` session signing, and `canViewReports`**
  - Test `tests/auth-and-phone.test.ts`:
    - `normalizePhoneUz("+998 90 123 45 67") === "+998901234567"`
    - `normalizePhoneUz("901234567") === "+998901234567"`
    - `normalizePhoneUz("123") === null`
    - `decodeSession` rejects tampered signature and expired token
    - `canViewReports("seller") === true`, `canCancelDebt("seller") === false`
- [ ] **Step 2: Run test to verify failure**
  - Run: `node --test tests/auth-and-phone.test.ts` -> Expected: FAIL (module not found).
- [ ] **Step 3: Update `prisma/schema.prisma`, `.env.example`, `package.json`, `src/lib/phone.ts`, `src/lib/auth.ts`**
  - Update `prisma/schema.prisma` with `User` Telegram fields + `activeShopId`, `Customer.normalizedPhone` + `@@unique([shopId, normalizedPhone])`, `DebtEntry` confirmation & stale-timer fields (`confirmationStatus`, `confirmationRequestedAt`, `staleWarningSentAt`, `confirmedAt`, `disputeReason`, `inviteToken`, `lastReminderAt`, `lastReminderKey`), `Shop.isDemo`, plus `OtpChallenge`, `TelegramSession`, `TelegramUpdateLog`, `Notification`.
  - Remove `--accept-data-loss` from `package.json` `"build"` script; add `"test": "node --test tests/*.test.ts"` and `"bot:dev": "node scripts/bot-polling.mjs"`.
  - Add Telegram & Cron env placeholders to `.env.example`.
  - Implement `src/lib/phone.ts` and harden `src/lib/auth.ts` (`timingSafeEqual`, mandatory prod `SESSION_SECRET`, `activeShopId` selection, `canViewReports` for `seller`).
- [ ] **Step 4: Run `npx prisma generate`, `npx prisma db push` (or validate schema) and tests**
  - Run: `npx prisma generate && node --test tests/auth-and-phone.test.ts` -> Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add prisma/schema.prisma package.json .env.example src/lib/phone.ts src/lib/auth.ts tests/auth-and-phone.test.ts && git commit -m "feat: harden auth, normalize phones, and extend Prisma schema for Telegram bot"`

---

### Task 2: OTP Service, Telegram Client, and Auth Endpoints (5-Digit Code Onboarding)

**Files:**
- Create: `src/lib/telegram.ts`
- Create: `src/lib/services/otp.ts`
- Create: `src/app/api/auth/telegram-init/route.ts`
- Create: `src/app/api/auth/verify-telegram-otp/route.ts`
- Modify: `src/app/api/auth/request-otp/route.ts` (disable demo `1234` leak -> 410 Gone redirecting to Telegram OTP)
- Modify: `src/app/api/auth/verify-otp/route.ts` (disable demo `1234` bypass -> 410 Gone)
- Modify: `src/app/api/auth/me/route.ts`
- Test: `tests/otp-service.test.ts`

**Interfaces:**
- Consumes: `normalizePhoneUz`, `setSessionCookie`, `getSession`
- Produces:
  - `createOtpChallenge(params: { phone: string; fullName: string; telegramUserId: string; telegramChatId: string; linkToken?: string }): Promise<{ code: string; expiresAt: Date }>`
  - `verifyAndConsumeOtp(params: { phone?: string; linkToken?: string; code: string }): Promise<{ ok: true; userId: string } | { ok: false; error: string; status: number }>`
  - `sendTelegramMessage(chatId: string, text: string, extra?: Record<string, unknown>): Promise<boolean>`
  - `verifyTelegramWebhookSecret(headerValue: string | null): boolean`

- [ ] **Step 1: Write failing tests for OTP generation, hashing, 5-min expiry, 5-attempt lockout, and webhook secret verification**
  - Test `tests/otp-service.test.ts`: verifies 5-digit format (`/^\d{5}$/`), wrong code increments attempts and locks on 5th try, expired challenge returns 401, valid code consumes once and cannot be reused, `verifyTelegramWebhookSecret` rejects wrong token.
- [ ] **Step 2: Run test to verify failure**
  - Run: `node --test tests/otp-service.test.ts` -> Expected: FAIL.
- [ ] **Step 3: Implement `src/lib/telegram.ts`, `src/lib/services/otp.ts`, and auth API routes**
  - Disable hardcoded `"1234"` in `request-otp` / `verify-otp`; return clean `410` guiding clients to `/api/auth/verify-telegram-otp`.
  - `/api/auth/me` returns `{ authenticated, user, shop, shops, role, unreadNotificationsCount }`.
- [ ] **Step 4: Run tests**
  - Run: `node --test tests/otp-service.test.ts` -> Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add src/lib/telegram.ts src/lib/services/otp.ts src/app/api/auth/ tests/otp-service.test.ts && git commit -m "feat: add hashed 5-digit Telegram OTP service and disable hardcoded demo auth"`

---

### Task 3: Personal Cabinet, Shop Management & Demo Cleanup APIs

**Files:**
- Create: `src/app/api/profile/route.ts` (`PATCH` fullName, language)
- Create: `src/app/api/profile/telegram-toggle/route.ts` (`POST` toggle `telegramNotificationsEnabled`)
- Create: `src/app/api/shop/route.ts` (`POST` create shop, `PATCH` rename shop)
- Create: `src/app/api/shop/switch/route.ts` (`POST` switch `activeShopId`)
- Create: `src/app/api/shop/reset-demo/route.ts` (`POST` clear demo/test data for active shop, owner-only)
- Modify: `prisma/seed.mjs` (mark seeded shop `isDemo: true`, `confirmationStatus: "confirmed"`, `normalizedPhone` populated)
- Test: `tests/cabinet-isolation.test.ts`

**Interfaces:**
- Consumes: `getSession`, `setSessionCookie`
- Produces: REST endpoints for profile editing, shop creation/renaming/switching, and owner-scoped demo cleanup.

- [ ] **Step 1: Write failing integration tests for cross-shop isolation, non-owner rename rejection (`403`), and scoped `reset-demo`**
  - Verify Shop A's `reset-demo` never touches Shop B's records; `seller` receives `403` on `PATCH /api/shop` and `POST /api/shop/reset-demo`.
- [ ] **Step 2: Run test to verify failure**
  - Run: `node --test tests/cabinet-isolation.test.ts` -> Expected: FAIL.
- [ ] **Step 3: Implement profile & shop routes and update `prisma/seed.mjs`**
- [ ] **Step 4: Run tests**
  - Run: `node --test tests/cabinet-isolation.test.ts` -> Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add src/app/api/profile/ src/app/api/shop/ prisma/seed.mjs tests/cabinet-isolation.test.ts && git commit -m "feat: add isolated user profile, shop management, and scoped demo reset APIs"`

---

### Task 4: Debt Lifecycle, Two-Way Confirmation, 5-Min Stale Alerts, Hard Delete & Dual Notifications

**Files:**
- Create: `src/lib/services/notifications.ts`
- Create: `src/lib/services/debts.ts`
- Modify: `src/lib/ai-parser.ts` (add `"X oy / oyda"` parsing)
- Modify: `src/app/api/debts/route.ts` (`GET` splits active vs `pendingEntries`, evaluates 5-min stale warnings; `POST` supports `requireConfirmation`, optional phone, `[1,3,6,12]` installments)
- Create: `src/app/api/debts/[id]/route.ts` (`PATCH` edit & resend `pending`/`disputed`; `DELETE` hard delete)
- Create: `src/app/api/debts/[id]/activate-without-confirm/route.ts` (`POST`)
- Create: `src/app/api/debts/[id]/resend-confirmation/route.ts` (`POST`)
- Modify: `src/app/api/debts/[id]/payments/route.ts` (block `pending`/`disputed`, expired shop check, single `$transaction`, dual receipt)
- Modify: `src/app/api/customers/[id]/route.ts` (exclude `pending`/`disputed` from `balanceUzs`/`balanceUsd`)
- Create: `src/app/api/my-debts/route.ts`, `src/app/api/my-debts/[id]/confirm/route.ts`, `src/app/api/my-debts/[id]/dispute/route.ts`
- Create: `src/app/api/notifications/route.ts`, `src/app/api/notifications/read/route.ts`
- Create: `src/app/api/reminders/send/route.ts`, `src/app/api/cron/reminders/route.ts`, `src/app/api/cron/stale-confirmations/route.ts`
- Modify: `src/app/api/reports/export/route.ts` (exclude `pending`/`disputed` from confirmed balance totals; open to `seller`)
- Test: `tests/debts-confirmation.test.ts`

**Interfaces:**
- Consumes: `normalizePhoneUz`, `notifyUser`, `sendTelegramMessage`, `getSession`
- Produces:
  - `createShopDebt(...)`, `editAndResendDebt(...)`, `hardDeleteDebt(...)`, `confirmCustomerDebt(...)`, `disputeCustomerDebt(...)`, `activateDebtWithoutConfirm(...)`, `resendDebtConfirmation(...)`, `processStaleConfirmations(...)`, `runDailyDueReminders(...)`, `getShopForecastReport(shopId)`

- [ ] **Step 1: Write failing tests covering balance isolation, payment blocking, 5-min stale warning + 2 actions, customer IDOR, edit+resend, hard delete, and `"2 oyda"` parsing**
  - Assert `pending` debt is NOT in `summary.totalUzs`; `not_required` debt IS in `summary.totalUzs`.
  - Assert `POST /api/debts/[id]/payments` returns `400` while `confirmationStatus === "pending"`.
  - Assert `processStaleConfirmations` flags debts older than 5 min exactly once and `activateDebtWithoutConfirm` moves it to main balance.
  - Assert Customer B cannot confirm/dispute Customer A's debt (`403`/`404`).
- [ ] **Step 2: Run test to verify failure**
  - Run: `node --test tests/debts-confirmation.test.ts` -> Expected: FAIL.
- [ ] **Step 3: Implement `notifications.ts`, `debts.ts`, `ai-parser.ts`, and all debt/my-debts/notification/reminder API routes**
- [ ] **Step 4: Run tests**
  - Run: `node --test tests/debts-confirmation.test.ts` -> Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add src/lib/services/ src/lib/ai-parser.ts src/app/api/debts/ src/app/api/customers/ src/app/api/my-debts/ src/app/api/notifications/ src/app/api/reminders/ src/app/api/cron/ src/app/api/reports/ tests/debts-confirmation.test.ts && git commit -m "feat: add two-way debt confirmation, 5-min stale alerts, hard delete, and dual reminders"`

---

### Task 5: Telegram Bot Webhook Handler & Local Polling Dev Script

**Files:**
- Create: `src/lib/services/bot-handler.ts`
- Create: `src/app/api/telegram/webhook/route.ts`
- Create: `scripts/bot-polling.mjs`
- Test: `tests/telegram-bot.test.ts`

**Interfaces:**
- Consumes: `createOtpChallenge`, `sendTelegramMessage`, `verifyTelegramWebhookSecret`, `createShopDebt`, `confirmCustomerDebt`, `disputeCustomerDebt`, `activateDebtWithoutConfirm`, `resendDebtConfirmation`, `getShopForecastReport`
- Produces: `handleTelegramUpdate(update: TelegramUpdate): Promise<void>`

- [ ] **Step 1: Write failing unit/integration tests for bot flows**
  - Test `/start` onboarding (`awaiting_name` -> rejects typed phone text -> rejects foreign `contact.user_id !== from.id` -> accepts own `contact` and returns 5-digit OTP).
  - Test `/start inv_<token>` attaches pending debts and sends inline `[✅ Tasdiqlayman]` / `[❌ Rad etish]`.
  - Test callback buttons for customer confirm/dispute and staff 5-min stale warning (`[✅ Qarz ro'yxatiga qo'shish]` & `[📩 Mijozga yana eslatma yuborish]`).
  - Test `seller` accessing `"📊 Hisobot va tahlil"` and duplicate `update_id` idempotency.
- [ ] **Step 2: Run test to verify failure**
  - Run: `node --test tests/telegram-bot.test.ts` -> Expected: FAIL.
- [ ] **Step 3: Implement `src/lib/services/bot-handler.ts`, `/api/telegram/webhook`, and `scripts/bot-polling.mjs`**
- [ ] **Step 4: Run tests**
  - Run: `node --test tests/telegram-bot.test.ts` -> Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add src/lib/services/bot-handler.ts src/app/api/telegram/webhook/route.ts scripts/bot-polling.mjs tests/telegram-bot.test.ts && git commit -m "feat: implement Telegram bot webhook handler and onboarding/confirmation flows"`

---

### Task 6: Remove Scanner & Voice UI, Build Hardened App UI, Customer Cabinet & Settings

**Files:**
- Delete: `src/app/app/scan/page.tsx`, `src/app/api/ai/scan-ledger/route.ts`
- Modify: `src/app/login/page.tsx` (Telegram deep-link + 5-digit OTP input, zero demo presets/buttons)
- Modify: `src/components/AppShell.tsx` (real session loading, Notifications bell/drawer, Customer `"Qarzlarim"`, Kabinet `/app/settings`, `Hisobotlar` visible to `seller`, Scanner removed)
- Create: `src/components/DebtModal.tsx` (replaces `VoiceDebtModal.tsx` — no mic/voice, `[1, 3, 6, 12]` oy installments, optional phone + two-way trust/reminder hint, toggle confirmation mode, edit mode for `pending`/`disputed`)
- Delete: `src/components/VoiceDebtModal.tsx`
- Modify: `src/app/app/page.tsx` (Ledger + separate `"Tasdiqlanishi kutilmoqda"` section with 5-min warning actions, edit & hard delete buttons, payment disabled on `pending`/`disputed`, no voice/scan buttons)
- Create: `src/app/app/my-debts/page.tsx` (Customer cabinet: pending confirm/dispute, disputed, confirmed active debts across shops, payment history, notifications)
- Create: `src/app/app/settings/page.tsx` (Personal cabinet: edit name/lang, Telegram toggle, create/rename/switch shop, owner demo reset)
- Modify: `src/components/PaymentSmsModals.tsx` (Telegram + In-App reminder sending via `/api/reminders/send` + SMS fallback)
- Modify: `src/app/app/reports/page.tsx`, `staff/page.tsx`, `suppliers/page.tsx`, `ai/page.tsx`, `customers/[id]/page.tsx` (remove hardcoded `role="owner"`, show forecast on reports, update `suppliers` to `DebtModal`)
- Modify: `src/app/page.tsx`, `src/lib/i18n.ts`, `src/app/manifest.ts` (update copy to reflect clean Qarz AI + Telegram bot without broken voice/scanner claims)

- [ ] **Step 1: Delete `/app/scan`, `/api/ai/scan-ledger`, and `VoiceDebtModal.tsx`; update `i18n.ts`, `manifest.ts`, `page.tsx`**
- [ ] **Step 2: Implement `/login`, `AppShell.tsx`, `DebtModal.tsx`, and `PaymentSmsModals.tsx`**
- [ ] **Step 3: Update `/app/page.tsx`, create `/app/my-debts/page.tsx` & `/app/settings/page.tsx`, and fix hardcoded session props across `reports`, `staff`, `suppliers`, `ai`, `customers/[id]`**
- [ ] **Step 4: Run `npm run lint` and `npm run build` (with `npx prisma generate`)**
  - Expected: 0 TypeScript/Next.js build errors, 0 ESLint errors.
- [ ] **Step 5: Commit**
  - `git add -A && git commit -m "feat: add customer cabinet, settings, confirmation UI, and remove scanner/voice"`

---

### Task 7: Full E2E Playwright, Security Isolation & Accessibility Verification

**Files:**
- Modify: `e2e/qarz-ai.spec.ts`

- [ ] **Step 1: Update `e2e/qarz-ai.spec.ts` for real multi-user Telegram OTP onboarding, isolation, confirmation lifecycle, 5-min stale warning, `1/3/6/12` installments, `seller` report access, demo reset, and absence of scanner/voice**
  - Test A: Landing page renders cleanly & passes WCAG 2A/2AA (`AxeBuilder`), zero console/page errors.
  - Test B: `/login` has zero pre-filled demo numbers / no `Tezkor demo kirish`; wrong 5-digit OTP fails.
  - Test C: Shop Owner registers via simulated Telegram webhook `request_contact` + 5-digit OTP -> opens shop -> creates 2 debts (`not_required` -> appears in main balance immediately; `pending` -> stays in `"Tasdiqlanishi kutilmoqda"` and excluded from balance, payment blocked).
  - Test D: Customer registers via Telegram OTP -> logs into `/app/my-debts` -> sees ONLY their own debts (zero Shop B leak), confirms debt -> Shop balance updates and payment succeeds; disputes debt -> Shop edits & resends; hard-deletes test debt.
  - Test E: 5-min stale confirmation banner shows both `[Qarz ro'yxatiga qo'shish]` and `[Mijozga yana eslatma yuborish]` and works; `seller` can access `/app/reports`.
  - Test F: Mobile viewport (`390x844`) zero horizontal overflow.
- [ ] **Step 2: Run full verification suite (`node --test`, `npm run lint`, `npm run build`, `npx playwright test`)**
  - Expected: All unit/integration tests, lint, build, and Playwright E2E tests pass 100%.
- [ ] **Step 3: Commit**
  - `git add e2e/qarz-ai.spec.ts && git commit -m "test: verify Telegram bot, tenant isolation, confirmation, and E2E flows"`
