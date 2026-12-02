import { expect, test } from "@playwright/test";

test("defense attachments stay scoped to their invited room and member", async ({ page, request }) => {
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

  await page.goto(defense + "/" + roomQuery + "#participant=" + room.candidate);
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
