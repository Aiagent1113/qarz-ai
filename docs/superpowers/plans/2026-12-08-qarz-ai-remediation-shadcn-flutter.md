# Qarz AI — Kamchiliklarni Tuzatish, Web `shadcn/ui` va Flutter `shadcn_ui` (Light/Dark Mode) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix all P0/P1 audit findings in `Qarz AI`, migrate the entire Next.js web application to `shadcn/ui` with seamless Light (white) & Dark (black) theme switching (`next-themes` + OKLCH tokens), and replace the Capacitor WebView Android wrapper with a native Flutter mobile application built on `shadcn_ui` (`^0.61.2`) supporting Light & Dark modes.

**Architecture:** Three coordinated workstreams built bottom-up:
1. **Backend, Auth, AI & Audit Remediation:** Harden Next.js route protection (`src/middleware.ts`), introduce a safe HTTP/JSON client wrapper (`src/lib/http.ts`), fix Gemini model configuration & add rate-limiting + prompt-injection guards, fix USD error formatting, unify Uzbek copy/metadata/FAQ, and configure ESLint.
2. **Next.js Web UI (`shadcn/ui` + Light/Dark Mode):** Initialize `shadcn/ui` on Tailwind CSS v4 (`components.json`, `src/app/globals.css` OKLCH `:root` & `.dark`), wrap app in `next-themes` `ThemeProvider`, and migrate `/`, `/login`, `AppShell`, modals, and all `/app/*` routes to accessible `shadcn/ui` components with zero hardcoded hex colors.
3. **Native Flutter Mobile App (`mobile/` with `shadcn_ui` + Light/Dark Mode):** Scaffold a layered MVVM Flutter app (`data/services`, `data/repositories`, `domain/models`, `ui/core`, `ui/features/*`) using `ShadApp.router` (`go_router`), `ShadThemeData` (light & dark color schemes matching the web brand), bearer/cookie session persistence, and core shopkeeper + customer debt flows talking to the existing Next.js `/api/*` backend.

**Tech Stack:** Next.js 15 (`App Router`), React 19, Tailwind CSS v4, `shadcn/ui` + `next-themes` + `zod` + `react-hook-form`, Prisma 6.5 (PostgreSQL), Node `node:test`, Playwright + `@axe-core/playwright`; Flutter SDK + `shadcn_ui: ^0.61.2` + `go_router` + `http` + `flutter_secure_storage`.

**Audit Baseline:** [qarz_ai_audit_report.md](file:///C:/Users/User/.gemini/antigravity/brain/3a9db5dc-ec40-45da-8ab7-b489049827e8/qarz_ai_audit_report.md)

---

## Global Constraints
- **Zero raw `res.json()` calls without checking `res.ok` / `content-type`:** All frontend requests must use a shared safe fetch helper so HTTP `500`/empty responses never leak `Unexpected end of JSON input`.
- **Server-side route protection:** Unauthenticated requests to `/app` and `/app/*` must redirect to `/login` before rendering any dashboard shell.
- **No hardcoded colors in Web or Flutter UI:** Every surface, text, border, status badge, and chart must use semantic `shadcn/ui` tokens (`bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `border-border` on Web; `ShadTheme.of(context).colorScheme` on Flutter) so Light (white) and Dark (black) modes stay high-contrast (WCAG AA `>= 4.5:1`).
- **No manual `dark:` overrides in Web components** and **no `space-x-*`/`space-y-*`** (use `flex`/`grid` with `gap-*`, `FieldGroup`/`Field`, mandatory `DialogTitle`/`SheetTitle`).
- **Accessibility:** Remove `maximumScale: 1` from `src/app/layout.tsx`; mobile tap targets `>= 44px`; keep `@axe-core/playwright` `critical`/`serious` violations at `0` in **both** Light and Dark modes.
- **Preserve existing business invariants:** 5-digit Telegram OTP, two-way debt confirmation isolation (`pending`/`disputed` excluded from balances and payments), `[1, 3, 6, 12]` installments, optimistic payment locking, and cross-shop RBAC.

## Review Focus (Failure Modes to Pin With Tests)
1. **HTTP 500 / Empty Body / HTML Error Resilience:** When `/api/auth/me` or `/api/auth/verify-telegram-otp` returns `500` with an empty body or HTML, UI must show a clean localized Uzbek error or redirect cleanly—never an unhandled `SyntaxError`.
2. **Unauthenticated `/app/*` SSR Access:** Requesting `/app`, `/app/ai`, `/app/settings` without a valid signed `qarz_ai_session` cookie must return `307`/`302` to `/login`.
3. **AI Prompt Injection & Abuse:** Oversized questions (`> 500` chars), prompt-override payloads, or rapid bursts (`> 10 req/min`) to `/api/ai/advisor` and `/api/ai/parse-debt` must be truncated/sanitized or return `429`.
4. **Theme Persistence & Zero Contrast Regressions:** Switching between Light (white), Dark (black), and System themes on Web (`localStorage` + `<html>.dark`) and Flutter (`ShadThemeMode` / `ThemeMode`) must persist across reloads and maintain readable text/inputs/badges on every screen.
5. **Flutter Auth & Decimal/Currency Precision:** UZS (integer so‘m) and USD (integer cents) formatting/parsing in Flutter must match `src/lib/format.ts` (`$10.50` -> `1050` minor units) with zero floating-point drift, and expired sessions (`401`) must route cleanly back to `/login`.

---

## Phase 1: P0/P1 Kamchiliklarni Tuzatish (Backend, Auth, AI, Hygiene)

### Task 1: Server-side Auth Middleware (`src/middleware.ts`) & Safe Fetch (`src/lib/http.ts`)

**Files:**
- Create: `src/lib/http.ts`
- Create: `src/middleware.ts`
- Modify: `src/app/login/page.tsx:18-60`
- Modify: `src/components/AppShell.tsx:77-115`
- Test: `tests/http-and-middleware.test.ts`
- Test: `e2e/qarz-ai.spec.ts`

**Interfaces:**
- Produces:
  - `safeFetchJson<T>(input: RequestInfo | URL, init?: RequestInit): Promise<{ ok: true; status: number; data: T } | { ok: false; status: number; error: string }>`
  - `middleware(req: NextRequest): NextResponse` (Edge-compatible cookie signature check or Web Crypto HMAC verification for `/app/:path*`)

- [ ] **Step 1: Write failing tests for `safeFetchJson` (empty 500 body, HTML 502 body, valid JSON error) and `/app` unauthenticated redirect**
  - Unit test in `tests/http-and-middleware.test.ts` mocking `fetch` responses (`status: 500, text: ""`, `status: 502, text: "<html>..."`, `status: 400, json: { error: "Kod xato" }`).
  - E2E assertion in `e2e/qarz-ai.spec.ts`: navigating to `/app` without session cookie redirects URL to `/login`.
- [ ] **Step 2: Run tests to verify failure**
  - Run: `npm test` -> Expected: FAIL (`src/lib/http.ts` not found).
- [ ] **Step 3: Implement `src/lib/http.ts`, Edge-safe `src/middleware.ts`, and wire into `src/app/login/page.tsx` and `src/components/AppShell.tsx`**
  - In `src/lib/http.ts`, read `res.text()`, safely parse JSON only if non-empty & valid JSON, and fall back to localized Uzbek status messages on `500+`.
  - In `src/middleware.ts`, check `qarz_ai_session` presence/expiry/HMAC using `crypto.subtle` (Edge runtime compatible) for `/app/:path*` and redirect invalid/missing sessions to `/login`.
  - Update `AppShell.tsx` and `login/page.tsx` (and later all fetch calls across `src/app/app/**`) to use `safeFetchJson`.
- [ ] **Step 4: Run tests to verify pass**
  - Run: `npm test && npx tsc --noEmit` -> Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add src/lib/http.ts src/middleware.ts src/app/login/page.tsx src/components/AppShell.tsx tests/http-and-middleware.test.ts && git commit -m "fix(auth): add middleware guard for /app and safe JSON fetch error handling"`

---

### Task 2: AI Model Configuration, Rate Limiting, Prompt-Injection Guard & USD Error Fix

**Files:**
- Create: `src/lib/rate-limit.ts`
- Modify: `src/app/api/ai/advisor/route.ts:18-155`
- Modify: `src/lib/ai-parser.ts:149-190`
- Modify: `src/app/api/auth/telegram-init/route.ts`
- Modify: `src/app/api/auth/verify-telegram-otp/route.ts`
- Modify: `src/lib/services/debts.ts:1020-1027`
- Test: `tests/ai-and-ratelimit.test.ts`

**Interfaces:**
- Produces:
  - `checkRateLimit(key: string, limit: number, windowMs: number): { allowed: boolean; retryAfterSec: number }`
  - `sanitizeAiInput(text: string, maxLen?: number): string`
  - Env-configurable `GEMINI_MODEL` (default `"gemini-2.5-flash"`, replacing invalid `"gemini-3.5-flash-lite"`).

- [ ] **Step 1: Write failing tests for rate limiter, AI input sanitization/length cap, and USD formatted overpayment error**
  - Test `tests/ai-and-ratelimit.test.ts`: verifies 11th request within window returns `allowed: false`, input >500 chars is truncated and control quotes stripped, and `recordDebtPayment` overpayment on `$10.00` USD debt returns `"$10"` (not `"1000"`).
- [ ] **Step 2: Run tests to verify failure**
  - Run: `npm test` -> Expected: FAIL.
- [ ] **Step 3: Implement `src/lib/rate-limit.ts`, harden `advisor/route.ts` & `ai-parser.ts`, rate-limit auth endpoints, and fix `debts.ts:1025`**
  - Replace hardcoded `gemini-3.5-flash-lite` with `process.env.GEMINI_MODEL || "gemini-2.5-flash"`.
  - Wrap user input in XML/delimiters (`<user_question>...</user_question>`) with strict length limits (`500` chars).
  - Return HTTP `429` with `Retry-After` when rate limit exceeded.
  - Format `remaining` via `formatMoney(remaining, freshDebt.currency)` in `src/lib/services/debts.ts:1025`.
- [ ] **Step 4: Run tests**
  - Run: `npm test && npx tsc --noEmit` -> Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add src/lib/rate-limit.ts src/app/api/ai/ src/lib/ai-parser.ts src/app/api/auth/ src/lib/services/debts.ts tests/ai-and-ratelimit.test.ts && git commit -m "fix(security,ai): add rate limiting, prompt guards, valid Gemini model, and formatted USD errors"`

---

### Task 3: Metadata, Accessibility, Uzbek Orthography, FAQ Section & ESLint Config

**Files:**
- Create: `eslint.config.mjs`
- Modify: `src/app/layout.tsx:10-27`
- Modify: `src/app/page.tsx`
- Modify: `src/lib/i18n.ts`
- Modify: `.env.example`

- [ ] **Step 1: Configure ESLint (`eslint.config.mjs`) for Next.js 15 + TypeScript**
  - Ensure `npm run lint` executes non-interactively and exits `0`.
- [ ] **Step 2: Fix `src/app/layout.tsx` metadata & viewport**
  - Update `<title>` from `"Qarz AI — Ovozli AI qarz daftari"` to `"Qarz AI — Ikki tomonlama ishonchli qarz daftari"`.
  - Remove `maximumScale: 1` from `viewport` so pinch-to-zoom works (WCAG 1.4.4).
- [ ] **Step 3: Fix `#faq` link and unify Uzbek orthography (`src/app/page.tsx`, `src/lib/i18n.ts`)**
  - Add a real `#faq` accordion/section above `<footer>` on `/` (with 4–5 key questions: Telegram tasdiqlash, xavfsizlik, bo‘lib to‘lash, narx) OR remove dead `#faq` link. (Adding real FAQ section boosts conversion and fixes the anchor!)
  - Standardize Uzbek apostrophes (`‘` / `’`) and replace `"rassrochka"` with `"bo‘lib to‘lash"`.
  - Update `.env.example` with `GEMINI_MODEL` and clear local PostgreSQL setup instructions.
- [ ] **Step 4: Verify lint, typecheck, and E2E**
  - Run: `npm run lint && npx tsc --noEmit && npm test` -> Expected: PASS (`0` errors).
- [ ] **Step 5: Commit**
  - `git add eslint.config.mjs src/app/layout.tsx src/app/page.tsx src/lib/i18n.ts .env.example && git commit -m "chore(dx,a11y): configure ESLint, fix viewport zoom, metadata title, FAQ, and Uzbek copy"`

### Checkpoint: Phase 1 Complete
- [ ] `npm test` passes 100%
- [ ] `npm run lint` passes non-interactively
- [ ] `npx tsc --noEmit` exits 0
- [ ] `/app` redirects unauthenticated requests to `/login`

---

## Phase 2: Web UI ni `shadcn/ui` ga O‘tkazish + Oq (Light) va Qora (Dark) Rejim

### Task 4: Initialize `shadcn/ui`, OKLCH Light/Dark Tokens & `next-themes`

**Files:**
- Create: `components.json`
- Create: `src/lib/utils.ts` (`cn()` helper)
- Create: `src/components/theme-provider.tsx`
- Create: `src/components/mode-toggle.tsx`
- Create: `src/components/ui/*` (core shadcn primitives)
- Modify: `package.json` (`next-themes`, `clsx`, `tailwind-merge`, `class-variance-authority`, `zod`, `react-hook-form`, `@hookform/resolvers`)
- Modify: `src/app/globals.css`
- Modify: `src/app/layout.tsx`

**Interfaces:**
- Produces:
  - `cn(...inputs: ClassValue[]): string` in `@/lib/utils`
  - `<ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>`
  - `<ModeToggle />` (switches `light` / `dark` / `system` with accessible label & `min-h-11 min-w-11` tap target)
  - Tailwind v4 `@theme inline` + `:root` (pure crisp white/warm-paper Light mode `#FFFFFF` / `oklch(1 0 0)`) and `.dark` (deep black/charcoal Dark mode `oklch(0.145 0 0)` with `#2DD4BF` / teal-400 primary contrast).

- [ ] **Step 1: Initialize `shadcn/ui` and install `next-themes` + form dependencies**
  - Run: `npx shadcn@latest init -y` (verify Tailwind v4 + `@/*` alias in `components.json`), then `npm install next-themes zod react-hook-form @hookform/resolvers`.
  - Add base UI primitives: `npx shadcn@latest add button card input label badge dialog sheet tabs table select dropdown-menu alert separator avatar field tooltip`.
- [ ] **Step 2: Configure `src/app/globals.css` with Light (`:root`) and Dark (`.dark`) OKLCH semantic variables**
  - Define `--background`, `--foreground`, `--card`, `--primary` (Teal `#0F766E` in light, bright Teal `#2DD4BF` in dark with dark foreground), `--destructive`, `--border`, `--muted`, `--sidebar-*`, and `--chart-1..5`.
- [ ] **Step 3: Wire `ThemeProvider` into `src/app/layout.tsx` (`suppressHydrationWarning` on `<html>`) and build `ModeToggle`**
  - Ensure `body` uses `bg-background text-foreground` with zero hardcoded `#F7F7F5` / `#111214`.
- [ ] **Step 4: Build & verify CSS compilation**
  - Run: `npx tsc --noEmit && npm run build` -> Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add components.json package.json package-lock.json src/app/globals.css src/app/layout.tsx src/lib/utils.ts src/components/theme-provider.tsx src/components/mode-toggle.tsx src/components/ui/ && git commit -m "feat(ui): initialize shadcn/ui with OKLCH Light and Dark mode theme system"`

---

### Task 5: Migrate Landing Page (`/`) & Login Page (`/login`) to `shadcn/ui`

**Files:**
- Modify: `src/app/page.tsx`
- Modify: `src/app/login/page.tsx`
- Modify: `e2e/qarz-ai.spec.ts`

- [ ] **Step 1: Refactor `src/app/page.tsx` with `shadcn/ui` (`Button`, `Card`, `Badge`, `Accordion`/FAQ, `ModeToggle`)**
  - Add `<ModeToggle />` and mobile sheet navigation (`Sheet` + `SheetTitle`) in the header so mobile users can also jump to sections (`#features`, `#pricing`, `#faq`).
  - Replace all raw hex classes (`bg-[#F7F7F5]`, `bg-white`, `text-[#111214]`, `border-[#E5E5E0]`) with semantic tokens (`bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-primary`).
  - Add the `#faq` section using `shadcn/ui` `Accordion` (`npx shadcn@latest add accordion`).
- [ ] **Step 2: Refactor `src/app/login/page.tsx` with `shadcn/ui` `Card`, `FieldGroup`/`Field`, `Input`, `Button`, `Alert`, and Zod + `react-hook-form`**
  - Show clear inline Uzbek validation feedback below inputs (`FieldError` / `aria-invalid`) instead of silently disabling the submit button without explanation.
  - Enforce `min-h-11` (`>=44px`) on `"Telegram bot orqali kod olish"` and `"Tasdiqlash va kirish"` buttons.
  - Include `<ModeToggle />` in top-right corner.
- [ ] **Step 3: Update `e2e/qarz-ai.spec.ts` to run `@axe-core/playwright` in BOTH Light and Dark modes on `/` and `/login`**
  - Toggle dark mode via `<ModeToggle />` or `document.documentElement.classList.add('dark')` and assert `seriousOrCritical === []`.
- [ ] **Step 4: Run E2E & typecheck**
  - Run: `npx tsc --noEmit && npm run build && npx playwright test` -> Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add src/app/page.tsx src/app/login/page.tsx src/components/ui/accordion.tsx e2e/qarz-ai.spec.ts && git commit -m "feat(ui): migrate landing and login pages to shadcn/ui with dark mode and inline validation"`

---

### Task 6: Migrate `AppShell`, Modals (`DebtModal`, `PaymentSmsModals`) & All `/app/*` Pages to `shadcn/ui`

**Files:**
- Modify: `src/components/AppShell.tsx`
- Modify: `src/components/DebtModal.tsx`
- Modify: `src/components/PaymentSmsModals.tsx`
- Modify: `src/app/app/page.tsx`
- Modify: `src/app/app/customers/[id]/page.tsx`
- Modify: `src/app/app/suppliers/page.tsx`
- Modify: `src/app/app/my-debts/page.tsx`
- Modify: `src/app/app/ai/page.tsx`
- Modify: `src/app/app/reports/page.tsx`
- Modify: `src/app/app/staff/page.tsx`
- Modify: `src/app/app/settings/page.tsx`

- [ ] **Step 1: Upgrade `AppShell.tsx` to responsive `shadcn/ui` Sidebar + Mobile Sheet + Notification Popover/Sheet + `<ModeToggle />`**
  - Ensure all navigation items, notification drawer (`Sheet` with `SheetTitle`), and shop switcher (`Select` inside `SelectGroup`) adapt automatically to Light & Dark modes.
- [ ] **Step 2: Upgrade `DebtModal.tsx` and `PaymentSmsModals.tsx` to `shadcn/ui` `Dialog` (`DialogTitle` mandatory) + `FieldGroup` + `Select` + `Button`**
  - Replace hardcoded white/gray backgrounds and manual modal backdrops with accessible Radix `Dialog` (keyboard `Esc`, focus trap, dark-mode surface).
- [ ] **Step 3: Migrate `/app`, `/app/customers/[id]`, `/app/suppliers`, `/app/my-debts`, `/app/reports`, `/app/staff`, `/app/settings`, `/app/ai`**
  - Dashboard & Lists: `Card`, `Tabs`, `Table` (desktop) / `Card` (mobile), `Badge` variants for `confirmed`, `pending`, `disputed`, `overdue`.
  - AI page (`/app/ai`): chat bubble surface using semantic `bg-muted` / `bg-primary text-primary-foreground` tokens and clear loading/error states.
  - Reports (`/app/reports`): semantic chart tokens (`--chart-1..5`) + printable light override (`@media print`).
  - Settings (`/app/settings`): add explicit Theme preference selector (`Yorug‘ (Oq)`, `Qora (Dark)`, `Tizim bo‘yicha`) synced with `useTheme()`.
- [ ] **Step 4: Verify zero hardcoded light-only hex colors remain and build cleanly**
  - Run: `npx tsc --noEmit && npm run build && npm run lint && npx playwright test` -> Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add src/components/ src/app/app/ && git commit -m "feat(ui): migrate all /app dashboard, modals, and subpages to shadcn/ui with Light/Dark mode"`

### Checkpoint: Phase 2 Complete
- [ ] All Web pages work seamlessly in Light (white) and Dark (black) modes
- [ ] Zero raw hex colors blocking dark mode in `src/app/` or `src/components/`
- [ ] Playwright + Axe passes in both Light and Dark themes

---

## Phase 3: Native Flutter Mobil Ilova (`mobile/`) — `shadcn_ui` + Light/Dark Mode

### Task 7: Scaffold Flutter Project & Backend Bearer Auth Support

> **Why Backend Auth Support?** Currently `src/lib/auth.ts` reads `qarz_ai_session` only from `cookies()`. Adding `Authorization: Bearer <token>` support (using the exact same HMAC-SHA256 `decodeSession` verification!) and returning `token` in `POST /api/auth/verify-telegram-otp` lets the native Flutter app authenticate cleanly without fragile WebView cookie jars.

**Files:**
- Modify: `src/lib/auth.ts` (`getSession()` checks `Authorization: Bearer ...` header as fallback after cookie)
- Modify: `src/app/api/auth/verify-telegram-otp/route.ts` (include `sessionToken` in JSON response alongside `Set-Cookie`)
- Create: `mobile/` (via `flutter create --org uz.qarzai --project-name qarz_ai_mobile mobile`)
- Create: `mobile/pubspec.yaml` (`shadcn_ui: ^0.61.2`, `go_router`, `http`, `flutter_secure_storage`, `shared_preferences`, `url_launcher`, `intl`, `lucide_icons_flutter` or shadcn built-in `LucideIcons`)
- Test: `tests/auth-and-phone.test.ts` (Bearer token parity test)

- [ ] **Step 1: Add Bearer header support to `src/lib/auth.ts` + test in `tests/auth-and-phone.test.ts`**
  - Verify both cookie and `Authorization: Bearer <token>` resolve the same `SessionPayload`.
- [ ] **Step 2: Scaffold `mobile/` Flutter project and configure `shadcn_ui` (`^0.61.2`)**
  - Run `flutter create --org uz.qarzai --project-name qarz_ai_mobile mobile` and `flutter pub add shadcn_ui go_router http flutter_secure_storage shared_preferences url_launcher intl`.
- [ ] **Step 3: Create `mobile/lib/ui/core/theme/app_theme.dart` & `ThemeController` (`ChangeNotifier`)**
  - Configure `ShadApp.router` with:
    - `theme`: `ShadThemeData(brightness: Brightness.light, colorScheme: ShadZincColorScheme.light(primary: Color(0xFF0F766E), ...))` (crisp white background)
    - `darkTheme`: `ShadThemeData(brightness: Brightness.dark, colorScheme: ShadZincColorScheme.dark(primary: Color(0xFF2DD4BF), background: Color(0xFF09090B), ...))` (deep black/obsidian Dark mode)
    - `themeMode`: persisted via `SharedPreferences` (`ThemeMode.system` / `ThemeMode.light` / `ThemeMode.dark`).
- [ ] **Step 4: Run `flutter analyze` and `npm test`**
  - Run: `npm test && cd mobile && flutter analyze` -> Expected: PASS (`0` issues).
- [ ] **Step 5: Commit**
  - `git add src/lib/auth.ts src/app/api/auth/verify-telegram-otp/route.ts tests/auth-and-phone.test.ts mobile/ && git commit -m "feat(mobile): scaffold Flutter app with shadcn_ui Light/Dark theme and Bearer API auth"`

---

### Task 8: Flutter Data Layer (`ApiClient`, Auth, Debts & Customer Repositories)

**Files:**
- Create: `mobile/lib/data/services/api_client.dart`
- Create: `mobile/lib/data/services/secure_storage_service.dart`
- Create: `mobile/lib/domain/models/session_model.dart`
- Create: `mobile/lib/domain/models/debt_model.dart`
- Create: `mobile/lib/data/repositories/auth_repository.dart`
- Create: `mobile/lib/data/repositories/debt_repository.dart`
- Create: `mobile/lib/ui/core/format/money_format.dart`
- Test: `mobile/test/money_format_test.dart`
- Test: `mobile/test/api_client_test.dart`

- [ ] **Step 1: Write failing Dart unit tests for `MoneyFormat` (UZS & USD formatting/parsing) and `ApiClient` (500 empty body & 401 handling)**
- [ ] **Step 2: Run `cd mobile && flutter test` to verify failure**
- [ ] **Step 3: Implement `ApiClient` (safe JSON decode, Bearer header injection, `401` session expiration callback), domain models, and repositories**
- [ ] **Step 4: Run `cd mobile && flutter test && flutter analyze`**
  - Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add mobile/lib/data/ mobile/lib/domain/ mobile/lib/ui/core/format/ mobile/test/ && git commit -m "feat(mobile): add Flutter data layer, repositories, and safe API client"`

---

### Task 9: Flutter `shadcn_ui` Screens (Login, Dashboard, Debt Sheet, My Debts, AI Advisor, Settings + Theme Switcher)

**Files:**
- Create: `mobile/lib/ui/core/router/app_router.dart` (`go_router` with auth redirect guard)
- Create: `mobile/lib/ui/core/widgets/app_scaffold.dart` (bottom nav + top theme toggle + shop switcher)
- Create: `mobile/lib/ui/features/auth/login_screen.dart` (`ShadCard`, `ShadInput`, `ShadButton`, Telegram deep link via `url_launcher`)
- Create: `mobile/lib/ui/features/debts/debts_screen.dart` (KPI summary `ShadCard`s, filter `ShadTabs`, search `ShadInput`, debt list, `ShadBadge` status, FAB/Add Debt `ShadDialog`/`ShadSheet`, Payment & Reminder sheets)
- Create: `mobile/lib/ui/features/my_debts/my_debts_screen.dart` (Customer cabinet: confirm/dispute actions via `ShadButton` + `ShadDialog`)
- Create: `mobile/lib/ui/features/ai/ai_screen.dart` (AI Financial Advisor chat UI using `ShadCard`/`ShadInput`)
- Create: `mobile/lib/ui/features/settings/settings_screen.dart` (Profile, Shop switch, **Oq / Qora (Dark) / Tizim** `ShadSelect` theme toggle, Telegram notification switch, Logout)
- Test: `mobile/test/widget_theme_test.dart` (renders Login & Settings in both `Brightness.light` and `Brightness.dark`)

- [ ] **Step 1: Write widget tests verifying Light and Dark theme rendering and theme-switch state update**
- [ ] **Step 2: Implement `go_router` auth guard + `AppScaffold` + all 5 core screens using `shadcn_ui` widgets (`ShadButton`, `ShadCard`, `ShadInput`, `ShadSelect`, `ShadBadge`, `ShadDialog`, `ShadTabs`, `ShadToast`)**
- [ ] **Step 3: Run `cd mobile && flutter analyze && flutter test`**
  - Expected: PASS (`0` analyzer warnings, all widget & unit tests pass).
- [ ] **Step 4: Build Android APK / verify native target & deprecate Capacitor wrapper**
  - Run: `cd mobile && flutter build apk --debug` (or `--release` once signing is configured) and document migration away from `capacitor.config.ts` / `android/` once Flutter APK is verified.
- [ ] **Step 5: Commit**
  - `git add mobile/ && git commit -m "feat(mobile): build native Flutter screens with shadcn_ui and Light/Dark mode"`

### Checkpoint: Phase 3 Complete
- [ ] `flutter analyze` exits 0
- [ ] `flutter test` passes all unit and Light/Dark widget tests
- [ ] Debug/Release APK builds cleanly from `mobile/`

---

## Risks and Mitigations

| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| Replacing Capacitor (`android/`) with Flutter (`mobile/`) before feature parity is complete | High | Build Flutter inside `mobile/` alongside existing `android/` until all core flows (Login, Debts, My Debts, AI, Settings) pass tests, then archive `capacitor-web/` & `android/`. |
| Next.js `middleware.ts` runs in Edge Runtime where Node `crypto` isn't available | High | Use Web Crypto API (`crypto.subtle.importKey` + `verify`) in `src/lib/auth-edge.ts` (or `src/middleware.ts`) sharing the exact same HMAC-SHA256 base64url token format as `src/lib/auth-core.ts`. |
| Local PostgreSQL (`POSTGRES_PRISMA_URL`) missing blocks E2E authenticated testing | Medium | Add clear `.env` Postgres setup (or Docker Compose local Postgres) in Phase 1 before running full authenticated Playwright verification. |
| `shadcn_ui` Flutter widget differences vs Material widgets | Medium | Wrap root in `ShadApp.router` (`package:shadcn_ui/shadcn_ui.dart`) and avoid mixing raw `Material` colors; check `ShadTheme.of(context).colorScheme` in widget tests for both `light` and `dark`. |
