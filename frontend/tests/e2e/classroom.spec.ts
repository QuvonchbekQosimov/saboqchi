import { expect, test } from "@playwright/test";
import { testAccount } from "./test-account";

test("removing one student and ending the lesson update every participant", async ({ baseURL, browser, page }) => {
  test.setTimeout(45_000);
  const classroom = "/laboratoriyalar/sinf/";
  await testAccount(page);
  await page.goto(classroom + "students.html");
  const invite = await page.request.get(classroom + "api/invite");
  expect(invite.ok()).toBeTruthy();
  const { room } = await invite.json();
  for (let refresh = 0; refresh < 23; refresh++) {
    const reused = await page.request.get(classroom + "api/invite");
    expect(reused.ok()).toBeTruthy();
    expect((await reused.json()).room).toBe(room);
  }
  const address = new URL(classroom + "students.html?join=" + room, baseURL).href;
  const leaving = await browser.newPage({ viewport: { width: 375, height: 812 } });
  const staying = await browser.newPage({ viewport: { width: 1280, height: 800 } });

  try {
    for (const [student, name] of [[leaving, "Aziza"], [staying, "Jamshid"]] as const) {
      await testAccount(student,name==="Aziza"?1:2);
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
    const readmission = await leaving.request.post(classroom + "api/students?room=" + room, {
      data: { name: "Aziza", key: crypto.randomUUID().replaceAll("-", "") },
    });
    expect(readmission.status()).toBe(403);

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

test("lesson charts show measured evidence and fit a small screen", async ({ page }) => {
  await testAccount(page);
  const start = Date.UTC(2026, 11, 3, 8);
  await page.route("**/laboratoriyalar/sinf/api/report?*", route => route.fulfill({
    json: {
      role: "teacher", eligible: 3, received: 2, average: 4.5,
      ratings: [0, 0, 0, 1, 1], notes: [{ topic: "Kasrlar", issue: "Misollar", note: "Ko‘proq misol kerak." }],
      counts: [{ issue: "Misollar", count: 1 }, { issue: "Qiyinchilik bo‘lmadi", count: 1 }],
      topics: [{ topic: "Kasrlar", count: 1 }],
      activity: {
        started: start, ended: start + 360_000, durationMs: 320_000,
        title: "Kasrlarni qo‘shish", participants: 3, answered: 1, dismissed: 0,
        pending: ["Umumiy maxraj qanday tanlanadi?"], chatCount: 2,
        timeline: [{ at: start + 1000, source: "lesson", text: "Kasrlar" }],
        aiEvents: [
          { id: "t1", source: "teacher", at: start + 10_000, text: "Endi suratlarni qo‘shamiz." },
          { id: "a1", source: "ai", replyTo: "t1", student: "malika", at: start + 12_000, topic: "Kasrlar",
            text: "Avval maxrajlarni tenglashtiramiz.", transcriptionMs: 1700, firstAudioMs: 1000 },
          { id: "feedback", source: "analysis", evidenceId: "t1", topic: "Kasrlar",
            advice: "Umumiy maxraj topish qadamini ko‘rsating." },
          { id: "played", source: "ai-delivered", replyTo: "a1" },
          { id: "a2", source: "ai", replyTo: "t1", student: "aziz", at: start + 62_000, topic: "Kasrlar",
            text: "Misolni yozib olaman.", textOnly: true },
          { id: "quota", source: "ai-service", issue: "voice", at: start + 145_000 },
        ],
        aiAnswersByTopic: [["Kasrlar", 2]], aiHeardByTopic: [["Kasrlar", 1]],
      },
    },
  }));

  await page.goto("/laboratoriyalar/sinf/closed.html?host=1&room=report-test");
  await expect(page.getByRole("heading", { name: "Kasrlarni qo‘shish" })).toBeVisible();
  await expect(page.locator("#rating-chart")).toContainText("50%");
  await expect(page.locator("#ai-review-bars")).toContainText("2 ta tayyorlangan · 1 ta oxirigacha ijro etilgan");
  await expect(page.locator("#ai-service-counts")).toContainText("Gemini ovozi · 1 ta");
  await expect(page.locator("#voice-speed-bars")).toContainText("1,5 soniyadan kam · 1 ta (100%)");
  await expect(page.locator("#ai-teaching-panel")).toContainText("Umumiy maxraj topish qadamini ko‘rsating.");
  await expect(page.locator("#notes")).toContainText("Ko‘proq misol kerak.");
  const timeline = page.locator(".timeline-cell");
  await expect(timeline.first()).toHaveAttribute("aria-pressed", "true");
  await timeline.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(timeline.nth(1)).toBeFocused();
  await expect(timeline.nth(1)).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#timeline-detail-list")).toContainText("Aziz");
  await timeline.nth(3).click();
  await expect(page.locator("#timeline-detail-list")).toContainText("vaqtincha cheklangan");

  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  expect(await page.locator(".timeline-stack span").first().evaluate(bar => getComputedStyle(bar).animationName)).toBe("none");
  await expect(page.locator("#report")).toBeVisible();
});
