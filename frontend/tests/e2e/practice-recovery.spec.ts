import { expect, test } from "@playwright/test";
import { testAccount } from "./test-account";

test("practice keeps accounts separate and does not reopen an archived source", async ({page}) => {
  const privateText="Birinchi hisobning alohida mashq matni.";
  const input=page.getByLabel("O‘zlashtirish manbasi");
  await testAccount(page);
  await page.goto("/ozlashtirish");
  await expect(input).toBeEnabled();
  await input.fill(privateText);
  await page.getByRole("button",{name:"Mashqni boshlash",exact:true}).click();
  await expect(page.getByRole("log")).toContainText("Manba saqlandi");
  await page.context().clearCookies();
  await testAccount(page,1);
  await page.reload();
  await expect(input).toBeEnabled();
  await expect(input).toHaveValue("");
  await page.context().clearCookies();
  await testAccount(page);
  await page.reload();
  await expect(input).toHaveValue(privateText);

  const headers={"X-Saboqchi-Account":"1"};
  const source="Fotosintez yorug‘lik energiyasidan foydalanadi.";
  const published=await page.request.post("/api/elonlar",{headers,data:{title:"Sinov",description:"Mashq",source}});
  expect(published.status()).toBe(201);
  const {id}=await published.json();
  await page.goto("/ozlashtirish?manba="+id);
  await expect(input).toHaveValue(source);
  expect((await page.request.delete("/api/elonlar/"+id,{headers})).ok()).toBeTruthy();
  await page.reload();
  await expect(page.locator(".lab-error")).toContainText("Bu manba olib tashlangan");
  await expect(input).toHaveValue("");
  await expect(page.getByLabel("Savolingiz")).toBeDisabled();
});
