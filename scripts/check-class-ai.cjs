const { chromium,expect } = require('@playwright/test');
const { resolve } = require('node:path');

async function main(){
  const base=process.env.SABOQCHI_TEST_URL || 'http://127.0.0.1:3110';
  const fixture=process.argv[2];
  const expected=process.argv[3] || (fixture?'sherbek':'malika');
  const names={malika:'Malika',nodira:'Nodira',sherbek:'Sherbek',aziz:'Aziz'};
  if(!names[expected])throw Error('Unknown AI student');
  const args=fixture?['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+resolve(fixture)+'%noloop']:[];
  const browser=await chromium.launch({channel:process.env.SABOQCHI_BROWSER || 'msedge',args});
  try {
    const context=await browser.newContext({permissions:['microphone']});
    const teacher=await context.newPage();
    const signup=await teacher.request.post(base+'/api/auth/register',{
      headers:{'X-Saboqchi-Account':'1'},
      data:{name:'AI sinov ustoz',email:'qa-'+crypto.randomUUID()+'@example.com',password:'saboqchi lesson passphrase'},
    });
    expect(signup.status(),await signup.text()).toBe(201);
    const classroom=base+'/laboratoriyalar/sinf/';
    const invite=await teacher.request.get(classroom+'api/invite').then(res=>res.json());
    const lan=process.env.SABOQCHI_TEST_LAN==='1';
    const guest=await browser.newPage(lan?{ignoreHTTPSErrors:true,viewport:{width:390,height:844},isMobile:true,hasTouch:true}:{});
    const guestSignup=await guest.request.post(new URL('/api/auth/register',lan?invite.link:base).href,{
      headers:{'X-Saboqchi-Account':'1'},
      data:{name:'AI sinov talaba',email:'qa-guest-'+crypto.randomUUID()+'@example.com',password:'saboqchi lesson passphrase'},
    });
    expect(guestSignup.status()).toBe(201);
    const received=[], replies=[];
    const monitor=page=>page.on('websocket',socket=>{
      if(!socket.url().includes('api/ai-live'))return;
      socket.on('framereceived',({payload})=>{
        const packet=JSON.parse(payload.toString());
        if(packet.kind==='audio')received.push({page,packet,at:Date.now()});
        if(packet.kind==='reply' && page===teacher)replies.push(packet);
      });
    });
    monitor(teacher);monitor(guest);
    await teacher.goto(classroom+'students.html');
    await guest.goto(process.env.SABOQCHI_TEST_LAN === '1'?invite.link:classroom+'students.html?join='+invite.room);
    await guest.locator('#guest-name').fill('Sinov talaba');
    await guest.locator('#join-camera').uncheck();
    await guest.locator('#join-submit').click();
    await expect(guest.locator('#join-dialog')).not.toBeVisible();
    if(lan)expect(await guest.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await guest.locator('#ai-panel summary').click();
    await teacher.locator('#ai-panel summary').click();
    await expect(teacher.locator('#ai-status')).toContainText('Mikrofon yoki');
    if(process.env.SABOQCHI_TEST_RECONNECT==='1'){
      await context.setOffline(true);
      await expect(teacher.locator('#ai-status')).toContainText('Internet uzildi.');
      await new Promise(resolve=>setTimeout(resolve,5000));
      await context.setOffline(false);
      await expect(teacher.locator('#ai-status')).toContainText('Mikrofon yoki');
      expect(received).toHaveLength(0);
    }
    const began=Date.now();
    if(fixture)await teacher.locator('#mic-toggle-btn').click();
    else {
      await teacher.locator('#ai-input').fill('Salom, '+names[expected]+'!');
      await teacher.locator('#ai-form button[type=submit]').click();
    }
    const focus=process.env.SABOQCHI_TEST_FOCUS==='1';
    if(focus){
      await expect(teacher.locator('#ai-transcript')).not.toBeEmpty({timeout:18000});
      await teacher.locator('#participants-grid [data-student-id="'+expected+'"]').click();
      await expect(teacher.locator('#student-dialog')).toBeVisible();
    }
    await expect.poll(()=>received.find(item=>item.page===teacher)?.packet.speaker,{timeout:19000}).toBe(expected);
    await expect.poll(()=>received.find(item=>item.page===guest)?.packet.speaker,{timeout:6000}).toBe(expected);
    const feed=teacher.locator(focus?'#focus-media .camera-feed':'#participants-grid [data-student-id="'+expected+'"] .camera-feed');
    const guestFeed=guest.locator('#participants-grid [data-student-id="'+expected+'"] .camera-feed');
    await Promise.all([feed,guestFeed].map(async item=>{
      await expect(item).toHaveAttribute('data-clip','talking');
      const clip=item.locator('video[data-clip-role="talking"]');
      await expect(clip).toBeVisible();
      expect(await clip.evaluate(video=>!video.paused && video.readyState>=2 && video.muted)).toBe(true);
    }));
    const first=received.find(item=>item.page===teacher).at-began;
    await expect(teacher.locator('#ai-transcript')).not.toBeEmpty();
    await expect(teacher.locator('#ai-reply')).not.toBeEmpty({timeout:20000});
    await Promise.all([feed,guestFeed].map(item=>expect(item).toHaveAttribute('data-clip','listening',{timeout:15000})));
    expect(await feed.locator('video[data-idle]').evaluate(video=>!video.paused)).toBe(true);
    if(focus)await teacher.keyboard.press('Escape');
    const playbackMs=await teacher.evaluate(()=>{
      const from=performance.getEntriesByName('class-ai-input-sent').at(-1)?.startTime;
      const to=performance.getEntriesByName('class-ai-audio-start').at(-1)?.startTime;
      return from===undefined||to===undefined?null:Math.round(to-from);
    });
    const timing=replies.find(reply=>reply.speaker===expected);
    console.log(JSON.stringify({playbackMs,transcriptionMs:timing?.transcriptionMs,firstProviderAudioMs:timing?.firstAudioMs,source:fixture?'Chromium fake capture':'typed',expected,firstAudioFromActionMs:first,receivedByGuest:true,interrupted:timing?.interrupted}));
    teacher.once('dialog',dialog=>dialog.accept());
    await teacher.locator('#btn-end-lesson').click();
    await expect(teacher.locator('#ai-review')).toBeVisible();
    await expect(teacher.locator('#ai-heard-count')).toContainText('1 ta javob');
    await expect(guest.locator('#survey')).toBeVisible();
  } finally {
    await browser.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
