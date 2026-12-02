# Component Specifications: Qarz AI

Clean-room design system inspired by modern minimalist fintech & ledger UX: warm off-white canvas (`#F7F7F5`), crisp white cards (`#FFFFFF`), high-contrast ink (`#111214`), pill CTAs, and semantic overdue/upcoming badges.

## 1. Button
- **Primary Pill:** `bg-[#111214] text-white rounded-full px-5 py-2.5 font-medium hover:bg-[#26282C] focus-visible:ring-2`
- **Accent Mic / AI:** `bg-[#0F766E] text-white rounded-full shadow-lg hover:bg-[#0D5E58]`
- **Secondary / Outline:** `bg-white border border-[#D4D4CD] text-[#111214] rounded-full hover:bg-[#EFEFE9]`
- **Danger (Cancel only, Owner/Manager):** `bg-[#FEE2E2] text-[#991B1B] rounded-full`
- **States:** `default`, `hover`, `focus-visible`, `disabled (opacity-50)`, `loading (spinner)`.

## 2. Status Badges
- **Overdue:** `bg-[#FEE2E2] text-[#991B1B]` — `"5 kun kechikdi"`
- **Upcoming (<= 3 days):** `bg-[#FEF3C7] text-[#92400E]` — `"Ertaga"` / `"2 kun qoldi"`
- **Paid:** `bg-[#DCFCE7] text-[#166534]` — `"To'landi"`
- **Cancelled:** `bg-[#EFEFE9] text-[#5C6068] line-through` — `"Bekor qilindi"`

## 3. Mobile-First Navigation
- **Mobile (< 768px):** Sticky top header (Shop name + UZ/RU toggle + Role badge) + fixed bottom navigation bar (`Daftar`, `Yetkazib beruvchi`, `AI Agent`, `Hisobot`, `Xodimlar`) + floating center/right **Voice Mic FAB**.
- **Desktop (>= 768px):** Left sidebar (`240px`) + top search/action bar + max-width `1120px` content grid.

## 4. Voice & Photo Modals
- Full-height bottom sheet on mobile (`rounded-t-2xl`), centered modal on desktop (`max-w-lg rounded-2xl`).
- Always shows editable review form before saving (`"Tasdiqlash va saqlash"`).
