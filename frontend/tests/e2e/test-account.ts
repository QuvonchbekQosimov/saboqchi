import type { Page } from "@playwright/test";

export async function testAccount(page: Page, slot = 0) {
  const fixtures=JSON.parse(process.env.SABOQCHI_TEST_ACCOUNTS || "[]");
  if(!fixtures[slot])throw new Error("Test account fixture missing");
  await page.context().addCookies(fixtures[slot]);
}
