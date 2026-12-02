const {chromium,expect}=require('@playwright/test');
(async()=>{const b=await chromium.launch({channel:process.env.SABOQCHI_BROWSER || 'msedge',args:['--no-proxy-server','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});try{
const base=(process.env.SABOQCHI_TEST_URL || 'http://127.0.0.1:3080')+'/laboratoriyalar/himoya/';
const createRoom=await fetch(base+'api/rooms',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Sinovchi',title:'Media sinovi'})});
if(!createRoom.ok)throw Error("Room setup: "+createRoom.status+" "+await createRoom.text());
const room=await createRoom.json();
const createInvite=await fetch(base+'api/action?room='+room.id,{method:'POST',
  headers:{'Content-Type':'application/json','X-Defense-Participant':room.candidate},
  body:JSON.stringify({action:'judge-invite',role:'chair',label:'Media sinovi'})});
if(!createInvite.ok)throw Error("Judge invite: "+createInvite.status+" "+await createInvite.text());
const invite=await createInvite.json();
const p=await b.newPage({ignoreHTTPSErrors:true}),j=await b.newPage({ignoreHTTPSErrors:true});
await j.addInitScript(()=>{
  const sources=[];
  navigator.mediaDevices.getUserMedia=async constraints=>{
    if(constraints.video){
      const canvas=document.createElement('canvas');
      canvas.width=320;canvas.height=180;
      const ctx=canvas.getContext('2d');let tick=0;
      const draw=()=>{ctx.fillStyle=tick++%2?'#007868':'#243444';ctx.fillRect(0,0,320,180);};
      draw();setInterval(draw,90);sources.push(canvas);
      return canvas.captureStream(10);
    }
    const audio=new AudioContext(),oscillator=audio.createOscillator();
    const out=audio.createMediaStreamDestination();
    oscillator.connect(out);oscillator.start();sources.push(audio,oscillator,out);
    return out.stream;
  };
});
await p.goto(base+'?room='+room.id+'#participant='+room.candidate);await j.goto(room.inviteOrigin+'/laboratoriyalar/himoya/?room='+room.id+'#taklif='+invite.judgeInvites[0].token);
await j.locator('#judge-entry [name=name]').fill('Sinov ustoz');await j.locator('#judge-entry button').click();
await p.locator('[data-action=phase][data-id=questions]').click();
await p.waitForFunction(()=>[...document.querySelectorAll('#ai-judges video')].length===2 && [...document.querySelectorAll('#ai-judges video')].every(v=>v.readyState>=2));
await p.locator('[data-action=phase][data-id=presentation]').click();
await j.locator('#dock [data-action=camera]').click();
await p.waitForFunction(()=>[...document.querySelectorAll('video.live-feed')].some(v=>!v.hidden&&v.videoWidth>0),{},{timeout:20000});
await j.locator('#dock [data-action=microphone]').click();await p.waitForFunction(()=>[...document.querySelectorAll('audio')].some(a=>a.srcObject?.getAudioTracks().some(t=>t.readyState==='live')),{},{timeout:20000});
await j.locator('#dock [data-action=camera]').click();
await p.waitForFunction(()=>[...document.querySelectorAll('.live-feed')].every(v=>v.hidden),{},{timeout:15000});
for(const f of ['male-idle','male-speaking','female-idle','female-speaking']){
 const ok=await p.evaluate(async url=>{const v=document.createElement('video');v.muted=true;v.src=url;await v.play();v.pause();return v.videoWidth>0;},base+'media/council-clips/'+f+'.mp4');if(!ok)throw Error(f);}
console.log('4 clips decoded, WebRTC video and microphone tracks received; AI clips played in the questions view.');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
