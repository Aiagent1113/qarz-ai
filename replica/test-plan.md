# Test Plan: Qarz AI (Flow-Based QA)

Source: `replica/recon.md` (`F01`–`F06`)

| Flow | Scenario | Type | Expected Outcome |
| --- | --- | --- | --- |
| Auth | Valid demo OTP (`1234`) via `/login` | Happy | Redirects to `/app`, session cookie set |
| Auth | Invalid OTP (`9999`) | Negative | HTTP 401, error message shown, no redirect |
| F01 | Voice transcript `"Rustam aka 120 ming 10 kunda"` -> AI parse -> Save | Happy | Parsed fields populated, saved to DB, appears in `/app` |
| F01 | Empty transcript submit | Edge | Parse button disabled / 400 validation |
| F03 | Record 50% partial payment on active debt | Happy | Remaining balance halves, status stays `active`, customer rating updates |
| F03 | Overpayment > remaining balance | Negative | HTTP 400 validation error |
| F04 | Open AI SMS reminder & switch tones (`Yumshoq`/`Odatiy`/`Qat'iy`) | Happy | Editable reminder text updates, `sms:` link generated |
| F05 | Ask AI Advisor `"Kimning muddati o'tgan?"` | Happy | Returns live DB overdue count & debtor names |
| F06 | Seller attempts `POST /api/debts/[id]/cancel` or `GET /api/reports/export` | Negative | HTTP 403 Forbidden; Cancel button hidden in UI |
| A11y | Axe-core scan on `/`, `/login`, `/app` | Quality | Zero critical/serious accessibility violations |
| Mobile | Viewport `390x844` on `/app` | Responsive | Bottom nav + floating Mic FAB visible, no horizontal overflow |
