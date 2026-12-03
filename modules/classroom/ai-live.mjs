import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { WebSocketServer, WebSocket } from 'ws';
import { geminiClassroom } from './ai-provider.mjs';
import { normalize, personas, routeTeacherTurn } from './ai-students.mjs';

const maxAudio = 576000;
const maxBuffer = 384000;

function message(socket,value) {
  if(socket.readyState!==WebSocket.OPEN)return;
  if(socket.bufferedAmount>maxBuffer){socket.close(1013);return;}
  socket.send(JSON.stringify(value));
}

export function attachClassAI(server, lookup, origin, provider=geminiClassroom, account) {
  const ws = new WebSocketServer({noServer:true,maxPayload:maxAudio});
  const stale=new WeakSet();
  const requests=new WeakMap();
  const heartbeat=setInterval(()=>{
    for(const client of ws.clients){
      if(stale.has(client)){client.terminate();continue;}
      if(client.readyState===WebSocket.OPEN){
        stale.add(client);client.ping();
        const req=requests.get(client);
        if(req)void account(req).then(owner=>{if(!owner)client.close(4401);}).catch(()=>client.close(1011));
      }
    }
  },15000);
  heartbeat.unref();
  ws.once('close',()=>clearInterval(heartbeat));
  server.on('upgrade',async(req,socket,head)=>{
    socket.on('error',()=>socket.destroy());
    let url;
    try {url=new URL(req.url,origin(req));} catch {socket.destroy();return;}
    const entry=lookup(url.searchParams.get('room'));
    if(url.pathname!=='/api/ai-live' || !entry || !req.headers.origin || req.headers.origin!==url.origin){
      socket.destroy();return;
    }
    if(account){
      try{
        if(!await account(req))return socket.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
      }catch{return socket.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');}
    }
    if(socket.destroyed)return;
    ws.handleUpgrade(req,socket,head,client=>{
      if(account)requests.set(client,req);
      client.on('pong',()=>stale.delete(client));entry.ai.add(client);
    });
  });
  return ()=>ws.close();
}

export function createClassAI(entry, provider=geminiClassroom) {
  const listeners=new Map();
  const handles=new Map();
  const hands=new Map();
  const raisedAt=new Map();
  const queue=[];
  const deliveries=new Map();
  const personalHistory=new Map();
  let decoding=Promise.resolve(),draining=false,continuation='',chunkFollows=false,lastVolunteer=0,suppressedThrough=0,ordinal=0;
  const history=entry.lesson.aiContext().events.filter(item=>['teacher','ai'].includes(item.source));
  for(const event of history)if(event.source==='ai' && event.text)rememberStudent(event);
  let teacher,voice,voiceId,run,analysis,lastAnalysis=0,closed=false,deferred=false,round=0,guestSpeakingUntil=0;
  let audibleUntil=0,teacherSpeakingUntil=0;
  let transcriptionUntil=0,lastSpeaker=history.findLast(event=>event.source==='ai')?.student;
  const recentTurns=[];
  const loggedQuota=new Map();
  const broadcast=value=>{for(const client of listeners.keys())message(client,value);};
  const status=(client,state,retryAt)=>message(client,{kind:'status',state,...(retryAt?{retryAt}:{})});
  function noticeQuota(client,scope,retryAt){
    const now=Date.now();
    const until=Number.isFinite(retryAt)&&retryAt>now?retryAt:now+60000;
    if(scope==='transcription')transcriptionUntil=Math.max(transcriptionUntil,until);
    if((loggedQuota.get(scope)||0)<=now){
      loggedQuota.set(scope,until);
      entry.lesson.recordAI({id:randomUUID(),source:'ai-service',issue:scope,at:now,retryAt:until});
    }
    status(client,scope==='transcription'?'transcription-limited':scope==='voice'?'voice-limited':'text-limited',until);
  }
  function interruptPlayback(){
    audibleUntil=0;
    for(const [id,delivery] of deliveries){
      if(delivery.expires<Date.now())deliveries.delete(id);
      else delivery.interrupted=true;
    }
    broadcast({kind:'interrupt'});
  }
  const available=()=>Object.keys(personas).filter(id=>entry.lesson.aiContext().students.includes(id));
  const sayHands=()=>broadcast({kind:'hands',ids:[...hands.keys()]});
  function stopVoice(saveHandle=true){
    if(!saveHandle)handles.delete(voiceId);
    if(saveHandle && voice?.handle)handles.set(voiceId,voice.handle);
    voice?.close();voice=null;
  }
  function cancel() {
    if(!run)return;
    const active=run;
    run=null;
    active.controller.abort();
    if(active.audio){
      const delivery=deliveries.get(active.id);
      if(delivery)delivery.interrupted=true;
      broadcast({kind:'cancel',id:active.id});
    }
    if(active.inVoice)stopVoice(false);
    if(teacher)message(teacher,{kind:'idle'});
  }
  function ensureVoice(id){
    if(voiceId!==id || voice?.retired)stopVoice();
    if(!voice){voice=provider.openVoice(personas[id],handles.get(id));voiceId=id;}
    return voice;
  }
  function rememberStudent(event){
    const recent=personalHistory.get(event.student) || [];
    recent.push(event);
    personalHistory.set(event.student,recent.slice(-3));
  }
  function review(event){
    if(analysis || Date.now()-lastAnalysis<50000 || event.text.length<65 || !provider.analyze || provider.remaining?.('text'))return;
    lastAnalysis=Date.now();
    const controller=new AbortController();
    analysis=controller;
    const revision=entry.lesson.aiContext().topicVersion;
    const evidence=history.filter(item=>item.source==='teacher' && item.topic===event.topic).slice(-8);
    void provider.analyze(evidence,controller.signal).then(result=>{
      const source=evidence.find(item=>item.id===result?.evidenceId);
      if(closed || !source)return;
      const question=String(result.question || '').trim().slice(0,300);
      const advice=String(result.advice || '').trim().slice(0,360);
      entry.lesson.recordAI({id:randomUUID(),source:'analysis',evidenceId:source.id,topic:source.topic,question,advice});
      if(entry.lesson.aiContext().topicVersion!==revision)return;
      const id=available().filter(id=>!hands.has(id)).sort((a,b)=>(raisedAt.get(a)||0)-(raisedAt.get(b)||0))[0];
      if(id && question && ![...hands.values()].some(text=>normalize(text)===normalize(question))){
        hands.set(id,question);raisedAt.set(id,Date.now());
        if(!deferred)sayHands();
      }
    }).catch(()=>{}).finally(()=>{if(analysis===controller)analysis=null;});
  }
  function record(source,text,extra={}) {
    const event={id:randomUUID(),source,text:text.slice(0,1200),at:Date.now(),topic:entry.lesson.aiContext().topic,...extra};
    history.push(event);
    if(history.length>24)history.shift();
    if(source==='ai' && event.text)rememberStudent(event);
    entry.lesson.recordAI(event);
    return event;
  }
  function acceptDelivery(id, client){
    const delivery=deliveries.get(id);
    if(!delivery || delivery.client!==client || delivery.interrupted || Date.now()>delivery.expires)return;
    delivery.heard=true;
    if(!delivery.event || delivery.confirmed)return;
    delivery.confirmed=true;
    entry.lesson.recordAI({id:randomUUID(),source:'ai-delivered',replyTo:delivery.event.id,
      topic:delivery.event.topic,student:delivery.event.student});
  }
  function applyControl(route){
    if(route.kind==='defer'){deferred=true;broadcast({kind:'hands',ids:[]});}
    if(route.kind==='clear-hand'){
      for(const id of route.ids.length?route.ids:hands.keys())hands.delete(id);
      if(!deferred)sayHands();
    }
  }
  function enqueue(client,input,isAudio,preferred,continued){
    if(queue.length>=8){status(client,'queue-full');return;}
    const started=Date.now();
    const transWait=provider.remaining ? provider.remaining('transcription') : Math.max(0,transcriptionUntil-started);
    if(isAudio && transWait){noticeQuota(client,'transcription',started+transWait);return;}
    while(recentTurns.length && started-recentTurns[0]>=60000)recentTurns.shift();
    if(recentTurns.length>=45){status(client,'local-limit',recentTurns[0]+60000);return;}
    recentTurns.push(started);
    const controller=new AbortController();
    const captured=entry.lesson.aiContext();
    const item={client,preferred,continued,started,captured,controller,ordinal:++ordinal};
    item.transcript=isAudio?decoding.then(async()=>{
      if(controller.signal.aborted)return {};
      status(client,'transcribing');
      try{
        return {text:await provider.transcribe(input,controller.signal),transcriptionMs:Date.now()-started};
      }catch(error){return {error};}
    }):Promise.resolve({text:input,transcriptionMs:0});
    if(isAudio)decoding=item.transcript.then(()=>{});
    queue.push(item);
    void drain();
    return true;
  }
  async function drain(){
    if(draining)return;
    draining=true;
    try{
      while(queue.length && !closed){
        const item=queue[0];
        const result=await item.transcript;
        if(!item.controller.signal.aborted && !closed){
          if(result.error){
            continuation='';
            if(result.error.code===429)noticeQuota(item.client,'transcription',result.error.retryAt);
            else status(item.client,result.error.code===401||result.error.code===403?'config':'failed');
          }else await respond(item,result);
        }
        if(queue[0]===item)queue.shift();
      }
    }finally{draining=false;}
  }
  async function respond(item,{text:transcript,transcriptionMs=0}) {
    const {client,preferred,started,captured,continued}=item;
    const segment=transcript?.trim().slice(0,1200);
    if(!segment){if(!continued)status(client,'not-heard');return;}
    if(continued){
      if(item.ordinal>suppressedThrough)continuation=(continuation+' '+segment).trim().slice(-2400);
      record('teacher',segment,{topic:captured.topic});
      return;
    }
    const text=(continuation+' '+segment).trim().slice(-3600);
    continuation='';
    const began=entry.lesson.aiContext();
    if(began.topicVersion!==captured.topicVersion){
      record('teacher',segment,{topic:captured.topic});
      return;
    }
    const active={controller:new AbortController(),id:randomUUID(),audio:false,speaker:null,inVoice:false};
    run=active;
    const signal=active.controller.signal;
    const timer=setTimeout(()=>{if(run===active)status(client,'waiting');},4000);
    try {
      status(client,'thinking');
      const named=available();
      const offset=(round+lastVolunteer)%Math.max(named.length,1);
      const ordered=named.slice(offset).concat(named.slice(0,offset));
      let route=routeTeacherTurn(text,ordered,preferred,lastSpeaker);
      if(route.kind==='unclear'){
        route={kind:'listen'};
        if(provider.interpret){
          const suggestion=await provider.interpret(text,ordered.map(id=>({id,name:personas[id].name})),
            AbortSignal.any([signal,AbortSignal.timeout(1400)])).catch(()=>null);
          if(signal.aborted)return;
          if(['listen','hold','hand','questions','reply'].includes(suggestion?.kind)){
            const target=Array.isArray(suggestion.ids)?suggestion.ids.find(id=>ordered.includes(id)):undefined;
            route={kind:suggestion.kind,...(['hand','reply'].includes(suggestion.kind)?{ids:ordered.length?[target||ordered[0]]:[]}:{})};
          }
        }
      }
      if((route.kind==='reply' || route.kind==='hand') && !route.ids?.length)return;
      if(ordered.includes(preferred) && route.kind==='listen'){
        route.kind='reply';route.ids=[preferred];
      }
      const prior=history.filter(turn=>turn.source==='teacher' && turn.topic===captured.topic).slice(-5).map(turn=>turn.text);
      const event=record('teacher',segment,{topic:captured.topic});
      message(client,{kind:'transcript',text});
      if(route.kind==='listen'){review(event);return;}
      if(item.ordinal<=suppressedThrough)return;
      if(['hold','defer','stop','clear-hand'].includes(route.kind)){
        if(route.kind==='stop')interruptPlayback();
        applyControl(route);return;
      }
      if(route.kind==='hand'){
        const selected=route.explicit ? route.ids[0] : ordered.find(id=>!hands.has(id)) || route.ids[0];
        if(!hands.has(selected)){hands.set(selected,'');raisedAt.set(selected,Date.now());lastVolunteer++;}
        if(!deferred)sayHands();
        return;
      }
      if(route.kind==='questions'){deferred=false;sayHands();}
      const ids=route.ids || [...hands.keys()].filter(id=>named.includes(id)).slice(0,1);
      if(route.kind==='questions' && !ids.length && ordered.length)ids.push(ordered[0]);
      for(const id of ids){
        if(signal.aborted)return;
        if(!available().includes(id))continue;
        if(Date.now()<guestSpeakingUntil)status(client,'floor-busy');
        while(Date.now()<Math.max(guestSpeakingUntil,teacherSpeakingUntil))await delay(100,undefined,{signal});
        if(item.ordinal<=suppressedThrough || entry.lesson.aiContext().topicVersion!==captured.topicVersion)return;
        if(!available().includes(id))continue;
        if(Date.now()-started>20000){status(client,'turn-expired');return;}
        round++;
        active.speaker=id;
        active.id=randomUUID();active.audio=false;
        broadcast({kind:'prepare',speaker:id});
        const grant=route.kind==='grant' || route.kind==='questions';
        const pendingQuestion=grant ? hands.get(id) : undefined;
        const context=captured;
        const instruction=pendingQuestion
          ? 'Ustoz navbat berdi. O‘z savolingni tabiiy so‘ra: '+pendingQuestion
          : grant && route.kind==='questions'
            ? 'Darsda haqiqatan ochiq qolgan bitta joyni so‘ra. Agar kontekst yetarli bo‘lsa, savoling yo‘qligini qisqa ayt.'
            : grant ? 'Ustoz so‘z berdi. Hozir aniq vazifa bo‘lmasa, qisqa javob bilan tinglayotganingni bildir.'
              : 'Ustozning ayni savoliga javob ber. Javob aniq bo‘lsa qo‘shimcha savol bermay tugat. Doskaga faqat savolga aloqasi bo‘lsa murojaat qil.';
        const prompt='Sen '+personas[id].name+' ismli talabasan. '+personas[id].role+
          '\nDars mazmuni: '+JSON.stringify({topic:context.topic || context.title,board:context.board,teacherNotes:prior,
            myPastAnswers:(personalHistory.get(id)||[]).filter(item=>item.topic===context.topic).map(item=>item.text)})+
          '\nUstoz: '+text+(instruction?'\n'+instruction:'');
        const voiceStarted=Date.now();
        let answer,sequence=0,interrupted=false,firstAudioMs=null;
        let audience;
        const onAudio=(data,rate)=>{
          if(run!==active || signal.aborted || !available().includes(id) || Date.now()<guestSpeakingUntil)return;
          active.audio=true;
          if(!audience){
            audience=[...listeners.keys()];
            for(const [token,delivery] of deliveries)if(delivery.expires<Date.now())deliveries.delete(token);
            deliveries.set(active.id,{client,expires:Date.now()+45000});
          }
          firstAudioMs ??= Date.now()-voiceStarted;
          audibleUntil=Math.max(audibleUntil,Date.now())+Math.ceil(data.length*375/rate)+80*(sequence===0);
          const packet={kind:'audio',id:active.id,speaker:id,rate,data,sequence:sequence++};
          for(const listener of audience)message(listener,packet);
        };
        active.inVoice=true;
        const voiceDeadline=AbortSignal.any([signal,AbortSignal.timeout(24000)]);
        try{
          try{
            answer=await ensureVoice(id).answer(prompt,onAudio,voiceDeadline,context.images);
          }catch(error){
            if(error.code!==503 || active.audio || signal.aborted)throw error;
            stopVoice(false);
            answer=await ensureVoice(id).answer(prompt,onAudio,voiceDeadline,context.images);
          }
        }catch(error){
          if(signal.aborted)throw error;
          if(error.code===429)noticeQuota(client,'voice',error.retryAt);
          if(error.code===403 || error.code===401)throw error;
          if(active.audio){
            interrupted=true;
            answer=error.partial;
            entry.lesson.recordAI({id:randomUUID(),source:'ai-delivery-issue',at:Date.now(),student:id,topic:context.topic});
            status(client,'voice-interrupted');
          }else if(provider.fallback){
            stopVoice(false);
            if(error.code!==429)status(client,'text-fallback');
            try{answer=await provider.fallback(prompt,AbortSignal.any([signal,AbortSignal.timeout(5500)]),context.images);}
            catch(fallbackError){
              if(fallbackError.code===429 && !signal.aborted){noticeQuota(client,'text',fallbackError.retryAt);return;}
              throw fallbackError;
            }
          }else throw error;
        }finally{active.inVoice=false;}
        if(signal.aborted)return;
        if((answer || active.audio) && !interrupted){
          if(grant && hands.get(id)===pendingQuestion && hands.delete(id) && !deferred)sayHands();
          const result=record('ai',answer || '',{student:id,replyTo:event.id,topic:context.topic,textOnly:!active.audio,transcriptionMs,firstAudioMs});
          const delivery=deliveries.get(active.id);
          if(delivery){delivery.event=result;if(delivery.heard)acceptDelivery(active.id,client);}
        }
        if(answer || active.audio){
          lastSpeaker=id;
          broadcast({kind:'reply',id:active.id,speaker:id,text:answer || '',audio:active.audio,interrupted,transcriptionMs,firstAudioMs,latency:Date.now()-started});
        }
        else status(client,'empty');
      }
    } catch(error) {
      if(!signal.aborted){
        if(active.audio)broadcast({kind:'cancel',id:active.id});
        if(error.code===429)noticeQuota(client,'voice',error.retryAt);
        else status(client,error.code===403||error.code===401?'config':'failed');
      }
    } finally {
      clearTimeout(timer);
      if(run===active){
        run=null;
        message(client,{kind:'idle'});
      }
    }
  }
  function add(client){
    if(closed){client.close(1008);return;}
    const timeout=setTimeout(()=>client.close(1008),3500);
    let key,host=false,lastTyped=0,lastStart=0,lastSpeech=0,authorized=false;
    client.on('error',()=>client.terminate());
    client.on('close',()=>{
      clearTimeout(timeout);listeners.delete(client);
      if(teacher===client){
        teacher=null;teacherSpeakingUntil=0;continuation='';chunkFollows=false;
        for(const item of queue)item.controller.abort();
        cancel();stopVoice();handles.clear();
      }
    });
    client.on('message',(data,binary)=>{
      if(closed){client.close(1008);return;}
      let command;
      if(!binary){try{command=JSON.parse(data);}catch{return;}}
      if(!authorized){
        key=command?.key;
        host=typeof key==='string' && key===entry.lesson.teacher;
        if(!host && (typeof key!=='string' || !entry.students.has(key)))return client.close(1008);
        if(host && teacher && teacher!==client){
          if(command.takeover!==true)return client.close(4009,'teacher-in-use');
          const previous=teacher;
          teacher=client;continuation='';chunkFollows=false;
          for(const item of queue)item.controller.abort();
          cancel();stopVoice(false);handles.clear();
          listeners.delete(previous);previous.close(4009,'teacher-in-use');
        }
        clearTimeout(timeout);authorized=true;
        listeners.set(client,key);
        if(host)teacher=client;
        status(client,provider.enabled?'ready':'config');
        message(client,{kind:'hands',ids:deferred?[]:[...hands.keys()]});
        return;
      }
      if(!host){
        if(!entry.students.has(key))return client.close(1008);
        if(command?.kind==='speaking' && Date.now()-lastSpeech>=250){
          lastSpeech=Date.now();
          if(lastSpeech>=guestSpeakingUntil && (run?.inVoice || Date.now()<audibleUntil)){cancel();interruptPlayback();}
          guestSpeakingUntil=lastSpeech+850;
        }
        return;
      }
      if(teacher!==client || !provider.enabled)return;
      if(command?.kind==='warm'){
        if(!run && !voice && !provider.remaining?.('voice') && available().length)ensureVoice(available()[0]);
        return;
      }
      if(command?.kind==='end'){teacherSpeakingUntil=0;chunkFollows=false;continuation='';return;}
      if(command?.kind==='capture-part'){chunkFollows=true;return;}
      if(command?.kind==='played'){
        if(typeof command.id==='string')acceptDelivery(command.id,client);
        return;
      }
      if(command?.kind==='start' || command?.kind==='cancel'){
        if(command.kind==='start' && Date.now()-lastStart<120)return;
        lastStart=Date.now();
        teacherSpeakingUntil=command.kind==='start'?lastStart+17500:0;
        if(command.kind==='cancel'){suppressedThrough=ordinal;cancel();}
        else if(run?.inVoice)cancel();
        interruptPlayback();
        if(command.kind==='start' && !run && !voice && !provider.remaining?.('voice') && available().length)ensureVoice(available().includes(lastSpeaker)?lastSpeaker:available()[0]);
        return;
      }
      const text=command?.kind==='text' && typeof command.text==='string' ? command.text.trim().slice(0,1200) : '';
      const continued=binary && chunkFollows;
      if(binary || text){teacherSpeakingUntil=0;chunkFollows=false;}
      if((!binary && !text) || (binary && (data.length<4000 || data.length%2)))return;
      const receipt=typeof command?.id==='string' && /^[a-f0-9-]{36}$/.test(command.id)?command.id:undefined;
      if(text){
        const route=routeTeacherTurn(text,available());
        if(['stop','hold','defer','clear-hand'].includes(route.kind)){
          suppressedThrough=ordinal;continuation='';cancel();interruptPlayback();applyControl(route);
          record('teacher',text);message(client,{kind:'transcript',text});
          if(receipt)message(client,{kind:'text-submitted',id:receipt,accepted:true});
          return;
        }
        if(Date.now()-lastTyped<650){
          status(client,'turn-too-soon');
          if(receipt)message(client,{kind:'text-submitted',id:receipt,accepted:false});
          return;
        }
        lastTyped=Date.now();
      }
      if(!binary && Date.now()<audibleUntil)interruptPlayback();
      const accepted=Boolean(enqueue(client,binary?data:text,binary,command?.preferred,continued));
      if(!binary && receipt)message(client,{kind:'text-submitted',id:receipt,accepted});
    });
  }
  return {
    add,
    topicChanged(){hands.clear();continuation='';deferred=false;cancel();interruptPlayback();sayHands();},
    revoke(key){for(const [client,credential] of listeners)if(key===credential)client.close(1008);},
    removePersona(id){
      if(hands.delete(id))sayHands();
      if(run?.speaker===id)cancel();
      if(voiceId===id){stopVoice();handles.delete(id);}
      if(lastSpeaker===id)interruptPlayback();
    },
    close(){
      closed=true;
      for(const item of queue)item.controller.abort();
      cancel();stopVoice();analysis?.abort();handles.clear();deliveries.clear();
      for(const client of listeners.keys())client.close(1000);
      listeners.clear();
    },
  };
}
