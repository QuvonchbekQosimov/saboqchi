import { expect, test } from "@playwright/test";
import { testAccount } from "./test-account";

test("anonymous actions redirect and protected APIs require an account", async ({ page }) => {
  const cards=[
    ["Sinfni ochish","/laboratoriyalar/sinf/students.html"],
    ["Himoyani ochish","/laboratoriyalar/himoya/"],
    ["Mashqni ochish","/ozlashtirish"],
  ];
  for(const [label,destination] of cards){
    await page.goto("/#laboratoriyalar");
    await page.getByRole("region",{name:"Ish joyingizni tanlang"}).getByRole("link",{name:label}).click();
    await expect(page).toHaveURL(url=>url.pathname==="/login" && url.searchParams.get("next")===destination);
  }
  for(const route of ["/board/index.html","/hisob","/laboratoriyalar/sinf/closed.html?host=1&room=private"]){
    await page.goto(route);
    await expect(page).toHaveURL(url=>url.pathname==="/login" && url.searchParams.get("next")===route);
  }
  await page.goto('/laboratoriyalar/sinf/%73tudents.html');
  await expect(page).toHaveURL(url=>url.pathname==='/login' && url.searchParams.get('next')==='/laboratoriyalar/sinf/students.html');
  const protectedGets=["/laboratoriyalar/sinf/api/invite","/laboratoriyalar/sinf/api/report?room=private",
    "/laboratoriyalar/himoya/api/state","/api/access","/api/laboratoriya/manba/"+ "a".repeat(32)];
  const protectedPosts=["/laboratoriyalar/himoya/api/rooms","/laboratoriyalar/himoya/api/action","/laboratoriyalar/himoya/api/join-judge",
    "/laboratoriyalar/sinf/api/lesson","/laboratoriyalar/sinf/api/students","/api/laboratoriya/ozlashtirish",
    "/api/laboratoriya/ozlashtirish/fayl","/api/laboratoriya/manba","/api/lesson","/api/live","/api/speech","/api/transcribe"];
  for(const route of protectedGets)expect((await page.request.get(route)).status(),route).toBe(401);
  for(const route of protectedPosts)expect((await page.request.post(route,{data:{}})).status(),route).toBe(401);
  expect((await page.request.get("/api/health")).status()).toBe(200);
  expect((await page.request.get("/api/elonlar")).status()).toBe(200);
  await page.context().addCookies([{name:"saboqchi_account",value:"invalid-session",url:new URL(page.url()).origin}]);
  await page.goto("/ozlashtirish");
  await expect(page).toHaveURL(/\/login\?next=/);
});

test("registering from a defense invitation returns there and logout revokes access", async ({ page, browser }) => {
  const creator=await browser.newPage();
  await testAccount(creator);
  try {
    const response=await creator.request.post("/laboratoriyalar/himoya/api/rooms",{data:{name:"Himoyachi",title:"Taklif sinovi"}});
    expect(response.status()).toBe(201);
    const room=await response.json();
    const route="/laboratoriyalar/himoya/?room="+room.id+"#participant="+room.candidate;
    await page.goto(route);
    await expect(page).toHaveURL(/\/login\?next=/);
    await page.getByRole("link",{name:"Hisob ochish"}).click();
    await expect(page).toHaveURL(url=>url.pathname==="/royxatdan-otish" && url.searchParams.get("next")===route);
    const password="new account passphrase";
    await page.getByLabel("Ism",{exact:true}).fill("Taklif qilingan");
    await page.getByLabel("Email manzil").fill(`invite-${crypto.randomUUID()}@example.com`);
    await page.getByLabel("Parol",{exact:true}).fill(password);
    await page.getByLabel("Parolni takrorlang").fill(password);
    await page.getByRole("button",{name:"Ro‘yxatdan o‘tish"}).click();
    await expect(page.locator("#phase-nav")).toBeVisible();
    await expect(page).toHaveURL(url=>url.pathname==="/laboratoriyalar/himoya/" && url.searchParams.get("room")===room.id);
    await page.goto("/ozlashtirish");
    await expect(page.getByRole("heading",{name:"O‘zlashtirish"})).toBeVisible();
    await page.goto("/hisob");
    await page.getByRole("button",{name:"Hisobdan chiqish"}).click();
    await expect(page).toHaveURL(/\/(?:login|kirish)$/);
    await page.goto(route);
    await expect(page).toHaveURL(/\/login\?next=/);
  } finally {
    await creator.close();
  }
});
