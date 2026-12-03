import { test, expect } from "@playwright/test";
import { testAccount } from "./test-account";

test("DOCX practice keeps source context, retries failures, and fits 390px", async ({page})=>{
  await testAccount(page);
  await page.setViewportSize({width:390,height:844});
  await page.goto("/ozlashtirish");
  const upload=page.getByLabel("Manba faylini yuklash");
  await upload.setInputFiles({name:"empty.txt",mimeType:"text/plain",buffer:Buffer.alloc(0)});
  await expect(page.locator(".lab-error")).toContainText("fayl bo‘sh");
  await upload.setInputFiles({name:"fotosintez.docx",mimeType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",buffer:Buffer.from("UEsDBBQAAAAIAIAmg12jDmD1uwAAABsBAAARAAAAd29yZC9kb2N1bWVudC54bWxtkDFuwzAMRa9C5ABW0KGD4XrsGbrSliKzkUiHouKopy8UoGiHLu9v73/86Ri9rDUHNnjkxGU83k6b2T46V9YtZCyD7IEfOV1EM1oZRKM7RP2usoZSiGNO7uV8fnUZiU/zdIyL+NZz79AOm9/FpBBb+IIr6iKMBsiRvJKHO8KtNikbcFWChRIyLBIT3eATFZvwMLmu6dQnn/K/DR9JVC6UEjTRGhNdIXDQSA0LMUGrhp7+87ifye73jvkbUEsBAhQAFAAAAAgAgCaDXaMOYPW7AAAAGwEAABEAAAAAAAAAAAAAAIABAAAAAHdvcmQvZG9jdW1lbnQueG1sUEsFBgAAAAABAAEAPwAAAOoAAAAAAA==","base64")});
  await expect(page.locator("#practice-source")).toHaveValue(/Fotosintez/);
  await page.getByRole("button",{name:"Mashqni boshlash"}).click();
  let failed=false;
  await page.route("**/api/laboratoriya/ozlashtirish",route=>{
    if(failed)return route.continue();
    failed=true;return route.abort("internetdisconnected");
  });
  await page.getByLabel("Savolingiz").fill("Xlorofill nima?");
  await page.getByRole("button",{name:"Yuborish"}).click();
  await expect(page.locator(".lab-error")).toContainText("Savolingiz saqlandi");
  await page.getByRole("button",{name:"Qayta urinish"}).click();
  await expect(page.locator(".lab-messages blockquote").last()).toContainText("Xlorofill");
  await page.getByLabel("Savolingiz").fill("Buni soddaroq tushuntiring");
  await page.getByRole("button",{name:"Yuborish"}).click();
  await expect(page.locator(".lab-messages blockquote")).toHaveCount(2);
  await expect(page.locator(".lab-messages blockquote").last()).toContainText("Xlorofill");
  await page.reload();
  await expect(page.locator(".lab-messages")).toContainText("Buni soddaroq tushuntiring");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
});

test("the home page connects all three modes from the main cards and final navigation", async ({ page }) => {
  await page.setViewportSize({ width: 1473, height: 775 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("O‘quvchi → Ustoz");
  await page.getByRole("link", { name: "Rejimni tanlash" }).click();
  await expect(page).toHaveURL(/#laboratoriyalar$/);

  const cards = page.getByRole("region", { name: "Ish joyingizni tanlang" });
  const final = page.getByRole("navigation", { name: "Mashg‘ulot rejimlari" });
  const modes = [
    ["Sinfni ochish", "Jonli dars", "/laboratoriyalar/sinf/students.html"],
    ["Himoyani ochish", "Ilmiy himoya", "/laboratoriyalar/himoya/"],
    ["Mashqni ochish", "O‘zlashtirish", "/ozlashtirish"],
  ];

  for (const [action, label, href] of modes) {
    await expect(cards.getByRole("link", { name: action })).toHaveAttribute("href", href);
    await expect(final.getByRole("link", { name: label })).toHaveAttribute("href", href);
  }
  await expect(page.getByRole("link", { name: /keyingi bo‘lim/i })).toHaveCount(0);

  const preview = page.getByRole("figure", { name: "Saboqchi xonalari namunasi" });
  await expect(preview.getByText("Sinf doskasi")).toBeVisible();
  await preview.getByRole("button", { name: "Ilmiy himoya" }).click();
  await expect(preview.getByText("Taqdimot va kengash")).toBeVisible();
  await expect(preview.getByRole("link", { name: "Himoyani ochish" })).toHaveAttribute("href", modes[1][2]);
});

test("old workroom links land in the current modes", async ({ page }) => {
  await testAccount(page);
  await page.goto("/ish-xonasi?rejim=teach&dars=a33cb9ac-e6ba-4057-95b2-1fe54d09c160");
  await expect(page).toHaveURL(/\/laboratoriyalar\/sinf\/students\.html$/);
  await page.goto("/ish-xonasi?rejim=defend");
  await expect(page).toHaveURL(/\/laboratoriyalar\/himoya\/$/);
  await page.goto("/ish-xonasi?rejim=learn");
  await expect(page).toHaveURL(/\/ozlashtirish$/);
});

test("a shared source opens on mobile and practice survives refresh", async ({ browser, page }) => {
  await testAccount(page);
  await page.goto("/ozlashtirish");
  const material = "Fotosintezda o‘simliklar quyosh nuridan foydalanadi. Barglar kislorod ajratadi.";
  await page.getByLabel("O‘zlashtirish manbasi").fill(material);
  await page.getByRole("button", { name: "Mashqni boshlash", exact: true }).click();
  await page.getByRole("button", { name: "Manba havolasini yaratish" }).click();
  const link = await page.getByLabel("Talabaga yuboriladigan havola").inputValue();
  const guest = await browser.newPage({ viewport: { width: 320, height: 700 } });
  try {
    await testAccount(guest,1);
    await guest.goto(link);
    await expect(guest.getByLabel("O‘zlashtirish manbasi")).toHaveValue(material);
    expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await guest.getByRole("button", { name: "Mashq tuzish", exact: true }).click();
    await expect(guest.getByLabel("Mashq javobi")).toBeVisible();
    await guest.getByLabel("Mashq javobi").fill("Mening javobim");
    await guest.reload();
    await expect(guest.getByLabel("Mashq javobi")).toHaveValue("Mening javobim");
    await guest.getByRole("button", { name: "Mashqni o‘tkazish" }).click();
    await expect(guest.getByLabel("Savolingiz")).toBeEnabled();
  } finally {
    await guest.close();
  }
});

test("mobile entrance and independent sample reach a report", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("link", { name: "Namuna mashq", exact: true }).click();
  await page.getByRole("region", { name: "Tezlikdan masofani topish" }).getByRole("button", { name: "Mashqni boshlash" }).click();
  await page.getByLabel("Masofa (metr)").fill("12");
  await page.getByRole("button", { name: "Xulosani ko‘rish" }).click();
  await expect(page.getByRole("heading", { name: "Mashq xulosasi" })).toBeVisible();
});

test("the teaching preview guides a visitor through feedback and lets them restart", async ({ page }) => {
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
  await page.goto("/#himoya");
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
