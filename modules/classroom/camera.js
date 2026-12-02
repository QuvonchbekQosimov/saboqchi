window.classCamera = (() => {
  let iceConfig=[],iceUntil=0;
  const removedStudents=new Set();
  const streams = new Map(), outgoing = new Map(), incoming = new Map();
  const toggle = document.getElementById('camera-toggle'), note = document.getElementById('camera-note');
  function mediaMessage(error,device){
    if(!navigator.mediaDevices?.getUserMedia)return device+' uchun localhost yoki HTTPS manzilidan foydalaning.';
    return ({NotAllowedError:device+' uchun brauzer ruxsatini bering.',
      NotFoundError:device+' qurilmasi topilmadi.',NotReadableError:device+' boshqa dasturda band.',
      OverconstrainedError:device+' tanlangan sozlamani qo‘llamaydi.'})[error?.name] || device+'ni yoqib bo‘lmadi.';
  }
  let teacherCredential, credentials, endpoint, identity, studentId, local, mic, timer, active=false, signalingPaused=false, lifecycle=new AbortController();
  let cameraRetry, cameraRetried=false;

  function fitVideo(video) {
    if (video instanceof HTMLVideoElement && video.videoHeight) {
      video.toggleAttribute('data-wide',video.videoWidth > video.videoHeight);
    }
  }
  for (const event of ['loadedmetadata','resize']) {
    document.addEventListener(event,e=>fitVideo(e.target),true);
  }
  document.querySelectorAll('.camera-feed video').forEach(fitVideo);

  function paint() {
    for (const card of document.querySelectorAll('[data-guest],#teacher-feed,#student-dialog[open]')) {
      const id=card.dataset.studentId;
      if (!id) continue;
      const target=card.matches('dialog') ? document.getElementById('focus-media') : card;
      let layer=target.querySelector('.camera-feed.live');
      const stream=streams.get(id);
      const avatar=card.querySelector('.avatar-glass-circle');
      if (!stream) {
        if (avatar) avatar.hidden=false;
        if (layer && card.matches('dialog')) {
          const initial=document.createElement('span');
          initial.className='focus-initial';
          initial.textContent=document.getElementById('focus-name').textContent[0];
          target.replaceChildren(initial);
        } else layer?.remove();
        continue;
      }
      if (!layer) {
        layer=document.createElement('div');
        layer.className='camera-feed live';
        const video=document.createElement('video');
        video.autoplay=true; video.muted=true; video.playsInline=true;
        video.addEventListener('loadeddata',paint);
        layer.append(video);
        if (card.matches('dialog')) target.replaceChildren(layer); else target.prepend(layer);
      }
      const video=layer.querySelector('video');
      if (video.srcObject!==stream) {video.srcObject=stream;video.play().catch(()=>{});}
      if (avatar) avatar.hidden=Boolean(video.videoWidth);
    }
  }

  async function signal(action, data={}) {
    if(!active || signalingPaused)throw Error('Kamera aloqasi to‘xtatilgan.');
    const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({...credentials,action,...data}),cache:'no-store',signal:AbortSignal.any([lifecycle.signal,AbortSignal.timeout(8500)])});
    if (!res.ok) {
      if(res.status===401) credentials=null;
      if(res.status===403 || res.status===410)window.checkClassroomAccess?.();
      throw new Error('Kamera ulanishi uzildi.');
    }
    const result=await res.json();
    if(result.closed){
      stop({notify:false});
      window.checkClassroomAccess?.();
      throw Error('Dars yakunlangan.');
    }
    return result;
  }
  function drop(map,id) {
    const item=map.get(id);
    if (!item) return;
    map.delete(id);
    if (item.student && streams.get(item.student)===item.stream) {streams.delete(item.student);paint();}
    clearTimeout(item.watchdog);item.audio?.remove();
    item.pc.close();
  }
  function connection(map,id,student) {
    drop(map,id);
    const pc=new RTCPeerConnection({iceServers:iceConfig,bundlePolicy:'max-bundle'});
    const item={pc,student};
    map.set(id,item);
    pc.onconnectionstatechange=()=>{
      if(map.get(id)!==item)return;
      if(pc.connectionState==='connected')clearTimeout(item.watchdog);
      if(pc.connectionState==='failed')drop(map,id);
      if(pc.connectionState==='disconnected'){
        clearTimeout(item.watchdog);
        item.watchdog=setTimeout(()=>{if(map.get(id)===item && pc.connectionState!=='connected')drop(map,id)},6500);
      }
    };
    item.watchdog=setTimeout(()=>{if(map.get(id)===item && pc.connectionState!=='connected')drop(map,id)},16000);
    return item;
  }
  async function describe(pc,description) {
    await pc.setLocalDescription(description);
    if (pc.iceGatheringState!=='complete') await new Promise(resolve=>{
      const done=()=>{clearTimeout(timeout);pc.removeEventListener('icegatheringstatechange',change);resolve();};
      const change=()=>{if(pc.iceGatheringState==='complete')done();};
      const timeout=setTimeout(done,3500);
      pc.addEventListener('icegatheringstatechange',change);change();
    });
    return pc.localDescription.sdp;
  }
  async function offer(id) {
    const item=connection(outgoing,id),pc=item.pc;
    try {
      item.senders={};
      for(const kind of ['audio','video']){
        const capture=kind==='audio'?mic:local;
        const track=capture?.getTracks()[0];
        const transceiver=pc.addTransceiver(track||kind,{direction:'sendonly',streams:capture?[capture]:[]});
        item.senders[kind]=transceiver.sender;
      }
      item.channel=pc.createDataChannel('media-state');
      item.channel.onopen=()=>updateTracks(id,item);
      const sdp=await describe(pc,await pc.createOffer());
      if(outgoing.get(id)?.pc===pc) await signal('send',{to:id,type:'offer',sdp});
    } catch {if(outgoing.get(id)?.pc===pc)drop(outgoing,id);}
  }
  async function handle(msg) {
    if(msg.type==='off') {drop(incoming,msg.from);return;}
    if(msg.type==='answer') {
      const pc=outgoing.get(msg.from)?.pc;
      if(pc?.signalingState==='have-local-offer') await pc.setRemoteDescription({type:'answer',sdp:msg.sdp});
      return;
    }
    if(!active || msg.type!=='offer' || msg.student===studentId || removedStudents.has(msg.student)) return;
    const item=connection(incoming,msg.from,msg.student);
    const modern=msg.sdp.includes('m=application');
    item.tracks={};item.enabled={video:!modern,audio:!modern};
    function render(){
      if(incoming.get(msg.from)!==item)return;
      const {video,audio}=item.tracks;
      if(video && item.enabled.video){
        if(!item.stream)item.stream=new MediaStream([video]);
        streams.set(msg.student,item.stream);
      }else if(item.stream && streams.get(msg.student)===item.stream)streams.delete(msg.student);
      paint();
      if(!audio || !item.enabled.audio){item.audio?.remove();item.audio=null;return;}
      if(item.audio)return;
      const player=document.createElement('audio');
      player.dataset.speaker=msg.student;player.autoplay=true;player.srcObject=new MediaStream([audio]);
      document.body.append(player);item.audio=player;
      player.play().catch(()=>{
        const resume=document.getElementById('resume-sound');resume.hidden=false;
        resume.onclick=async()=>{const results=await Promise.allSettled([...document.querySelectorAll('audio')].map(a=>a.play()));resume.hidden=results.every(r=>r.status==='fulfilled');};
      });
    }
    item.pc.ondatachannel=e=>{item.channel=e.channel;e.channel.onmessage=event=>{
      try{item.enabled=JSON.parse(event.data);render();}catch{}
    };};
    item.pc.ontrack=e=>{item.tracks[e.track.kind]=e.track;render();};
    await item.pc.setRemoteDescription({type:'offer',sdp:msg.sdp});
    const sdp=await describe(item.pc,await item.pc.createAnswer());
    await signal('send',{to:msg.from,type:'answer',sdp});
  }
  async function poll() {
    try {
      if(Date.now()>iceUntil){
        const cfg=await fetch(endpoint.replace('/camera?','/ice?'),{cache:'no-store',signal:AbortSignal.any([lifecycle.signal,AbortSignal.timeout(5000)])});
        if(cfg.ok)iceConfig=(await cfg.json()).iceServers;
        iceUntil=Date.now()+1800000;
      }
      if(!credentials) {
        for(const map of [incoming,outgoing]) for(const id of map.keys())drop(map,id);
        credentials=await signal('register',{key:identity,teacher:teacherCredential});
      }
      const {others,messages}=await signal('poll');
      for(const map of [incoming,outgoing]) for(const id of map.keys()) if(!others.includes(id))drop(map,id);
      if(!active)return;
      for(const msg of messages) if(others.includes(msg.from)) await handle(msg).catch(()=>{});
      if(active && (local || mic)) for(const id of others) if(!outgoing.has(id)) void offer(id);
    } catch { /* The next poll reconnects after a temporary network interruption. */ }
    if(active && !signalingPaused) timer=setTimeout(poll,local || mic || incoming.size || outgoing.size ? 650 : 1500);
  }

  async function updateTracks(id,item){
    if(!item.senders || item.channel?.readyState!=='open')return;
    try{
      const tracks={audio:mic?.getAudioTracks()[0]||null,video:local?.getVideoTracks()[0]||null};
      await Promise.all(Object.entries(tracks).map(([kind,track])=>{
        const sender=item.senders[kind];
        return sender.track===track?undefined:sender.replaceTrack(track);
      }));
      if(item.channel.readyState==='open')item.channel.send(JSON.stringify({video:!!local,audio:!!mic}));
    }catch{if(outgoing.get(id)===item)drop(outgoing,id);}
  }
  function refreshOutgoing(){
    for(const [id,item] of outgoing)void updateTracks(id,item);
  }
  function off() {
    clearTimeout(cameraRetry);
    local?.getTracks().forEach(t=>t.stop());
    local=null;streams.delete(studentId);paint();
    refreshOutgoing();
    toggle.textContent='Kamerani yoqish';toggle.setAttribute('aria-pressed','false');
  }
  async function on() {
    if(!active || local || toggle.disabled)return;
    toggle.disabled=true;
    note.textContent='Kamera ruxsati kutilmoqda…';
    try {
      if(!navigator.mediaDevices?.getUserMedia)throw new Error('Kamerani ishlatish uchun sinfning HTTPS havolasini oching.');
      const capture=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',frameRate:{ideal:30,max:30},width:{ideal:960},height:{ideal:720}}});
      if(!active){capture.getTracks().forEach(t=>t.stop());return;}
      local=capture;
      capture.getVideoTracks()[0].onended=()=>{
        if(!active || local!==capture)return;
        off();
        note.textContent='Kamera aloqasi uzildi.';
        if(!cameraRetried){
          cameraRetried=true;
          note.textContent='Kamera qayta ulanmoqda…';
          cameraRetry=setTimeout(()=>void on(),600);
        }
      };
      streams.set(studentId,local);paint();refreshOutgoing();
      toggle.textContent='Kamerani o‘chirish';toggle.setAttribute('aria-pressed','true');
      note.textContent='';
    } catch(e) {
      note.textContent=mediaMessage(e,'Kamera');
      showToast(note.textContent);
    } finally {toggle.disabled=false;}
  }
  const micButton=document.getElementById('mic-toggle-btn');
  micButton.onclick=async()=>{
    if(!active)return;
    micButton.disabled=true;
    try{
      note.textContent='';
      if(mic){mic.getTracks().forEach(t=>t.stop());mic=null;}
      else {
        const capture=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});
        if(!active){capture.getTracks().forEach(t=>t.stop());return;}
        mic=capture;
      }
      refreshOutgoing();
      document.getElementById('mic-icon-muted').classList.toggle('hidden',!!mic);
      document.getElementById('mic-icon-active').classList.toggle('hidden',!mic);
      micButton.setAttribute('aria-pressed',String(!!mic));
    }catch(error){note.textContent=mediaMessage(error,'Mikrofon');showToast(note.textContent);}
    finally{micButton.disabled=false;}
  };
  toggle.onclick=()=>{
    clearTimeout(cameraRetry);
    cameraRetried=false;
    return local?off():on();
  };
  addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
  function stop({notify=true}={}){
    if(!active)return;
    active=false;
    lifecycle.abort();clearTimeout(timer);clearTimeout(cameraRetry);
    for(const capture of [local,mic])capture?.getTracks().forEach(track=>track.stop());
    local=null;mic=null;
    for(const map of [incoming,outgoing])for(const id of map.keys())drop(map,id);
    streams.clear();
    if(credentials && notify)navigator.sendBeacon(endpoint,new Blob([JSON.stringify({...credentials,action:'leave'})],{type:'application/json'}));
    credentials=null;
  }
  function dropStudent(student){
    removedStudents.add(student);
    for(const [id,connection] of incoming)if(connection.student===student)drop(incoming,id);
  }
  addEventListener('pagehide',stop);
  function pauseSignaling(){
    if(!active || signalingPaused)return;
    signalingPaused=true;lifecycle.abort();clearTimeout(timer);
  }
  function resumeSignaling(){
    if(!active || !signalingPaused)return;
    signalingPaused=false;lifecycle=new AbortController();void poll();
  }
  return {paint,stop,pauseSignaling,resumeSignaling,dropStudent,restoreStudent:id=>removedStudents.delete(id),start(room,key,id,wantsCamera,teacher) {
    if(active)return;
    endpoint='/laboratoriyalar/sinf/api/camera?room='+encodeURIComponent(room);
    lifecycle=new AbortController();signalingPaused=false;teacherCredential=teacher;identity=key;studentId=id||'teacher';active=true;
    document.getElementById('camera-tools').hidden=false;if(wantsCamera)void on();
    void poll();
  }};
})();
