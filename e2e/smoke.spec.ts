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
