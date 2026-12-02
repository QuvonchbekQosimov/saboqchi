import { test, expect } from "@playwright/test";

test("a private topic opens the teaching room and survives refresh", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Bugun nimani o‘rganamiz?").fill("Mening mavzum");
  await page.getByRole("button", { name: "Birinchi darsimni boshlash" }).click();
  const draft = page.getByRole("textbox", { name: "Xabar matni" });
  await expect(draft).toHaveValue("Mening mavzum");
  expect(page.url()).toContain("rejim=teach");
  expect(page.url()).not.toContain("Mening");
  await expect.poll(() => page.evaluate(async () => {
    const databases = await indexedDB.databases();
    return databases.some(db => db.name === "saboqchi-workspace");
  })).toBe(true);
  await page.reload();
  await expect(draft).toHaveValue("Mening mavzum");
});

test("a lesson saved before the migration keeps its transcript and draft", async ({ page }) => {
  const lessonId = "a33cb9ac-e6ba-4057-95b2-1fe54d09c160";
  await page.goto("/");
  await page.evaluate(async (id) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("saboqchi-workspace", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("workspace");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction("workspace", "readwrite");
        transaction.oncomplete = () => resolve();
        transaction.onabort = () => reject(transaction.error);
        transaction.objectStore("workspace").put({
          mode: "teach",
          phase: "practice",
          level: "auto",
          messages: [
            { role: "user", id: "saved-answer", text: "Oldingi javobim", practiceAnswer: true },
            { role: "assistant", actor: "Qiziquvchan o‘quvchi", text: "Oldingi savol" },
          ],
          goals: [],
          lastReply: null,
          draft: "Saqlangan qoralama",
          ending: false,
          handRaised: false,
        }, `lesson:${id}:chat`);
      });
    } finally {
      database.close();
    }
  }, lessonId);

  await page.goto(`/ish-xonasi?rejim=teach&dars=${lessonId}`);
  const transcript = page.getByRole("log");
  await expect(transcript.locator('[data-author-kind="human"]')).toContainText("Oldingi javobim");
  await expect(transcript.locator('[data-author-kind="ai"]')).toContainText("Qiziquvchan o‘quvchi");
  await expect(page.getByRole("textbox", { name: "Xabar matni" })).toHaveValue("Saqlangan qoralama");
});

test("mobile entrance and independent sample reach a report", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("link", { name: "Tayyor mashqni sinash" }).click();
  await page.getByRole("region", {name:"Tezlikdan masofani topish"}).getByRole("button", { name: "Mashqni boshlash" }).click();
  await page.getByLabel("Masofa (metr)").fill("12");
  await page.getByRole("button", { name: "Xulosani ko‘rish" }).click();
  await expect(page.getByRole("heading", { name: "Mashq xulosasi" })).toBeVisible();
});

test("guided lesson reaches the learner and a summary with a fixture provider", async ({ page }) => {
  await page.route("**/api/access", route => route.fulfill({ json: { enabled: true, configured: true } }));
  await page.route("**/api/lesson", route => {
    const request = route.request().postDataJSON();
    const message = request.action === "finish" ? "Mashq yakunlandi." : "Fikringizni misol bilan tushuntiring.";
    return route.fulfill({ json: { message, goals: [], drawing: [], observations: [], nextStep: "" } });
  });
  await page.goto("/");
  await page.getByLabel("Bugun nimani o‘rganamiz?").fill("Suhbat odobi");
  await page.getByRole("button", { name: "Birinchi darsimni boshlash" }).click();
  const draft = page.getByRole("textbox", { name: "Xabar matni" });
  await expect(draft).toHaveValue("Suhbat odobi");
  await draft.press("Enter");
  await page.getByRole("button", { name: "Endi men tushuntiraman" }).click();
  await draft.fill("Avval suhbatdoshning gapini tinglaymiz.");
  await draft.press("Enter");
  await page.getByRole("button", { name: "Yakunlash" }).click();
  await expect(page.getByRole("heading", { name: "Mashq xulosasi" })).toBeVisible();
});

test("home walkthrough shows questions from AI and an invited friend", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");
  await page.getByRole("link", { name: "Namunani sinash", exact: true }).click();
  await page.getByRole("button", { name: "Endi men tushuntiraman" }).click();
  await expect(page.getByRole("heading", { name: "«Taqdimotim yaxshimi?» desam bo‘ladimi?" })).toBeFocused();
  await page.getByRole("radio", { name: "Taqdimotim sizga yoqdimi?" }).check();
  await page.getByRole("button", { name: "Javobni tekshirish" }).click();
  await expect(page.locator("#tour-feedback")).toContainText("Qaysi qism");

  await page.getByRole("radio", { name: "Kirishda mavzuning qaysi joyi tushunarsiz qoldi?" }).check();
  await page.getByRole("button", { name: "Javobni tekshirish" }).click();
  await page.getByRole("button", { name: "Keyingi savol" }).click();
  await expect(page.getByRole("heading", { name: "Taqdimotim besh daqiqaga sig‘masa, qanday so‘rayman?" })).toBeFocused();
  await page.getByRole("radio", { name: "Besh daqiqaga sig‘dirish uchun qaysi fikrlarni qoldirganim ma’qul?" }).check();
  await page.getByRole("button", { name: "Javobni tekshirish" }).click();
  await page.getByRole("button", { name: "Mashqni yakunlash" }).click();
  await expect(page.getByRole("heading", { name: "Savolingiz aniq bo‘ldi." })).toBeFocused();
  await page.getByRole("button", { name: "Qayta boshlash" }).click();
  await expect(page.getByRole("heading", { name: "Yaxshi savol qanday beriladi?" })).toBeFocused();
});

test("defense sample switches between committee members and their answers", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Himoya mashqi", exact: true }).click();
  await expect(page.getByText("Nega tadqiqot uchun so‘rovnomani tanladingiz?", { exact: true })).toBeVisible();
  const guest = page.getByRole("button", { name: "Taklif qilingan ustoz" });
  await guest.click();
  await expect(guest).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Natijalaringizni boshqa universitetlarga ham tatbiq etsa bo‘ladimi?")).toBeVisible();
  await page.getByRole("button", { name: "Namuna javobni ko‘rish" }).click();
  await expect(page.getByText(/So‘rovnomada bitta universitet talabalari/)).toBeVisible();
  await page.getByRole("button", { name: "AI o‘qituvchi" }).click();
  await expect(page.getByRole("button", { name: "Namuna javobni ko‘rish" })).toHaveAttribute("aria-expanded", "false");
});

test("home sections fill the viewport and link to the next section", async ({ page }) => {
  const viewport = { width: 1473, height: 775 };
  await page.setViewportSize(viewport);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const documentRoot = page.locator("html");
  await expect(documentRoot).toHaveCSS("scroll-behavior", "smooth");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(documentRoot).toHaveCSS("scroll-behavior", "auto");

  const sectionIds = ["kirish", "goya", "jarayon", "namoyish", "himoya", "savollar", "boshlash"];
  const sections = page.locator("main > section.landing-scene");
  const headerHeight = await page.locator("header.landing-header").evaluate(header => header.getBoundingClientRect().height);
  await expect(sections).toHaveCount(sectionIds.length);

  for (const [index, id] of sectionIds.entries()) {
    const section = sections.nth(index);
    const nextId = sectionIds[index + 1] ?? "yordam";
    await expect(section).toHaveAttribute("id", id);
    await expect(section.locator(".section-next-link")).toHaveAttribute("href", `#${nextId}`);
    const sectionHeight = await section.evaluate(element => element.getBoundingClientRect().height);
    expect(sectionHeight).toBeGreaterThanOrEqual(viewport.height - headerHeight - 1);
  }

  const firstNext = page.locator("#kirish .section-next-link");
  const firstButtonBounds = await firstNext.boundingBox();
  expect(firstButtonBounds).not.toBeNull();
  expect(firstButtonBounds!.y + firstButtonBounds!.height).toBeLessThanOrEqual(viewport.height - 8);

  const hero = page.locator("#kirish");
  const topic = hero.getByRole("textbox", { name: "Bugun nimani o‘rganamiz?", exact: true });
  await expect(page.getByRole("textbox", { name: "Bugun nimani o‘rganamiz?", exact: true })).toHaveCount(1);
  await expect(topic).toBeInViewport({ ratio: 1 });
  await expect(hero.getByRole("button", { name: "Birinchi darsimni boshlash", exact: true })).toBeInViewport({ ratio: 1 });
  const suggestion = "Fasllar nega almashadi?";
  await hero.getByRole("button", { name: suggestion, exact: true }).click();
  await expect(topic).toHaveValue(suggestion);

  await firstNext.press("Enter");
  await expect(page).toHaveURL(/#goya$/);
  await expect(page.locator("#goya")).toBeFocused();
  await expect(page.locator("#goya")).toBeInViewport();

  for (const [index, id] of sectionIds.slice(1).entries()) {
    const next = page.locator(`#${id} .section-next-link`);
    const bounds = await next.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(viewport.height - 8);
    await next.click();
    const nextId = sectionIds[index + 2] ?? "yordam";
    await expect(page.locator(`#${nextId}`)).toBeInViewport();
  }
  await expect(page.locator('footer#yordam a[href="#sahifa-boshi"]')).toBeVisible();

  await page.locator("#boshlash").getByRole("link", { name: "Darsni boshlash", exact: true }).click();
  await expect(page).toHaveURL(/#topic$/);
  await expect(topic).toBeInViewport({ ratio: 1 });
  await expect(topic).toHaveValue(suggestion);
});
