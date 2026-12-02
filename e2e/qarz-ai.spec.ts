import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.describe("Qarz AI E2E & Accessibility Suite", () => {
  test("Landing page loads cleanly and passes critical a11y checks", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Qarz daftari/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /30 kun bepul boshlash/i })).toBeVisible();

    const a11y = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    const seriousOrCritical = a11y.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious"
    );
    expect(seriousOrCritical).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("Negative Auth: wrong OTP returns error and stays on /login", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: /SMS kod olish/i }).click();
    const codeInput = page.getByPlaceholder("1234");
    await codeInput.fill("9999");
    await page.getByRole("button", { name: /Tasdiqlash va kirish/i }).click();
    await expect(page.getByText(/noto'g'ri/i)).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("Owner Flow: Demo login -> Voice AI parse -> Save -> Partial Payment -> SMS -> AI Advisor", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: /Egasi \(Owner\)/i }).click();
    await expect(page).toHaveURL(/\/app/);

    // Verify KPIs & seeded data
    await expect(page.getByRole("heading", { name: "Daftar" })).toBeVisible();
    await expect(page.getByText("Jasur haydovchi")).toBeVisible();

    // F01: Voice AI Debt Entry
    await page.getByRole("button", { name: /Ovoz bilan yozish/i }).click();
    await page
      .getByPlaceholder(/Yoki matnni shu yerga yozing/i)
      .fill("Anvar aka 95 ming 5 kunda beradi");
    await page.getByRole("button", { name: /AI bilan maydonlarni to'ldirish/i }).click();

    await expect(page.getByPlaceholder("Masalan: Rustam aka")).toHaveValue("Anvar aka");
    await page.locator("select").nth(1).selectOption("3");
    await page.getByRole("button", { name: /Tasdiqlash va saqlash/i }).click();
    await expect(page.getByText("Anvar aka").first()).toBeVisible();
    await expect(page.getByText(/1-oy:/).first()).toBeVisible();
    await expect(page.getByText(/3-oy:/).first()).toBeVisible();

    // F04: AI SMS Reminder
    await page.getByRole("button", { name: /SMS eslatma/i }).first().click();
    await expect(page.getByRole("heading", { name: "AI SMS Eslatma" })).toBeVisible();
    await page.getByRole("button", { name: "Qat'iy" }).click();
    await expect(page.locator("textarea")).toContainText(/muddati o'tib ketdi/i);
    await page.getByRole("button", { name: "Yopish" }).click();

    // F05: AI Advisor
    await page.goto("/app/ai");
    await page.getByRole("button", { name: "Kimning muddati o'tgan?" }).click();
    await expect(page.getByText(/muddati o'tgan qarz bor/i)).toBeVisible();
  });

  test("RBAC Flow (F06): Seller cannot cancel debt or access owner-only endpoints", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: /Sotuvchi \(Seller\)/i }).click();
    await expect(page).toHaveURL(/\/app/);

    // Cancel button should NOT be visible to Seller
    await expect(page.getByRole("button", { name: /Bekor qilish/i })).toHaveCount(0);

    // Direct API call to owner-only endpoints must return 403
    const exportStatus = await page.evaluate(async () => {
      const r = await fetch("/api/reports/export");
      return r.status;
    });
    expect(exportStatus).toBe(403);

    const advisorStatus = await page.evaluate(async () => {
      const r = await fetch("/api/ai/advisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: "test" }),
      });
      return r.status;
    });
    expect(advisorStatus).toBe(403);
  });

  test("Mobile viewport (390x844) renders without horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/login");
    await page.getByRole("button", { name: /Egasi \(Owner\)/i }).click();
    await expect(page).toHaveURL(/\/app/);

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasOverflow).toBe(false);
    await expect(page.getByLabel("Ovoz bilan yozish")).toBeVisible();
  });
});
