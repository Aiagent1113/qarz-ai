# Bug Log & QA Results: Qarz AI

Date: 2026-12-02
Test Suite: `npx playwright test` (`e2e/qarz-ai.spec.ts`) — **5 / 5 passed (5.5s)**

| ID | Severity | Area | Description | Status |
| --- | --- | --- | --- | --- |
| B01 | S4 | A11y / Modals | `PaymentModal` and `SmsReminderModal` close (`X`) buttons lacked `aria-label="Yopish"` | Fixed & verified |
| B02 | S4 | AI Parser | `"Rustam aka"` suffix stripper trimmed `"ka"` from `"aka"` | Fixed & verified |

## Remaining Open Blockers
- **S1:** 0
- **S2:** 0
- **S3:** 0
- **S4:** 0
