import { expect, test, type Page } from "@playwright/test";

const classroom = "/laboratoriyalar/sinf/";

test.use({
  launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
  permissions: ["microphone", "camera"],
});

test("two students resume the board after an interruption and keep live media", async ({ browser, page, baseURL }) => {
  test.setTimeout(55_000);
  const registration = await page.request.post("/api/auth/register", {
    headers: { "X-Saboqchi-Account": "1" },
    data: {
      name: "Ustoz", email: `classroom-recovery-${crypto.randomUUID()}@example.com`,
      password: "classroom recovery passphrase",
    },
  });
  expect(registration.status()).toBe(201);
  const invite = await page.request.get(classroom + "api/invite");
  expect(invite.ok()).toBeTruthy();
  const { room } = await invite.json();
  const address = new URL(classroom + "students.html?join=" + room, baseURL).href;

  const students = await Promise.all([
    browser.newPage({ viewport: { width: 390, height: 844 }, permissions: ["microphone", "camera"] }),
    browser.newPage({ permissions: ["microphone", "camera"] }),
  ]);
  const boardColor = (target: Page) => target.evaluate(() => Reflect.get(window, "lesson").board().background);
  const changeBoard = (color: string) => page.evaluate(background => Reflect.get(window, "lesson").change({
    elements: [], files: {}, background,
  }), color);
  const boardWrites: string[] = [];
  await page.route("**/api/lesson?*", async route => {
    const request = route.request();
    if (request.method() !== "POST" || request.postDataJSON().action !== "board") return route.continue();
    boardWrites.push(request.postDataJSON().writeId);
    if (boardWrites.length !== 1) return route.continue();
    const committed = await route.fetch();
    expect(committed.ok()).toBeTruthy();
    return route.abort("connectionreset");
  });

  try {
    await page.goto(classroom + "students.html");
    await Promise.all(students.map(async (student, index) => {
      await student.goto(address);
      await student.locator("#guest-name").fill(index === 0 ? "Aziza" : "Jamshid");
      await student.locator("#join-camera").uncheck();
      await student.locator("#join-submit").click();
      await expect(student.locator("#join-dialog")).not.toBeVisible();
    }));
    await expect(page.locator("[data-guest]")).toHaveCount(2);
    await page.locator("#btn-return-board").click();
    await expect(page.locator("#whiteboard")).toHaveAttribute("src", "/board/index.html");
    await Promise.all(students.map(student => expect(student.locator("#board-view")).toBeVisible()));
    await expect.poll(() => Promise.all(students.map(boardColor))).toEqual(["#ffffff", "#ffffff"]);

    await page.context().setOffline(true);
    await students[0].context().setOffline(true);
    await expect(page.locator("#connection-state")).toContainText("Internet uzildi");
    await changeBoard("#dbeafe");
    await expect.poll(() => boardColor(page)).toBe("#dbeafe");
    await expect.poll(() => boardColor(students[1])).toBe("#ffffff");

    await page.context().setOffline(false);
    await expect.poll(() => boardWrites.length).toBeGreaterThanOrEqual(2);
    expect(boardWrites[1]).toBe(boardWrites[0]);
    await expect.poll(() => boardColor(students[1])).toBe("#dbeafe");
    await changeBoard("#e0f3e8");
    await expect.poll(() => boardColor(students[1])).toBe("#e0f3e8");
    await students[0].context().setOffline(false);
    await expect.poll(() => boardColor(students[0])).toBe("#e0f3e8");

    await page.locator("#camera-toggle").click();
    await expect(page.locator("#camera-toggle")).toHaveAttribute("aria-pressed", "true");
    await page.locator("#mic-toggle-btn").click();
    await expect(page.locator("#mic-toggle-btn")).toHaveAttribute("aria-pressed", "true");
    await Promise.all(students.map(async student => {
      await expect(student.locator("#teacher-feed .camera-feed.live video")).toBeVisible({ timeout: 18000 });
      await expect.poll(() => student.locator("#teacher-feed video").evaluate(video => (video as HTMLVideoElement).videoWidth)).toBeGreaterThan(0);
      await expect(student.locator('audio[data-speaker="teacher"]')).toHaveCount(1);
    }));
    await students[0].locator("#mic-toggle-btn").click();
    const micFromStudent = 'audio[data-speaker]:not([data-speaker="teacher"])';
    await expect(page.locator(micFromStudent)).toHaveCount(1);
    await expect(students[1].locator(micFromStudent)).toHaveCount(1);
    await students[0].locator("#mic-toggle-btn").click();
    await expect(page.locator(micFromStudent)).toHaveCount(0);

    await page.locator("#back-gallery").click();
    page.once("dialog", dialog => dialog.accept());
    await page.locator("#btn-end-lesson").click();
    await expect(page.locator("#report")).toBeVisible();
    await Promise.all(students.map(student => expect(student.locator("#survey")).toBeVisible()));
  } finally {
    await Promise.all(students.map(student => student.close()));
  }
});
