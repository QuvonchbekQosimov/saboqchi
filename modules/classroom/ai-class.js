window.classAI=(()=>{
  const el=id=>document.getElementById(id);
  const names={malika:'Malika',nodira:'Nodira',sherbek:'Sherbek',aziz:'Aziz'};
  const states={
    ready:'Mikrofon yoki yozma savol orqali murojaat qiling.',connecting:'AI sinfga ulanmoqda…',
    transcribing:'Ovoz matnga o‘tkazilmoqda…',thinking:'Talaba javob tayyorlamoqda…',waiting:'Javob kutilmoqda…',
    config:'AI ulanishi uchun serverdagi Gemini sozlamasini tekshiring.',
    failed:'Ovozli ulanishda xato. Yana ayting yoki matn yozing.',
    'transcription-limited':'Ovozni matnga aylantirish vaqtincha cheklangan. Savolni yozishingiz mumkin.',
    'voice-limited':'Gemini ovozi vaqtincha cheklangan. Talabaning matnli javobi tayyorlanmoqda.',
    'text-limited':'Matnli xizmat ham vaqtincha cheklangan. Doska va dars davom etadi.',
    'local-limit':'Yuborilgan so‘rovlar ko‘paydi. Biroz kutib qayta yuboring.',
    'turn-too-soon':'Xabarlar tez yuborildi. Biroz kutib, savolni qayta yuboring.',
    'turn-expired':'Savol navbatda uzoq qoldi. Talabaga qayta murojaat qiling.',
    empty:'Javob kelmadi. Savolni qayta ayting yoki yozing.',
    'not-heard':'Gap aniq eshitilmadi. Yana ayting yoki savolni yozing.',
    'floor-busy':'Haqiqiy talaba gapiryapti. AI talaba kutyapti.',
    'text-fallback':'Ovoz uzildi. Talabaning matnli javobi tayyorlanmoqda…',
    'queue-full':'Ovoz navbati to‘ldi. Keyingi gapdan oldin biroz kuting.',
    'voice-interrupted':'Talabaning javobi uzildi. Davom ettirish uchun unga murojaat qiling.',
  };
  let room,key,host,socket,retry,attempt=0,ended=false,takeover=false,microphone,source,capture,captureEpoch=0;
  let context,worklet,playAt=0,audioId,blocked=[],state;
  const outputs=new Set(),delivery=new Map(),quota=new Map();
  let quotaClock,typedSubmission;
  const aiForm=el('ai-form'),aiInput=el('ai-input'),sendText=aiForm.querySelector('[type=submit]');
  function finishSubmission(accepted=false){
    if(accepted && aiInput.value===typedSubmission?.text)aiInput.value='';
    if(typedSubmission)clearTimeout(typedSubmission.timer);
    typedSubmission=null;sendText.disabled=false;
  }
  const quotaLabels={'transcription-limited':'Mikrofon uchun','voice-limited':'AI ovozi uchun','text-limited':'AI javobi uchun','local-limit':'Yangi so‘rov uchun'};
  function paintQuota(){
    const now=Date.now();
    for(const [key,until] of quota)if(until<=now)quota.delete(key);
    const banner=el('ai-quota');
    banner.hidden=!quota.size;
    banner.textContent=[...quota].map(([key,until])=>{
      const seconds=Math.ceil((until-now)/1000);
      const wait=seconds<60?seconds+' son.':Math.floor(seconds/60)+' daq. '+seconds%60+' son.';
      return quotaLabels[key]+' qayta urinishgacha '+wait;
    }).join(' · ');
    if(!quota.size){
      clearInterval(quotaClock);quotaClock=undefined;
      if(quotaLabels[state]){state='ready';status(microphone?'Mikrofon tinglayapti.':states.ready);}
    }
  }
  function applyQuota(packet){
    if(!quotaLabels[packet.state] || !Number.isFinite(packet.retryAt))return;
    quota.set(packet.state,packet.retryAt);
    if(host)el('ai-panel').open=true;
    paintQuota();
    quotaClock ||= setInterval(paintQuota,1000);
  }
  function acknowledge(id){
    const turn=delivery.get(id);
    if(!turn?.complete || turn.count>0 || blocked.some(packet=>packet.id===id))return;
    if(host && !turn.dropped && turn.played)send({kind:'played',id});
    delivery.delete(id);
  }
  let activeSpeaker,tailTimer;
  function indicator(){
    const compact={
      offline:'Aloqa uzildi',config:'Sozlama kerak',failed:'Ovoz uzildi',
      'transcription-limited':'Matn yozish mumkin','voice-limited':'Ovoz cheklangan','text-limited':'AI cheklangan','local-limit':'Kutish',
      'voice-interrupted':'Javob uzildi','not-heard':'Qayta ayting',empty:'Qayta ayting',
      'floor-busy':'Talaba gapiryapti',thinking:'Javob kutilmoqda',waiting:'Javob kutilmoqda',
      transcribing:'Tinglanyapti','text-fallback':'Matn tayyorlanmoqda',
    };
    const text=activeSpeaker ? names[activeSpeaker]+' gapiryapti' : state==='offline' ? compact.offline :
      socket?.readyState!==WebSocket.OPEN ? 'Ulanish' : compact[state] || (host && !microphone?'Mikrofon o‘chiq':'Tinglayapti');
    el('ai-indicator').textContent=text;
  }
  const status=text=>{el('ai-status').textContent=text;indicator();};
  const send=packet=>{
    if(socket?.readyState!==WebSocket.OPEN || socket.bufferedAmount>520000)return false;
    socket.send(packet instanceof ArrayBuffer ? packet : JSON.stringify(packet));return true;
  };
  function highlight(speaker){
    activeSpeaker=speaker;
    window.classStudentVideo?.speak(speaker||null);
    capture?.port.postMessage({kind:'playback',active:Boolean(speaker)});
    indicator();
  }
  function stopAudio(){
    clearTimeout(tailTimer);
    for(const node of outputs){node.onended=null;try{node.stop();}catch{}node.disconnect();}
    outputs.clear();blocked=[];delivery.clear();audioId=undefined;playAt=0;highlight();el('ai-unlock').hidden=true;
  }
  function getContext(){
    if(!context)context=new AudioContext();
    return context;
  }
  async function unlock(){
    try{
      await getContext().resume();
      if(context.state!=='running')return;
      el('ai-unlock').hidden=true;
      const waiting=blocked;blocked=[];
      for(const packet of waiting)play(packet,true);
    }catch{el('ai-unlock').hidden=false;}
  }
  function play(packet,alreadyTracked=false){
    if(!names[packet.speaker] || packet.rate<8000 || packet.rate>48000)return;
    let turn=delivery.get(packet.id);
    if(!alreadyTracked){
      if(packet.sequence===0){turn={next:0,count:0};delivery.set(packet.id,turn);}
      if(!turn || packet.sequence!==turn.next){if(turn)turn.dropped=true;return;}
      turn.next++;
    }
    if(!turn || turn.dropped)return;
    const audio=getContext();
    if(audio.state!=='running'){
      if(blocked.length<120)blocked.push(packet);
      else {
        turn.dropped=true;blocked=blocked.filter(data=>data.id!==packet.id);
        status('Audio navbati to‘ldi. Javob matnda ko‘rsatiladi.');
      }
      el('ai-unlock').hidden=false;
      return;
    }
    if(playAt-audio.currentTime>12){
      turn.dropped=true;status('Ovozning qolgan qismi matnda ko‘rsatiladi.');return;
    }
    const data=atob(packet.data);
    const length=Math.floor(data.length/2);
    if(!length)return;
    const buffer=audio.createBuffer(1,length,packet.rate);
    const floats=buffer.getChannelData(0);
    for(let i=0;i<length;i++){
      const sample=data.charCodeAt(i*2)|(data.charCodeAt(i*2+1)<<8);
      floats[i]=(sample>=32768?sample-65536:sample)/32768;
    }
    audioId=packet.id;
    const node=audio.createBufferSource();
    node.buffer=buffer;node.connect(audio.destination);
    clearTimeout(tailTimer);
    const startAt=playAt>audio.currentTime ? playAt : audio.currentTime+0.08;
    playAt=startAt+buffer.duration;
    outputs.add(node);turn.count++;
    const startMarker=setTimeout(()=>{if(outputs.has(node)){
      highlight(packet.speaker);
      if(packet.sequence===0)performance.mark('class-ai-audio-start');
    }},Math.max(0,(startAt-audio.currentTime)*1000));
    node.onended=()=>{
      clearTimeout(startMarker);outputs.delete(node);node.disconnect();
      turn.count--;turn.played=true;acknowledge(packet.id);
      if(!outputs.size)tailTimer=setTimeout(()=>{
        if(!outputs.size){highlight();if(host)el('ai-stop').hidden=true;}
      },120);
    };
    node.start(startAt);
  }
  function showHands(ids){
    document.querySelectorAll('[data-ai-hand]').forEach(card=>card.removeAttribute('data-ai-hand'));
    for(const id of ids)if(names[id])document.querySelector('[data-student-id="'+id+'"]')?.setAttribute('data-ai-hand','');
  }
  function connect(){
    if(!room || ended || !navigator.onLine || socket)return;
    const url=new URL('api/ai-live',location.href);
    url.protocol=location.protocol==='https:'?'wss:':'ws:';
    url.searchParams.set('room',room);
    state='connecting';status(states.connecting);
    const current=new WebSocket(url);
    socket=current;
    current.onopen=()=>{send({key,takeover});takeover=false;};
    current.onmessage=event=>{
      const packet=JSON.parse(event.data);
      if(current!==socket)return;
      if(packet.kind==='status'){
        state=packet.state;
        if(state==='ready'){attempt=0;capture?.port.postMessage({kind:'reset'});if(host && microphone)send({kind:'warm'});}
        status(states[state] || states.failed);
        applyQuota(packet);
      }else if(packet.kind==='text-submitted'){
        if(typedSubmission?.id===packet.id)finishSubmission(packet.accepted);
      }else if(packet.kind==='idle'){
        el('ai-stop').hidden=outputs.size===0 && blocked.length===0;
        if(['transcribing','thinking','waiting','floor-busy'].includes(state)){state='ready';status(microphone?'Mikrofon tinglayapti.':states.ready);}
      }else if(packet.kind==='prepare')window.classStudentVideo?.prepare(packet.speaker);
      else if(packet.kind==='audio'){
        if(host)el('ai-stop').hidden=false;
        play(packet);
      }else if(packet.kind==='cancel'){
        if(audioId===packet.id || blocked.some(p=>p.id===packet.id))stopAudio();
      }else if(packet.kind==='interrupt')stopAudio();
      else if(packet.kind==='hands')showHands(packet.ids);
      else if(packet.kind==='transcript' && host)el('ai-transcript').textContent='Siz: '+packet.text;
      else if(packet.kind==='reply'){
        const turn=delivery.get(packet.id);
        if(turn){turn.complete=true;turn.dropped ||= Boolean(packet.interrupted);acknowledge(packet.id);}
        el('ai-reply').textContent=names[packet.speaker]+(packet.text?' · '+packet.text:' javob berdi.');
        if(!packet.audio && packet.text)el('ai-panel').open=true;
        if(host && !packet.audio){state='ready';status('Javob matnda tayyor.');}
      }
    };
    current.onerror=()=>current.close();
    current.onclose=event=>{
      if(current!==socket)return;
      socket=null;finishSubmission();stopAudio();capture?.port.postMessage({kind:'reset'});
      if(ended)return;
      if(event.code===4401){window.classroomLogin?.();return;}
      if(event.code===4009){status('AI mikrofoni boshqa oynada faol.');el('ai-takeover').hidden=false;return;}
      if(event.code===1008){status('Bu sinf uchun AI seansi yopildi.');return;}
      status(navigator.onLine?states.connecting:'Internet uzildi. Doskada darsni davom ettiring.');
      retry=setTimeout(connect,Math.min(8000,500*2**Math.min(attempt++,4))+Math.random()*220);
    };
  }
  async function setMicrophone(stream){
    const epoch=++captureEpoch;
    source?.disconnect();capture?.disconnect();capture=null;source=null;microphone=stream;
    if(!stream){if(host){stopAudio();send({kind:'cancel'});if(!ended && state==='ready')status(states.ready);}return;}
    try{
      const audio=getContext();
      await unlock();
      worklet ||= audio.audioWorklet.addModule(new URL('ai-capture.js',location.href)).catch(error=>{worklet=null;throw error;});
      await worklet;
      if(epoch!==captureEpoch || ended)return;
      source=audio.createMediaStreamSource(stream);
      capture=new AudioWorkletNode(audio,'classroom-capture',{numberOfOutputs:0,processorOptions:{monitor:!host}});
      source.connect(capture);
      capture.port.onmessage=({data})=>{
        if(epoch!==captureEpoch || ended)return;
        if(!host){if(data.kind==='speaking')send({kind:'speaking'});return;}
        if(state==='config')return;
        if(data.kind==='start'){if(outputs.size || blocked.length)stopAudio();send({kind:'start'});}
        else if(data.kind==='discard')send({kind:'end'});
        else if(data.kind==='utterance'){
          if((quota.get('transcription-limited')||0)>Date.now() || (quota.get('local-limit')||0)>Date.now()){
            if(!data.continued)send({kind:'end'});
            return;
          }
          if(data.continued)send({kind:'capture-part'});
          if(send(data.data)){
            performance.mark('class-ai-input-sent',{detail:{silenceMs:data.silenceMs}});
            state='transcribing';status(states.transcribing);el('ai-stop').hidden=false;
          }
          else {send({kind:'end'});status('Audio jo‘natilmadi. Qayta ayting yoki matn yozing.');}
        }
      };
      if(host && state==='ready'){send({kind:'warm'});status('Mikrofon tinglayapti.');}
    }catch{if(host)status('AI mikrofonini ulab bo‘lmadi. Matn yozishingiz mumkin.');}
  }
  el('ai-unlock').onclick=()=>void unlock();
  el('ai-takeover').onclick=()=>{
    takeover=true;el('ai-takeover').hidden=true;void unlock();connect();
  };
  el('ai-stop').onclick=()=>{stopAudio();send({kind:'cancel'});el('ai-stop').hidden=true;};
  aiForm.onsubmit=event=>{
    event.preventDefault();
    const text=aiInput.value;
    if(!text.trim() || typedSubmission)return;
    if(state==='config'){status(states.config);return;}
    void unlock();
    const id=crypto.randomUUID();
    if(!send({kind:'text',id,text,preferred:el('ai-person').value})){
      status('AI hali ulanmagan.');return;
    }
    const timer=setTimeout(()=>{
      finishSubmission();status('Savol qabul qilingani tasdiqlanmadi.');
    },5000);
    typedSubmission={id,text,timer};sendText.disabled=true;
    performance.mark('class-ai-input-sent');
    stopAudio();el('ai-stop').hidden=false;
  };
  addEventListener('offline',()=>{
    clearTimeout(retry);
    const previous=socket;socket=null;previous?.close();finishSubmission();
    stopAudio();capture?.port.postMessage({kind:'reset'});state='offline';
    if(room && !ended)status('Internet uzildi. Doskada darsni davom ettiring.');
  });
  addEventListener('online',()=>{clearTimeout(retry);connect();});
  addEventListener('pointerdown',()=>{if(room && !ended && context?.state!=='running')void unlock();},{passive:true});
  function close(){
    ended=true;clearTimeout(retry);clearInterval(quotaClock);finishSubmission();setMicrophone(null);stopAudio();
    socket?.close();socket=null;void context?.close().catch(()=>{});context=null;worklet=null;
  }
  addEventListener('pagehide',close);
  return {
    start(id,credential,teacher){
      room=id;key=credential;host=teacher;el('ai-panel').hidden=false;el('ai-form').hidden=!host;
      if(host){
        const mic=el('mic-toggle-btn');
        mic.title='Mikrofonni yoqish yoki o‘chirish. Ustoz ovozi AI suhbat uchun Gemini orqali qayta ishlanadi.';
        mic.setAttribute('aria-describedby','ai-disclosure');
      }
      connect();
    },
    setMicrophone,unlock,close,
  };
})();
