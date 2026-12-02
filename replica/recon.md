# Recon map: Haqqim AI / Haqqim.uz (Web PWA & Android)

Scope: Core AI-powered digital debt ledger (nasiya daftari) for small shops & retail stalls — voice debt entry, photo-to-debt OCR, debtor/overdue tracking, partial/installment payments, AI SMS reminders, AI business advisor, supplier debts, staff roles, and Excel/PDF export.
For: Qarz AI (clean-room clone in `d:\ish uchun\qarz ai`)
Date: 2026-12-02

## Sources

| # | source | URL | notes |
| --- | --- | --- | --- |
| 1 | Marketing & product site | https://haqqim.uz/ | Full feature breakdown, 3-step onboarding, voice demo transcript, pricing, comparison table, FAQ |
| 2 | Google Play listing | https://play.google.com/store/apps/details?id=uz.haqqim.app | App description, 6 preview screenshots, permissions (mic), privacy & subscription details |
| 3 | Web app entry (public ref) | https://app.haqqim.uz/ | Referenced as browser-first PWA; login via phone + SMS OTP (not logged into, clean-room) |

## Core loop

Shopkeepers dictate or photograph customer debts ("Kim, qancha, qachongacha") in Uzbek or Russian, confirm AI-parsed fields, and track overdue/upcoming repayments with partial payments and AI-drafted SMS reminders.

## Screens

| ID | screen | route / how to reach | purpose | key components | states seen |
| --- | --- | --- | --- | --- | --- |
| S01 | Landing & Marketing | `/` (public) | Value prop, 3-step guide, voice demo, pricing, FAQ, CTA | Navbar (UZ/RU, CTA), Hero, audio demo player, comparison table, pricing card, FAQ accordion | filled, mobile responsive |
| S02 | Phone OTP Auth | `/login` | Passwordless phone number + SMS verification code login | Phone input (`+998`), OTP 4-6 digit input, resend timer, submit button | empty, loading, error (invalid OTP) |
| S03 | Debtor Ledger (Home) | `/app` or `/debts` | Main list of debtors sorted by overdue priority | Summary KPIs (total UZS, total USD, overdue count), filter tabs (`Qarzdorlar`, `Muddati o'tgan`, `Muddati yaqin`, `Hammasi`), search, debtor cards with `"N kun kechikdi"` / yellow upcoming badges, FAB (`+` / Mic) | empty, loading, filled, error, mobile responsive |
| S04 | Voice Debt Entry Modal | FAB Mic -> `/app?voice=1` | Record Uzbek/Russian speech and AI-parse into structured debt | Waveform mic recorder, live/transcribed text, editable parsed form (customer name, phone, amount, currency UZS/USD, due date, items/note, installment toggle), confirm & save | idle, recording, transcribing, review/edit, error |
| S05 | Manual / Edit Debt Form | FAB `+` or Edit action | Create or edit a debt record manually | Customer autocomplete, phone, amount, currency (`UZS`/`USD`), due date picker, installment schedule builder, items/notes | empty, filled, validation error |
| S06 | Photo-to-Debt OCR | FAB Camera -> `/app/scan` | Photograph handwritten paper ledger page and extract multiple debt rows | Camera/file upload, AI processing spinner, extracted rows review table (checkbox, name, amount, currency, due date, note), bulk confirm | empty, processing, review/edit, error |
| S07 | Customer Detail & History | `/app/customers/[id]` | View single customer's balance, 1–5 reliability rating, and full transaction ledger | Customer header, reliability score (1–5 stars + AI summary), UZS & USD balances, transaction timeline (debts, partial payments, cancelled entries), "To'lov qabul qilish" & "SMS eslatma" buttons | filled, empty history, error |
| S08 | Partial Payment / Installment | Modal from S03/S07 | Record partial or full repayment and auto-recalculate remaining balance | Amount input, currency, payment note, remaining balance preview, installment schedule tracker | empty, valid, overpay warning |
| S09 | AI SMS Reminder Composer | Modal from S07 | Generate polite/normal/strict reminder text and open device SMS/share | Tone selector (`Yumshoq`, `Odatiy`, `Qat'iy`), editable SMS textarea, `sms:` deep link / copy button | loading, ready, edited |
| S10 | Live AI Advisor Chat | `/app/ai` | Conversational business & ledger Q&A ("Kimning muddati o'tgan?") | Voice/text prompt bar, quick question chips, chat bubbles with cited ledger numbers & recommendations | empty (suggested prompts), thinking, answered, error |
| S11 | Supplier Debts (Qarzlarim) | `/app/suppliers` | Track what the shop owes to suppliers separately from customer receivables | Supplier list, UZS/USD totals owed, add supplier debt, record repayment | empty, filled, error |
| S12 | Reports & Export | `/app/reports` | Financial overview (lent vs collected) and Excel/PDF export (Owner/Manager only) | Date range filter, summary charts/cards, overdue breakdown, Export Excel (`.xlsx`/`.csv`) & PDF buttons | loading, filled, empty, permission-denied (seller) |
| S13 | Staff & Roles | `/app/staff` | Invite sellers/managers; sellers can add/collect but cannot delete/cancel or view reports | Staff list, role selector (`Egasi`, `Boshqaruvchi`, `Sotuvchi`), activity audit log, active devices ("Kirgan qurilmalar") | filled, empty, permission-denied |
| S14 | Subscription & Billing | `/app/billing` | 30-day free trial status, annual plan (247,000 UZS/yr), payment/receipt upload or checkout | Trial countdown banner, plan features list, payment instructions / receipt upload, read-only lock banner on expiry | trial, active, expired (read-only) |

## Flows

```text
F01 Voice-to-Debt Entry (Core Loop)
    S03 Debtor Ledger -> tap Mic -> S04 Voice Modal (speak) -> AI parses fields -> user reviews/edits -> Save -> S03 updated
    happy path clicks: 3 (tap mic -> stop/parse -> save)
    edge: noisy audio, unclear amount/currency, ambiguous date ("10 kunda"), multiple items

F02 Paper Notebook Digitization
    S03 Debtor Ledger -> tap Scan -> S06 Upload/Capture photo -> AI extracts rows -> user reviews/fixes rows -> Bulk Save -> S03 updated
    happy path clicks: 3
    edge: blurry handwriting, mixed currencies on same page, partial row unreadable

F03 Partial Payment & Auto-Balance
    S03 Debtor Ledger -> select debtor -> S07 Customer Detail -> "To'lov qabul qilish" -> S08 enter partial amount -> Save -> S07 balance & rating updated
    happy path clicks: 4
    edge: overpayment > remaining debt, currency mismatch (UZS vs USD), seller tries to delete (blocked; only owner can cancel)

F04 AI SMS Reminder
    S07 Customer Detail (or S03 overdue item) -> "SMS eslatma" -> S09 select tone (yumshoq/odatiy/qat'iy) -> edit if needed -> "Yuborish" (`sms:` / copy)
    happy path clicks: 3
    edge: missing customer phone number, desktop browser (fallback to copy/Telegram/WhatsApp share)

F05 AI Business Advisor
    S03 -> S10 AI Agent -> speak or type question -> AI queries shop's ledger summary -> returns concrete numbers & advice
    happy path clicks: 2
    edge: empty ledger, non-ledger off-topic question

F06 Staff Role Enforcement
    Owner adds Seller in S13 -> Seller logs in (S02) -> Seller adds debt (S04/S05) & accepts payment (S08) -> Delete/Cancel/Reports/Export/AI Agent hidden or blocked
    happy path clicks: 3
    edge: Seller attempts direct API call to delete or export (enforced server-side via RBAC/RLS)
```

## Components

| component | variants | states | used on |
| --- | --- | --- | --- |
| Button | primary (solid dark pill), secondary, outline, ghost, danger | default, hover, focus-visible, disabled, loading | all |
| StatusBadge | overdue (red `"N kun kechikdi"`), upcoming (amber), paid (green), cancelled (muted) | default | S03, S07, S11 |
| CurrencyAmount | UZS, USD | positive, overdue, settled | S03, S07, S08, S11, S12 |
| FilterTabs | pill tabs (`Qarzdorlar`, `Muddati o'tgan`, `Muddati yaqin`, `Hammasi`) | active, inactive | S03, S11 |
| VoiceRecorder | compact mic button, full-screen/modal waveform | idle, recording, processing, error | S04, S10 |
| RatingStars | 1-5 reliability badge + AI summary tooltip | 1..5 | S07, S03 |
| Modal / Drawer | dialog (desktop), bottom sheet (mobile) | open, closing, loading | S04, S05, S08, S09 |
| DataTable / CardList | responsive table (desktop) -> stacked cards (mobile) | empty, loading, filled | S03, S06, S11, S12, S13 |

## Inferred data model

```text
Shop         id, name, owner_id, trial_ends_at, subscription_status, subscription_ends_at, created_at
             evidence: S01 FAQ, S13, S14
             confidence: high

User         id, phone, full_name, created_at
             evidence: Google Play ("Telefon raqamingiz va SMS kod orqali kirasiz")
             confidence: high

ShopMember   id, shop_id, user_id, role ('owner' | 'manager' | 'seller'), status, created_at
             evidence: S01 FAQ ("Sotuvchi", "Boshqaruvchi", "Egasi")
             confidence: high

Customer     id, shop_id, name, phone, address_note, rating_score (1-5), rating_summary, created_at
             evidence: S01 voice demo ("Rustam aka qassob..."), S07, capabilities ("1 dan 5 gacha baho")
             confidence: high

DebtEntry    id, shop_id, customer_id, supplier_id (nullable), direction ('receivable' | 'payable'),
             amount_cents, paid_cents, currency ('UZS' | 'USD'), due_date, items_note,
             source ('voice' | 'photo' | 'manual'), status ('active' | 'overdue' | 'paid' | 'cancelled'),
             created_by, cancelled_by, cancelled_at, created_at
             evidence: S01, S03, S04, S06, S11 ("Hech narsa o'chmaydi - bekor qilinadi")
             confidence: high

Payment      id, shop_id, debt_id, amount_cents, currency, note, recorded_by, created_at
             evidence: S01 ("qisman to'lov", "kim pul qabul qilgani yozib boriladi")
             confidence: high

Installment  id, debt_id, sequence_no, due_date, amount_cents, paid_cents, status
             evidence: S01 ("Bo'lib to'lashda har bo'lakning sanasi va summasi alohida")
             confidence: medium

AuditLog     id, shop_id, actor_id, action, entity_type, entity_id, metadata_json, created_at
             evidence: S01 ("Har bir amal tarixda qoladi")
             confidence: high
```

Relationships: `Shop 1-n ShopMember`, `Shop 1-n Customer`, `Shop 1-n DebtEntry`, `Customer 1-n DebtEntry`, `DebtEntry 1-n Payment`, `DebtEntry 1-n Installment`, `Shop 1-n AuditLog`.

## Feature matrix

See `features.csv`. Must: 13, should: 5, could: 2, skip: 2.

## Out of scope (cannot or should not be cloned)

- Original Haqqim.uz branding, logo, domain (`haqqim.uz`), and `Insan Agency` proprietary assets.
- Direct Paynet QR / manual receipt-checking backoffice (replaced by standard checkout / configurable payment hook or demo billing toggle).
- Native carrier SMS gateway automation without user confirmation (use `sms:` URI + clipboard copy, matching Haqqim's own privacy-first pattern).

## Size

Screens: 14, flows: 6, entities: 8.
Hard parts:
1. Accurate Uzbek/Russian voice-to-structured-debt AI parsing (dates like "10 kunda", amounts like "100 ming" / "50 dollar").
2. Handwritten notebook photo OCR into multi-row structured debt review.
3. Immutable audit-trail accounting with separate UZS/USD balances, partial payments, and role-based restrictions (seller cannot delete/cancel).

Size: M (web/PWA full-stack vertical slice buildable cleanly in Next.js + SQLite/Postgres + AI APIs).
