import { expect, test } from "@playwright/test";

test("pricing shows the selected term and opens the free sample", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("navigation", { name: "Asosiy navigatsiya" }).getByRole("link", { name: "Tariflar" }).click();
  await expect(page).toHaveURL(/#tariflar$/);
  await page.getByRole("link", { name: "Tariflar tafsiloti" }).click();
  await expect(page).toHaveURL(/\/tariflar$/);
  await expect(page.getByRole("heading", { name: "Tariflar", exact: true })).toBeVisible();
  await expect(page.getByText("Rejalashtirilgan obunalar")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const nav = page.getByRole("navigation", { name: "Asosiy navigatsiya" });
  const navRows = await nav.getByRole("link").evaluateAll(links =>
    new Set(links.map(link => Math.round(link.getBoundingClientRect().top))).size);
  expect(navRows).toBe(1);

  const personal = page.getByRole("article", { name: "Shaxsiy" });
  const price = personal.getByRole("status");
  await expect(price).toContainText("68 650");
  await expect(personal.getByText("1 ta himoya mashqi (30 daqiqa)")).toBeVisible();

  const quarter = personal.getByRole("radio", { name: "3 oy", exact: true });
  await quarter.check();
  await expect(price).toContainText("204 000");
  await expect(price).toContainText("Oyiga 68 000 so‘mga teng");
  await expect(personal.getByText("3 ta himoya mashqi, har biri 30 daqiqa")).toBeVisible();

  await quarter.press("ArrowRight");
  await expect(personal.getByRole("radio", { name: "1 yil", exact: true })).toBeChecked();
  await expect(price).toContainText("810 000");
  await expect(price).toContainText("Oyiga 67 500 so‘mga teng");
  await expect(personal.getByText("12 ta himoya mashqi, har biri 30 daqiqa")).toBeVisible();

  await expect(page.getByRole("article", { name: "Tashkilotlar uchun" })).toContainText("790 000");
  await page.getByRole("link", { name: "Bepul sinash", exact: true }).click();
  await expect(page).toHaveURL(/\/namuna$/);
  await expect(page.getByRole("heading", { name: "Tezlikdan masofani topish" })).toBeVisible();
});
