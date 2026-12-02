# Architecture: Qarz AI (Clean-Room Clone of Haqqim.uz Core Features)

## Stack

| layer | choice | why |
| --- | --- | --- |
| web / pwa | Next.js 15 (App Router) + TypeScript | SSR + API routes + mobile-first PWA (`manifest.webmanifest`) |
| styling | Tailwind CSS + Lucide Icons + Plus Jakarta Sans | Token-driven clean-room UI with crisp mobile & desktop layouts |
| database | SQLite (local) via Prisma ORM | Zero-config local persistence; 1-line switch to PostgreSQL (Supabase/Neon) |
| auth | Phone + OTP + HTTP-only HMAC session cookie | Matches passwordless phone+SMS login; dev OTP `1234` + SMS hook |
| ai | Gemini / OpenAI API + Local UZ/RU NLP Fallback | Voice-to-debt, photo OCR, SMS composer, and live DB advisor work with or without API keys |
| exports | UTF-8 BOM CSV (Excel) + Print-to-PDF Report | Instant Excel-ready downloads and formatted PDF reports |
| hosting | Vercel / Node.js standalone | Ready for one-command deployment |

## Schema

Tables: 8 (`Shop`, `User`, `ShopMember`, `Customer`, `DebtEntry`, `Payment`, `Installment`, `AuditLog`).
Access rules: Server-side session + `shopId` tenant isolation + role-based checks (`owner` | `manager` | `seller`).

```sql
-- Conceptual SQL DDL (implemented via Prisma in prisma/schema.prisma)
CREATE TABLE shops (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  trial_ends_at DATETIME NOT NULL,
  subscription_status TEXT NOT NULL DEFAULT 'trial', -- 'trial' | 'active' | 'expired'
  subscription_ends_at DATETIME,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  phone TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'uz', -- 'uz' | 'ru'
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE shop_members (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'seller', -- 'owner' | 'manager' | 'seller'
  status TEXT NOT NULL DEFAULT 'active', -- 'active' | 'revoked'
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(shop_id, user_id)
);

CREATE TABLE customers (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT,
  address_note TEXT,
  rating_score INTEGER NOT NULL DEFAULT 5, -- 1..5 computed reliability
  rating_summary TEXT,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE debt_entries (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  direction TEXT NOT NULL DEFAULT 'receivable', -- 'receivable' (customer owes) | 'payable' (supplier debt)
  amount_minor INTEGER NOT NULL, -- UZS in whole so'm, USD in cents
  paid_minor INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'UZS', -- 'UZS' | 'USD'
  due_date DATETIME,
  items_note TEXT,
  source TEXT NOT NULL DEFAULT 'manual', -- 'voice' | 'photo' | 'manual'
  status TEXT NOT NULL DEFAULT 'active', -- 'active' | 'paid' | 'cancelled'
  created_by TEXT NOT NULL REFERENCES users(id),
  cancelled_by TEXT REFERENCES users(id),
  cancelled_at DATETIME,
  cancel_reason TEXT,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  debt_id TEXT NOT NULL REFERENCES debt_entries(id) ON DELETE CASCADE,
  amount_minor INTEGER NOT NULL,
  currency TEXT NOT NULL,
  note TEXT,
  recorded_by TEXT NOT NULL REFERENCES users(id),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE installments (
  id TEXT PRIMARY KEY,
  debt_id TEXT NOT NULL REFERENCES debt_entries(id) ON DELETE CASCADE,
  sequence_no INTEGER NOT NULL,
  due_date DATETIME NOT NULL,
  amount_minor INTEGER NOT NULL,
  paid_minor INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' -- 'pending' | 'paid' | 'overdue'
);

CREATE TABLE audit_logs (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  actor_id TEXT NOT NULL REFERENCES users(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  metadata_json TEXT,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

## API

| method path | does | who | input | output | flow |
| --- | --- | --- | --- | --- | --- |
| `POST /api/auth/request-otp` | Send/generate OTP for phone | public | `{ phone }` | `{ ok, devOtp? }` | F01 |
| `POST /api/auth/verify-otp` | Verify OTP & set session cookie | public | `{ phone, code, shopName? }` | `{ user, shop, role }` | F01 |
| `POST /api/auth/logout` | Clear session cookie | auth | - | `{ ok }` | - |
| `GET /api/debts` | List receivables/payables with overdue priority & filters | all roles | `?filter=all\|overdue\|upcoming\|debtors&direction=receivable\|payable&q=` | `{ entries, summary }` | F01 |
| `POST /api/debts` | Create debt (manual, voice-confirmed, or bulk OCR) | all roles | `{ customerName, phone?, amountMinor, currency, dueDate?, itemsNote?, source, direction?, installments? }` | `{ debt, customer }` | F01, F02 |
| `POST /api/debts/[id]/cancel` | Cancel debt (never hard-delete) + audit log | owner, manager | `{ reason? }` | `{ debt }` | F03, F06 |
| `POST /api/debts/[id]/payments` | Record partial/full payment & update customer rating | all roles | `{ amountMinor, note? }` | `{ payment, debt, customer }` | F03 |
| `GET /api/customers` | List customers with UZS/USD balances & ratings | all roles | `?q=` | `{ customers }` | F03 |
| `GET /api/customers/[id]` | Customer detail + full debt/payment/cancel timeline | all roles | - | `{ customer, entries, payments }` | F03 |
| `POST /api/ai/parse-debt` | Parse UZ/RU transcript into structured debt JSON | all roles | `{ transcript, language? }` | `{ parsed }` | F01 |
| `POST /api/ai/scan-ledger` | Parse uploaded ledger photo into candidate debt rows | all roles | `FormData(image)` | `{ rows, mode }` | F02 |
| `POST /api/ai/sms-reminder` | Generate polite/normal/strict reminder SMS text | all roles | `{ customerId, tone, language? }` | `{ message, smsUri }` | F04 |
| `POST /api/ai/advisor` | Answer shopkeeper question using live DB numbers | owner, manager | `{ question, language? }` | `{ answer, metrics }` | F05 |
| `GET /api/reports/export` | Export CSV (Excel) or JSON for PDF print | owner, manager | `?format=csv\|json&from=&to=` | CSV file / JSON | F06 |
| `GET /api/staff` / `POST /api/staff` | List or add seller/manager | owner, manager | `{ fullName, phone, role }` | `{ members, logs }` | F06 |

## The parts that bite

- **Time zones:** Store all dates in UTC ISO (`DATETIME`), compute overdue days relative to Asia/Tashkent (`UTC+5`) start-of-day so "bugun" and "muddati o'tgan" match Uzbekistan shopkeepers' wall clock.
- **Currency separation:** Never sum `UZS` and `USD` into one number; always return `{ uzs: number, usd: number }` separately.
- **Immutable audit trail:** Never run `DELETE` on `debt_entries` or `payments`; use `status = 'cancelled'` with `cancelled_by` + `AuditLog` entry.
- **Role enforcement:** Sellers (`seller`) are blocked server-side (`403 Forbidden`) from `/api/debts/[id]/cancel`, `/api/reports/export`, `/api/ai/advisor`, and `/api/staff`.

## Build order

1. **Vertical slice:** Prisma schema + seed data + Auth (`/login`) + Debtor Ledger (`/app`) + Voice/Manual Debt Entry + Partial Payment.
2. **Must-haves:** Customer detail timeline, AI SMS reminder, Supplier debts (`/app/suppliers`), Staff & Roles (`/app/staff`), Landing page (`/`).
3. **Should-haves:** Photo-to-Debt OCR (`/app/scan`), Live AI Advisor (`/app/ai`), Customer 1–5 rating engine, Installment schedules, Excel/PDF Export (`/app/reports`).
4. **Polish & PWA:** UZ/RU bilingual switcher, `manifest.webmanifest`, mobile bottom navigation bar, trial/subscription banner.
