import { expect, test } from "@playwright/test";

test("removing one student and ending the lesson update every participant", async ({ baseURL, browser, page }) => {
  test.setTimeout(45_000);
  const classroom = "/laboratoriyalar/sinf/";
  const registration = await page.request.post("/api/auth/register", {
    headers: { "X-Saboqchi-Account": "1" },
    data: {
      name: "Sinov ustoz",
      email: `classroom-${crypto.randomUUID()}@example.com`,
      password: "classroom test passphrase",
    },
  });
  expect(registration.status()).toBe(201);
  await page.goto(classroom + "students.html");
  const invite = await page.request.get(classroom + "api/invite");
  expect(invite.ok()).toBeTruthy();
  const { room } = await invite.json();
  const address = new URL(classroom + "students.html?join=" + room, baseURL).href;
  const leaving = await browser.newPage({ viewport: { width: 375, height: 812 } });
  const staying = await browser.newPage({ viewport: { width: 1280, height: 800 } });

  try {
    for (const [student, name] of [[leaving, "Aziza"], [staying, "Jamshid"]] as const) {
      await student.goto(address);
      await student.locator("#join-camera").uncheck();
      await student.locator("#guest-name").fill(name);
      await student.locator("#join-submit").click();
      await expect(student.locator("#join-dialog")).not.toBeVisible();
    }

    const roster = page.locator("#participants-grid");
    await expect(roster.getByText("Aziza", { exact: true })).toBeVisible();
    await expect(roster.getByText("Jamshid", { exact: true })).toBeVisible();
    await page.locator("#btn-analytics").click();
    const row = page.locator(".stats-row").filter({ hasText: "Aziza" });
    page.once("dialog", dialog => dialog.accept());
    await row.getByRole("button", { name: "Darsdan chiqarish" }).click();
    await expect(leaving).toHaveURL(/closed\.html\?.*reason=removed/);
    await expect(leaving.locator("#survey")).not.toBeVisible();
    await expect(staying.locator("#participants-grid").getByText("Aziza", { exact: true })).toHaveCount(0);
    await expect(roster.getByText("Aziza", { exact: true })).toHaveCount(0);

    await page.locator("#panel-close").click();
    page.once("dialog", dialog => dialog.accept());
    await page.locator("#btn-end-lesson").click();
    await expect(page.locator("#report")).toBeVisible();
    await expect(staying.locator("#survey")).toBeVisible();
    await expect(staying.locator("#report")).not.toBeVisible();
    await staying.reload();
    await expect(staying.locator("#survey")).toBeVisible();
  } finally {
    await leaving.close();
    await staying.close();
  }
});
