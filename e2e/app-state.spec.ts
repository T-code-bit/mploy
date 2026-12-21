import { test, expect } from "@playwright/test";

test.describe("app home + state persistence (app mode)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("app home shows quick actions, Kids, Marketplace, CTO contact", async ({ page }) => {
    await page.goto("/?app=1");
    await expect(page.getByText(/What are we building today/)).toBeVisible();
    await expect(page.getByText("Kids Learning Center")).toBeVisible();
    await expect(page.getByText("Marketplace").first()).toBeVisible();
    await expect(page.getByText("Contact the developers")).toBeVisible();
    await expect(page.getByText("+254 793 264 418")).toBeVisible();
  });

  test("kill/relaunch restores last route, theme and shop filters", async ({ page, context }) => {
    await page.goto("/?app=1");
    await page.evaluate(() => {
      localStorage.setItem("mploy-theme", "dark");
      localStorage.setItem("mploy-state-shop-filters", JSON.stringify({ query: "maths", kidSafeOnly: true }));
      localStorage.setItem("mploy-state-last-route", JSON.stringify("/shop"));
      sessionStorage.removeItem("mploy-route-restored");
    });
    // Simulate app kill: new page, same storage.
    const page2 = await context.newPage();
    await page2.goto("/");
    await expect(page2).toHaveURL(/\/shop/);
    await expect(page2.locator("html")).toHaveClass(/dark/);
    await expect(page2.getByPlaceholder(/Search by title/)).toHaveValue("maths");
  });
});
