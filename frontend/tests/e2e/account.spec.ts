import { expect, test } from "@playwright/test";

test("a visitor can create an account, sign out, and sign back in", async ({ page }) => {
  const email = `learner-${crypto.randomUUID()}@example.com`;
  const password = "a test passphrase for saboqchi";
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await page.getByRole("link", { name: "Kirish", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Saboqchiga kirish" })).toBeVisible();
  await page.getByRole("link", { name: "Hisob ochish", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Ro‘yxatdan o‘tish" })).toBeVisible();

  await page.getByLabel("Ism", { exact: true }).fill("Sinov o‘quvchi");
  await page.getByLabel("Email manzil", { exact: true }).fill(email);
  const passwordField = page.getByLabel("Parol", { exact: true });
  await passwordField.fill(password);
  await page.getByRole("button", { name: "Parolni ko‘rsatish" }).click();
  await expect(passwordField).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Parolni yashirish" }).click();
  const confirmation = page.getByLabel("Parolni takrorlang");
  await confirmation.fill("a different passphrase");
  await page.getByRole("button", { name: "Ro‘yxatdan o‘tish" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Ikki parol bir xil bo‘lishi kerak.");
  await confirmation.fill(password);
  await page.getByRole("button", { name: "Ro‘yxatdan o‘tish" }).click();

  await expect(page).toHaveURL(/\/hisob$/);
  await expect(page.locator("dd").filter({ hasText: email })).toBeVisible();
  await expect(page.getByRole("link", { name: "Hisobim", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.reload();
  await expect(page.getByText("Sinov o‘quvchi", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Hisobdan chiqish" }).click();
  await expect(page).toHaveURL(/\/kirish$/);
  await page.getByLabel("Email manzil", { exact: true }).fill(email);
  await page.getByLabel("Parol", { exact: true }).fill("wrong passphrase");
  await page.getByRole("button", { name: "Kirish", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Email yoki parol xato.");
  await page.getByLabel("Parol", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Kirish", exact: true }).click();
  await expect(page).toHaveURL(/\/hisob$/);
  await expect(page.locator("dd").filter({ hasText: email })).toBeVisible();
});
