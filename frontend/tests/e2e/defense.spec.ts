import { expect, test } from "@playwright/test";
import { testAccount } from "./test-account";

test("defense attachments stay scoped to their invited room and member", async ({ page }) => {
  await testAccount(page);
  const request=page.request;
  const defense = "/laboratoriyalar/himoya";
  const response = await request.post(defense + "/api/rooms", {
    data: { name: "Sinov himoyachi", title: "Manba bilan himoya" },
  });
  expect(response.status()).toBe(201);
  const room = await response.json();
  const roomQuery = "?room=" + room.id;
  const api = defense + "/api/";
  const asCandidate = { "X-Defense-Participant": room.candidate };
  const source = "Tadqiqot manbasining sinov matni.";
  const upload = await request.post(api + "action" + roomQuery, {
    headers: asCandidate,
    data: {
      action: "addSlide",
      title: "Tadqiqot manbasi",
      fileName: "sinov.txt",
      contentType: "text/plain",
      data: Buffer.from(source).toString("base64"),
    },
  });
  expect(upload.ok()).toBeTruthy();
  const { slides } = await upload.json();
  const file = new URL(defense + slides[0].assetUrl, response.url());
  file.searchParams.set("room", room.id);
  const noAccess = file.pathname + roomQuery;
  expect((await request.get(noAccess)).status()).toBe(401);
  expect((await request.head(noAccess)).status()).toBe(401);
  expect(await (await request.get(noAccess, { headers: asCandidate })).text()).toBe(source);

  const signed = await request.get(file.pathname + file.search);
  expect(signed.status()).toBe(200);
  expect(await signed.text()).toBe(source);
  expect(signed.headers()["cache-control"]).toBe("private, no-store");
  const outsideRoom = new URL(file);
  outsideRoom.searchParams.delete("room");
  expect((await request.get(outsideRoom.pathname + outsideRoom.search)).status()).toBe(404);

  await page.route('**/api/assets/**',route=>route.abort('connectionreset'),{times:1});
  await page.goto(defense + "/" + roomQuery + "#participant=" + room.candidate);
  await expect(page.locator('.text-preview')).toContainText('Matn faylini ochib bo‘lmadi.');
  await page.locator('.text-preview').getByRole('button',{name:'Qayta urinish'}).click();
  await expect(page.locator(".text-preview")).toHaveText(source);
  await page.reload();
  await expect(page.locator(".text-preview")).toHaveText(source);

  const invited = await request.post(api + "action" + roomQuery, {
    headers: asCandidate, data: { action: "judge-invite", role: "chair", label: "Ilmiy rais" },
  });
  expect(invited.ok()).toBeTruthy();
  const { judgeInvites: [invite] } = await invited.json();
  const joined = await request.post(api + "join-judge" + roomQuery, {
    data: { invitation: invite.token, deviceKey: crypto.randomUUID(), name: "Sinov hakam" },
  });
  expect(joined.ok()).toBeTruthy();
  const { participant } = await joined.json();
  const judgeState = await request.get(api + "state" + roomQuery, {
    headers: { "X-Defense-Participant": participant },
  });
  expect(judgeState.status()).toBe(200);
  const conditionalHeaders = {
    "X-Defense-Participant": participant,
    "If-None-Match": judgeState.headers().etag,
  };
  const unchanged = await request.get(api + "state" + roomQuery, { headers: conditionalHeaders });
  expect(unchanged.status()).toBe(304);
  expect((await unchanged.body()).length).toBe(0);
  const judge = await judgeState.json();
  const judgeFile = new URL(defense + judge.slides[0].assetUrl, response.url());
  judgeFile.searchParams.set("room", room.id);
  expect((await request.head(judgeFile.pathname + judgeFile.search)).status()).toBe(200);
  expect((await request.post(api + "action" + roomQuery, {
    headers: asCandidate, data: { action: "revoke-invite", token: invite.token },
  })).ok()).toBeTruthy();
  expect((await request.get(judgeFile.pathname + judgeFile.search)).status()).toBe(401);
  expect((await request.get(api + "state" + roomQuery, { headers: conditionalHeaders })).status()).toBe(401);
  expect((await request.get(file.pathname + file.search)).status()).toBe(200);
});

test("candidate uses material-backed council and resumes the selected workspace at 390px", async ({ page }) => {
  await testAccount(page);
  const request=page.request;
  const defense="/laboratoriyalar/himoya";
  const opening=await request.post(defense+"/api/rooms",{data:{name:"Himoyachi",title:"O‘quv natijalari"}});
  expect(opening.status()).toBe(201);
  const room=await opening.json();
  const api=defense+"/api/action?room="+room.id;
  const headers={"X-Defense-Participant":room.candidate};
  const post=(data:Record<string,unknown>)=>request.post(api,{headers,data});
  const noSource=await post({action:"prepare-council"});
  expect(noSource.status()).toBe(422);
  const bad=await post({action:"addDocument",title:"Bad PDF",contentType:"application/pdf",data:Buffer.from("%PDF-corrupt").toString("base64")});
  expect(bad.status()).toBe(422);
  const material=await post({action:"addDocument", title:"Dissertatsiya", type:"Tadqiqot",
    text:"Tadqiqot maqsadi o‘quv samaradorligini o‘lchash. Natijalar nazorat guruhidagi ballar bilan tekshirildi. Usul ikki guruhga bir xil sinov berishdan iborat."});
  expect(material.ok()).toBeTruthy();
  await page.setViewportSize({width:390,height:844});
  await page.goto(defense+"/?room="+room.id+"#participant="+room.candidate);
  await page.locator('#phase-nav [data-id=questions]').click();
  await page.getByRole("button",{name:"Manbadan savollar tayyorlash"}).click();
  await page.getByRole("button",{name:"Savollarni tayyorlash"}).click();
  await expect(page.locator(".pin-card .defense-evidence")).toContainText("Tadqiqot maqsadi");
  await expect(page.locator(".queue-list .question-row")).toHaveCount(6);
  await page.locator(".queue-list .question-row").first().getByRole("button",{name:"Javob yozish"}).click();
  await page.evaluate(()=>{
    const denied=class { onerror?: (result:{error:string})=>void; start(){ this.onerror?.({error:'not-allowed'}); } abort(){} };
    Object.defineProperty(window,'SpeechRecognition',{configurable:true,value:denied});
  });
  await page.getByRole('button',{name:'Mikrofonda javob berish'}).click();
  await expect(page.locator('#defense-dictation')).toContainText('Mikrofonga ruxsat');
  await page.locator('textarea[name=answer]').fill("Biz bir xil topshiriq va vaqt chegarasini qo‘lladik.");
  await page.getByRole("button",{name:"Javobni yuborish"}).click();
  await page.getByRole("button",{name:"Mashq xulosasi"}).click();
  await expect(page.locator("#dialog")).toContainText("1 / 6 savolga javob berildi.");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
  await page.reload();
  await expect(page.locator('#connection')).toContainText('Mahalliy');
  await page.context().setOffline(true);
  await expect(page.locator('#connection')).toContainText('Ulanish uzildi');
  await page.context().setOffline(false);
  await expect(page.locator('#connection')).toContainText('Mahalliy');
  await expect(page.locator(".queue-list")).toContainText("Biz bir xil topshiriq");
  await page.locator('#phase-nav [data-id=council]').click();
  await expect(page.locator('#phase-nav [data-id=council]')).toHaveAttribute("aria-current","page");
  await page.locator('#phase-nav [data-id=presentation]').click();
  await expect(page.locator('#phase-nav [data-id=presentation]')).toHaveAttribute("aria-current","page");
});
