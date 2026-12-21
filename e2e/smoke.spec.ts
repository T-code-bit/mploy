import { test, expect } from "@playwright/test";

test("home page loads", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.ok()).toBeTruthy();
  await expect(page).toHaveTitle(/M-Ploy/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("jobs page loads and search param is honoured", async ({ page }) => {
  await page.goto("/jobs?q=teacher");
  await expect(page.getByRole("heading", { name: /job listings/i })).toBeVisible();
  await expect(page.getByLabel(/search jobs/i)).toHaveValue("teacher");
});

test("academy page loads with real courses", async ({ page }) => {
  await page.goto("/academy");
  await expect(page.getByRole("heading", { name: /ready-to-work academy/i }).first()).toBeVisible();
  await expect(page.getByText(/CV Writing Masterclass/)).toBeVisible();
});

test("kids hub loads without adult chrome", async ({ page }) => {
  const response = await page.goto("/kids");
  expect(response?.ok()).toBeTruthy();
  await expect(page.locator("body")).toContainText(/kids|learn|play/i);
  await expect(page.getByLabel(/open m-ploy coach/i)).toHaveCount(0);
});

test("shop page loads", async ({ page }) => {
  const response = await page.goto("/shop");
  expect(response?.ok()).toBeTruthy();
  await expect(page.locator("body")).not.toContainText("Page Not Found");
});

test.describe("coach close paths (app mode)", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  const openCoach = async (page: import("@playwright/test").Page) => {
    await page.addInitScript(() => localStorage.setItem("mploy-promotions-last-shown-v2", String(Date.now())));
    await page.goto("/?app=1");
    await page.getByRole("button", { name: "Coach", exact: true }).click();
    await expect(page.locator("[data-coach-panel]")).toBeVisible();
    await expect(page.locator("[data-coach-close]")).toBeVisible();
  };
  test("close X", async ({ page }) => {
    await openCoach(page);
    await page.locator("[data-coach-close]").click();
    await expect(page.locator("[data-coach-panel]")).toHaveCount(0);
  });
  test("backdrop tap", async ({ page }) => {
    await openCoach(page);
    await page.locator("[data-coach-backdrop]").click({ position: { x: 20, y: 80 } });
    await expect(page.locator("[data-coach-panel]")).toHaveCount(0);
  });
  test("Escape", async ({ page }) => {
    await openCoach(page);
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-coach-panel]")).toHaveCount(0);
  });
  test("browser/Android back", async ({ page }) => {
    await openCoach(page);
    await page.goBack();
    await expect(page.locator("[data-coach-panel]")).toHaveCount(0);
    await expect(page).toHaveURL(/app=1/);
  });
  test("swipe down on header", async ({ page }) => {
    await openCoach(page);
    await page.waitForTimeout(600);
    const box = await page.locator("[data-coach-panel]").boundingBox();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + 30);
    await page.mouse.down();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + 140, { steps: 8 });
    await page.mouse.up();
    await expect(page.locator("[data-coach-panel]")).toHaveCount(0);
  });
  test("Coach tab toggles closed, tab bar stays accessible", async ({ page }) => {
    await openCoach(page);
    await page.getByRole("button", { name: "Coach", exact: true }).click();
    await expect(page.locator("[data-coach-panel]")).toHaveCount(0);
  });
});
