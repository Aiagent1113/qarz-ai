import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.describe("Qarz AI Security, Telegram Bot & Accessibility Suite", () => {
  test("Landing page renders updated product copy and passes critical a11y checks", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Qarz daftari/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /30 kun bepul boshlash/i })).toBeVisible();
    await expect(page.getByText(/Telegram Bot \+ Mobil Ilova/i)).toBeVisible();
    await expect(page.getByText("1, 3, 6, 12 oylik bo‘lib to‘lash", { exact: true })).toBeVisible();

    const a11y = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    const seriousOrCritical = a11y.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious"
    );
    expect(seriousOrCritical).toEqual([]);

    // Verify Dark Mode toggle works and passes critical/serious a11y checks
    await page.getByRole("button", { name: /Mavzuni tanlash/i }).click();
    await page.getByRole("menuitem", { name: /Qora \(Dark\)/i }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(page.getByRole("menu")).toHaveCount(0);
    const darkA11y = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    const darkSerious = darkA11y.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious"
    );
    expect(darkSerious).toEqual([]);
    await expect(page.getByRole("heading", { name: /Ko‘p beriladigan savollar/i })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("Hardened /login has zero demo presets/bypasses and enforces 5-digit Telegram OTP", async ({
    page,
  }) => {
    await page.goto("/login");

    // Must NOT prefill demo phone/shop or expose demo login bypass buttons
    await expect(page.getByText(/Tezkor demo kirish/i)).toHaveCount(0);
    await expect(page.locator('input[value*="Baraka Market"]')).toHaveCount(0);
    await expect(page.locator('input[value*="1234"]')).toHaveCount(0);
    await expect(page.getByPlaceholder("+998 90 000 00 00")).toHaveValue("");

    // Must expose Telegram bot onboarding button and 5-digit code input
    await expect(
      page.getByRole("button", { name: /Telegram bot orqali kod olish/i })
    ).toBeVisible();
    const otpInput = page.getByPlaceholder("•••••");
    await expect(otpInput).toHaveAttribute("maxlength", "5");

    // Inline Zod validation feedback works when submitting empty/invalid code
    await page.getByRole("button", { name: /Tasdiqlash va kirish/i }).click();
    await expect(page.getByText(/5 xonali raqamli kodni kiriting/i)).toBeVisible();

    // Deprecated demo endpoints must return 410 Gone
    const oldReqStatus = await page.evaluate(async () => {
      const r = await fetch("/api/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: "+998901234567" }),
      });
      return r.status;
    });
    expect(oldReqStatus).toBe(410);

    const oldVerifyStatus = await page.evaluate(async () => {
      const r = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: "+998901234567", code: "1234" }),
      });
      return r.status;
    });
    expect(oldVerifyStatus).toBe(410);
  });

  test("Unauthenticated requests to private routes and webhook without secret are blocked", async ({
    page,
  }) => {
    await page.goto("/login");

    for (const path of [
      "/api/auth/me",
      "/api/debts",
      "/api/my-debts",
      "/api/reports/export",
      "/api/notifications",
    ]) {
      const status = await page.evaluate(async (p) => {
        const r = await fetch(p);
        return r.status;
      }, path);
      expect(status).toBe(401);
    }

    const webhookStatus = await page.evaluate(async () => {
      const r = await fetch("/api/telegram/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ update_id: 1 }),
      });
      return r.status;
    });
    expect(webhookStatus).toBe(403);
  });

  test("Removed scanner route (/app/scan) and OCR API (/api/ai/scan-ledger) return 404", async ({
    page,
  }) => {
    const scanPageRes = await page.goto("/app/scan");
    expect(scanPageRes?.status()).toBe(404);

    const scanApiStatus = await page.evaluate(async () => {
      const r = await fetch("/api/ai/scan-ledger", { method: "POST" });
      return r.status;
    });
    expect(scanApiStatus).toBe(404);
  });

  test("Unauthenticated /app routes redirect to /login", async ({ page }) => {
    for (const route of ["/app", "/app/ai", "/app/settings"]) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/login/);
    }
  });

  test("Mobile viewport (390x844) renders landing & login without horizontal overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const route of ["/", "/login", "/download"]) {
      await page.goto(route);
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(hasOverflow).toBe(false);
    }
  });

  test("Download page exposes 1-click Android APK & iOS release links and passes a11y", async ({
    page,
  }) => {
    await page.goto("/download");
    await expect(page.getByRole("link", { name: /Android APK yuklab olish/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /iOS \(\.ipa\) yuklab olish/i })).toBeVisible();

    const a11y = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    const serious = a11y.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious"
    );
    expect(serious).toEqual([]);

    const androidRes = await page.request.get("/api/download/android", {
      maxRedirects: 0,
    });
    expect(androidRes.status()).toBe(302);
    const location = androidRes.headers()["location"] || "";
    expect(location).toMatch(/\.apk|\/download\?android=pending/i);
  });
});
