import { expect, test } from "@playwright/test";

for (const width of [1440, 390]) {
  test(`production pages render at ${width}px with no uncaught errors or failed assets`, async ({ page }) => {
    test.setTimeout(55_000);
    await page.setViewportSize({width,height:900});
    const errors:string[]=[];
    const failures:string[]=[];
    page.on("pageerror", error=>errors.push(error.message));
    page.on("console", message=>{if(message.type()==="error")errors.push(message.text());});
    page.on("response", response=>{if(response.status()>=400)failures.push(response.status()+" "+new URL(response.url()).pathname);});
    const account=await page.request.post("/api/auth/register",{
      headers:{"X-Saboqchi-Account":"1"},
      data:{name:"QA ustoz",email:`matrix-${crypto.randomUUID()}@example.com`,password:"production matrix passphrase"},
    });
    expect(account.status()).toBe(201);
    const dimensions=async()=>{
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    };
    for(const route of ["/","/rejimlar","/darslar","/tariflar","/qollanma","/dizayn","/hisob","/namuna","/ozlashtirish"]){
      const response=await page.goto(route);
      expect(response?.ok(),route).toBeTruthy();
      await expect(page.locator("main").first()).toBeVisible();
      await dimensions();
    }
    const defense="/laboratoriyalar/himoya";
    const created=await page.request.post(defense+"/api/rooms",{data:{name:"QA himoyachi",title:"Ilmiy tadqiqot"}});
    expect(created.status()).toBe(201);
    const room=await created.json();
    await page.goto(defense+"/?room="+room.id+"#participant="+room.candidate);
    await expect(page.locator("#phase-nav")).toBeVisible();
    for(const view of ["council","questions","documents","presentation"]){
      const tab=page.locator(`#phase-nav [data-id=${view}]`);
      await tab.click();
      await expect(tab).toHaveAttribute("aria-current","page");
      await dimensions();
    }
    await page.goto("/laboratoriyalar/sinf/students.html");
    await page.locator("#btn-return-board").click();
    await expect(page.locator("#board-view")).toBeVisible();
    await expect(page.locator("#whiteboard")).toHaveAttribute("src","/board/index.html");
    await expect(page.frameLocator("#whiteboard").locator(".excalidraw")).toBeVisible();
    await dimensions();
    await page.locator("#back-gallery").click();
    page.once("dialog",dialog=>dialog.accept());
    await page.locator("#btn-end-lesson").click();
    await expect(page.locator("#report")).toBeVisible();
    await dimensions();
    expect(errors).toEqual([]);
    expect(failures).toEqual([]);
  });
}
