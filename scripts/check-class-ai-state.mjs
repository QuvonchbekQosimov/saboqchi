import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { setImmediate } from 'node:timers/promises';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { createClassAI } from '../modules/classroom/ai-live.mjs';
import { createLesson } from '../modules/classroom/lesson-server.mjs';
import { personas,routeTeacherTurn } from '../modules/classroom/ai-students.mjs';

const ids=Object.keys(personas);
const variants=[
  name=>name+', yechimni ayt.',
  name=>'Bu qanday yechiladi, '+name+'?',
  name=>'Xo‘sh, '+name+'! O‘z fikringni ayt.',
  name=>'Salom, '+name+', boshlaymizmi?',
  name=>name+', x=3 bo‘lsa nima chiqadi?',
  name=>'Rahmat. Endi javob sendan, '+name,
  name=>'Bugungi qoidani tushuntir, '+name+'!',
  name=>'Qanday misol keltirasan? '+name+'?',
  name=>name.toUpperCase()+', navbat senda.',
  name=>'Noto‘g‘ri eshitdim. '+name+', yana ayt.',
];
for(const [id,{name}] of Object.entries(personas)){
  for(const phrase of variants)assert.deepEqual(routeTeacherTurn(phrase(name),ids).ids,[id],phrase(name));
}
assert.deepEqual(routeTeacherTurn('Malika emas, Aziz javob bersin.',ids).ids,['aziz']);
assert.deepEqual(routeTeacherTurn('Nodira va Sherbek, navbat bilan ayting.',ids).ids,['nodira','sherbek']);
assert.equal(routeTeacherTurn('Malika aytgan misol bugungi darsga tegishli.',ids).kind,'listen');
assert.equal(routeTeacherTurn('Savollarni oxiriga qoldiring.',ids).kind,'defer');
for(const [text,kind] of [
  ['Yetarli, Sherbek.','stop'], ['Aziz, bir oz kut. Men tushuntirib olay.','stop'],
  ["Nodira, qo'lingni tushir.",'clear-hand'], ['Sherbek, javob berma.','hold'],
  ['Savollarni darsning oxiriga qoldiring.','defer'],
  ["Bolalar, avval o'ylab turing. Bu qanday ishlaydi?",'hold'],
  ['Savol berish mumkin, kimning savoli bor?','questions'],
  ['Kim tayyor?','hand'], ['Qani Aziz boshlang','reply'],
  ['Doskadagi formulani qanday tushundingiz','reply'],
])assert.equal(routeTeacherTurn(text,ids).kind,kind,text);
assert.equal(routeTeacherTurn('Malika savolingni ayt.',ids).kind,'grant');
assert.equal(routeTeacherTurn('Malika, x=7 bo‘lsa nima chiqadi?',ids).kind,'reply');
assert.equal(routeTeacherTurn('Malika doskaga chiqdi.',ids).kind,'listen');
assert.equal(routeTeacherTurn('O‘quvchi «Malika» dedi.',ids).kind,'listen');
assert.equal(routeTeacherTurn('X nima bo‘ladi? Javob bermang, o‘zim tushuntiraman.',ids).kind,'hold');
assert.equal(routeTeacherTurn('Malika, javob ber.',ids.slice(1)).kind,'hold');
assert.deepEqual(routeTeacherTurn('Qisqaroq ayt.',ids,undefined,'sherbek').ids,['sherbek']);
assert.equal(routeTeacherTurn('Nega bunday bo‘ldi, Aziz?',ids).ids[0],'aziz');

function captureTest({playback=false,monitor=false}={}){
  let Worklet;
  const packets=[];
  runInNewContext(readFileSync(new URL('../modules/classroom/ai-capture.js',import.meta.url),'utf8'),{
    sampleRate:16000,
    AudioWorkletProcessor:class {port={postMessage(value){packets.push(value);}};},
    registerProcessor(name,Processor){Worklet=Processor;},
  });
  const input=new Worklet({processorOptions:{monitor}});
  input.port.onmessage({data:{kind:'playback',active:playback}});
  return {packets,feed(amplitude,ms){
    const samples=new Float32Array(128).fill(amplitude);
    for(let i=0;i<Math.round(ms/8);i++)input.process([[samples]]);
  }};
}
const quiet=captureTest();
quiet.feed(.004,850);
quiet.feed(.13,24);
quiet.feed(0,750);
assert(!quiet.packets.some(item=>item.kind==='start'));
const monologue=captureTest();
monologue.feed(.07,20000);
assert(monologue.packets.some(item=>item.kind==='utterance' && item.continued));
monologue.feed(0,700);
assert.equal(monologue.packets.filter(item=>item.kind==='utterance').at(-1).continued,false);
const teacherCapture=captureTest();
teacherCapture.feed(.06,300);
teacherCapture.feed(0,380);
teacherCapture.feed(.06,300);
teacherCapture.feed(0,700);
assert.equal(teacherCapture.packets.filter(item=>item.kind==='utterance').length,1,'thinking pause stays within one utterance');
const echo=captureTest({playback:true});
echo.feed(.01,225);echo.feed(0,700);
assert.equal(echo.packets.length,0,'quiet playback leakage must not interrupt a response');
echo.feed(.08,270);echo.feed(0,700);
assert(echo.packets.some(item=>item.kind==='utterance'),'an audible teacher can still interrupt');
const guestCapture=captureTest({monitor:true});
guestCapture.feed(.08,400);guestCapture.feed(0,700);
assert(guestCapture.packets.some(item=>item.kind==='speaking'));
assert(!guestCapture.packets.some(item=>item.kind==='utterance'));

class Client extends EventEmitter {
  readyState=1;
  bufferedAmount=0;
  packets=[];
  send(raw){this.packets.push(JSON.parse(raw));}
  command(value){this.emit('message',Buffer.from(JSON.stringify(value)),false);}
  close(code){
    if(this.readyState===3)return;
    this.readyState=3;this.code=code;
    this.emit('close',code);
  }
  terminate(){this.close(1006);}
}

const events=[];
const provider={
  enabled:true,
  async transcribe(){return 'Buni tushuntir, Sherbek?';},
  openVoice(person){
    return {close(){},async answer(text,audio,signal){
      audio(Buffer.from([0,0,1,1]).toString('base64'),24000);
      await new Promise(resolve=>setTimeout(resolve,35));
      audio(Buffer.from([0,0,1,1]).toString('base64'),24000);
      if(signal.aborted)throw signal.reason;
      return person.name+' javobi';
    }};
  },
};
function room(key){return {students:new Map([['guest',{}]]),lesson:{
  teacher:key,aiContext:()=>({students:ids,events:[],topic:'Sinov',board:[]}),recordAI:event=>events.push(event),
}};}
const a=createClassAI(room('teacher-a'),provider);
const b=createClassAI(room('teacher-b'),provider);
const host=new Client(),guest=new Client(),stranger=new Client(),other=new Client(),duplicate=new Client(),wrongRoom=new Client();
for(const [entry,client,key] of [
  [a,host,'teacher-a'],[a,guest,'guest'],[a,stranger,'bad'],[b,other,'teacher-b'],[a,duplicate,'teacher-a'],[b,wrongRoom,'teacher-a'],
]){
  entry.add(client);client.command({key});
}
assert.equal(stranger.code,1008);
assert.equal(duplicate.code,4009);
assert.equal(wrongRoom.code,1008);
guest.command({kind:'text',text:'Salom, Malika!'});
await setImmediate();
assert.equal(events.length,0);
host.emit('message',Buffer.alloc(6400),true);
await setImmediate();
assert.equal(host.packets.find(p=>p.kind==='audio').speaker,'sherbek');
assert.equal(guest.packets.find(p=>p.kind==='audio').speaker,'sherbek');
assert(!other.packets.some(p=>p.kind==='audio'));
host.command({kind:'cancel'});
await new Promise(resolve=>setTimeout(resolve,60));
assert.equal(host.packets.filter(p=>p.kind==='audio').length,1);
assert(!events.some(event=>event.source==='ai'));
assert(guest.packets.some(p=>p.kind==='cancel'));
a.revoke('guest');
assert.equal(guest.code,1008);
const replacement=new Client();
a.add(replacement);replacement.command({key:'teacher-a',takeover:true});
assert.equal(host.code,4009);
assert(replacement.packets.some(p=>p.state==='ready'));
a.close();b.close();
assert.equal(replacement.readyState,3);
assert.equal(other.readyState,3);
const attempts=new Map();
const dialogueEvents=[];
const dialogueRoom=room('dialogue-owner');
dialogueRoom.lesson.recordAI=event=>dialogueEvents.push(event);
const dialogue=createClassAI(dialogueRoom,{
  enabled:true,
  openVoice(person){
    return {close(){},async answer(prompt,audio){
      attempts.set(person.name,(attempts.get(person.name)||0)+1);
      if(person.name==='Aziz' && attempts.get(person.name)===1)throw Object.assign(Error('socket lost'),{code:503});
      audio(Buffer.from([0,0,1,1]).toString('base64'),24000);
      if(person.name==='Sherbek')throw Object.assign(Error('socket lost after the first chunk'),{code:503,partial:'Birinchi qadam'});
      return person.name+' javobi';
    }};
  },
});
const instructor=new Client();
dialogue.add(instructor);instructor.command({key:'dialogue-owner'});
instructor.command({kind:'text',text:'Aziz, bu yerda uchni ikkiga ko‘paytir.'});
await setImmediate();
assert.equal(attempts.get('Aziz'),2,'one clean reconnect before any voice output');
assert.equal(instructor.packets.filter(p=>p.kind==='audio').length,1);
await new Promise(resolve=>setTimeout(resolve,660));
instructor.command({kind:'text',text:'Davom et, keyingi qadamni ayt.'});
await setImmediate();
assert.equal(instructor.packets.filter(p=>p.kind==='reply').at(-1).speaker,'aziz');
await new Promise(resolve=>setTimeout(resolve,660));
instructor.command({kind:'text',text:'Sherbek, doskadagi yozuvni o‘qib ber.'});
await setImmediate();
assert.equal(attempts.get('Sherbek'),1,'an audible response is never replayed');
assert(instructor.packets.some(p=>p.kind==='reply' && p.speaker==='sherbek' && p.interrupted));
assert(!dialogueEvents.some(p=>p.source==='ai' && p.student==='sherbek'));
dialogue.close();

const queuedEvents=[];
const queuedRoom=room('queue');
let topic='Kasrlar',version=0,analysisResult;
queuedRoom.lesson.aiContext=()=>({students:ids,events:[],topic,topicVersion:version,board:[]});
queuedRoom.lesson.recordAI=event=>queuedEvents.push(event);
const waiting=[];
const queued=createClassAI(queuedRoom,{
  ...provider,
  transcribe(){return new Promise(resolve=>waiting.push(resolve));},
  analyze(){return new Promise(resolve=>{analysisResult=resolve;});},
});
const queuedHost=new Client();
queued.add(queuedHost);queuedHost.command({key:'queue'});
queuedHost.command({kind:'capture-part'});
queuedHost.emit('message',Buffer.alloc(6400),true);
queuedHost.emit('message',Buffer.alloc(6400),true);
await setImmediate();
assert.equal(waiting.length,1);
waiting[0]('Kasrlar mavzusida avval surat va maxraj tushunchalarini birgalikda ko‘rib chiqamiz.');
await setImmediate();await setImmediate();
assert(!queuedHost.packets.some(p=>p.kind==='audio'),'forced microphone split must not make the pupil respond');
waiting[1]('Bu yerda kasr chizig‘i bo‘linishni ifodalashini ko‘rsatish uchun yangi misol yozdim.');
await setImmediate();await setImmediate();
assert.equal(queuedEvents.filter(e=>e.source==='teacher').length,2,'both microphone segments are retained');
assert.equal(queuedEvents[0].topic,'Kasrlar');
assert.equal(typeof analysisResult,'function');
topic='Tenglamalar';version++;
queued.topicChanged();
analysisResult({evidenceId:queuedEvents[0].id,question:'Maxraj nima?',advice:'Maxrajga izoh bering.'});
await setImmediate();
assert.equal(queuedEvents.find(e=>e.source==='analysis').topic,'Kasrlar');
assert.deepEqual(queuedHost.packets.filter(p=>p.kind==='hands').at(-1).ids,[]);
queued.close();

const boardRecords=[],boardSmallRecords=[];
const board=createLesson('board-test',new Map(),()=>{},()=>{},()=>{},()=>[],{
  scene:{elements:[
    {type:'text',text:'y=x',x:2,y:3},
    {type:'arrow',x:12,y:31,points:[[0,0],[100,48]]},
    {type:'image',fileId:'chart'},
  ],files:{chart:{dataURL:'data:image/png;base64,AAAA'}}},
},()=>{},state=>boardRecords.push(state),()=>{},state=>boardSmallRecords.push(JSON.stringify(state)));
assert.equal(board.aiContext().board[0].text,'y=x');
assert.deepEqual(board.aiContext().board[1].points,[[0,0],[100,48]]);
assert.equal(board.aiContext().images[0].mimeType,'image/png');
board.recordAI({id:'evidence',source:'teacher',text:'Grafikka qarang.'});
assert.equal(boardRecords.length,0,'AI writes must avoid copying board data');
assert(!boardSmallRecords[0].includes('data:image'));
for(let i=0;i<200;i++)board.recordAI({id:'long-'+i,source:'ai',student:'malika',firstAudioMs:1312,transcriptionMs:2241});
board.recordAI({id:'partial',source:'ai-delivery-issue'});
const {aiEvents:recentEvidence,aiPerformance}=JSON.parse(boardSmallRecords.at(-1));
assert.equal(recentEvidence.length,180);
assert.deepEqual(aiPerformance.firstAudio,[[1300,200]],'the full lesson remains in audio statistics');
assert.deepEqual(aiPerformance.transcription,[[2200,200]]);
assert.equal(aiPerformance.interruptedReplies,1);

const receptionEvents=[];
const receptionRoom=room('reception');
receptionRoom.lesson.recordAI=event=>receptionEvents.push(event);
const reception=createClassAI(receptionRoom,provider);
const receptionHost=new Client(),lateGuest=new Client();
reception.add(receptionHost);receptionHost.command({key:'reception'});
receptionHost.command({kind:'text',text:'Malika, misol keltir.'});
await setImmediate();
reception.add(lateGuest);lateGuest.command({key:'guest'});
await new Promise(resolve=>setTimeout(resolve,65));
assert(!lateGuest.packets.some(p=>p.kind==='audio'),'late join starts at the next answer');
assert(!receptionEvents.some(e=>e.source==='ai-delivered'));
const spoken=receptionHost.packets.find(p=>p.kind==='reply');
lateGuest.command({kind:'played',id:spoken.id});
assert(!receptionEvents.some(e=>e.source==='ai-delivered'));
receptionHost.command({kind:'played',id:spoken.id});
receptionHost.command({kind:'played',id:spoken.id});
assert.equal(receptionEvents.filter(e=>e.source==='ai-delivered').length,1);
reception.close();

const floor=createClassAI(room('floor'),provider);
const floorTeacher=new Client(),human=new Client();
floor.add(floorTeacher);floorTeacher.command({key:'floor'});
floor.add(human);human.command({key:'guest'});
human.command({kind:'speaking'});
const keepFloor=setInterval(()=>human.command({kind:'speaking'}),350);
floorTeacher.command({kind:'text',text:'Malika, hisobni ayt.'});
await new Promise(resolve=>setTimeout(resolve,2800));
clearInterval(keepFloor);
assert(!floorTeacher.packets.some(p=>p.kind==='audio'),'AI waits while the human has the floor');
await new Promise(resolve=>setTimeout(resolve,1050));
assert(floorTeacher.packets.some(p=>p.kind==='audio'),'AI resumes the queued answer when the floor clears');
floor.close();

const volunteer=createClassAI(room('volunteer'),{
  ...provider,
  openVoice(){return {close(){},async answer(){throw Object.assign(Error('fixture'),{code:403});}};},
});
const volunteerTeacher=new Client();
volunteer.add(volunteerTeacher);volunteerTeacher.command({key:'volunteer'});
volunteerTeacher.command({kind:'text',text:'Kim tayyor?'});
await new Promise(resolve=>setTimeout(resolve,670));
volunteerTeacher.command({kind:'text',text:'Malika, savolingni ber.'});
await setImmediate();
assert.deepEqual(volunteerTeacher.packets.filter(p=>p.kind==='hands').at(-1).ids,['malika'],'failed voice preserves the raised hand');
await new Promise(resolve=>setTimeout(resolve,670));
volunteerTeacher.command({kind:'text',text:"Malika, qo'lingni tushir."});
await setImmediate();
assert.deepEqual(volunteerTeacher.packets.filter(p=>p.kind==='hands').at(-1).ids,[]);
volunteer.close();

const limitNotices=[];
const limitRoom=room('limits');
limitRoom.lesson.recordAI=event=>limitNotices.push(event);
let limitScope='voice',fallbackCalls=0;
const retryAt=Date.now()+15000;
const limited=()=>Object.assign(new Error('fixture quota'),{code:429,retryAt});
const quotaClass=createClassAI(limitRoom,{
  ...provider,
  async transcribe(){throw limited();},
  openVoice(){
    return {close(){},async answer(){throw limited();}};
  },
  async fallback(){
    fallbackCalls++;
    if(limitScope==='both')throw limited();
    return 'Malikaning yozma javobi';
  },
});
const quotaTeacher=new Client();
quotaClass.add(quotaTeacher);quotaTeacher.command({key:'limits'});
quotaTeacher.emit('message',Buffer.alloc(6400),true);
await setImmediate();
assert(quotaTeacher.packets.some(packet=>packet.state==='transcription-limited' && packet.retryAt===retryAt));
quotaTeacher.command({kind:'text',text:'Malika, yordam ber.'});
await setImmediate();
assert(quotaTeacher.packets.some(packet=>packet.state==='voice-limited' && packet.retryAt===retryAt));
assert(quotaTeacher.packets.some(packet=>packet.kind==='reply' && !packet.audio && packet.speaker==='malika'));
assert.equal(fallbackCalls,1);
limitScope='both';
await new Promise(resolve=>setTimeout(resolve,670));
quotaTeacher.command({kind:'text',text:'Malika, boshqa misol ayt.'});
await setImmediate();
assert(quotaTeacher.packets.some(packet=>packet.state==='text-limited' && packet.retryAt===retryAt));
assert.deepEqual(limitNotices.filter(event=>event.source==='ai-service').map(event=>event.issue),['transcription','voice','text']);
quotaTeacher.command({kind:'text',text:'Savollarni oxiriga qoldiring.'});
assert(quotaTeacher.packets.some(packet=>packet.kind==='transcript' && packet.text==='Savollarni oxiriga qoldiring.'));
quotaClass.close();

const originalFetch=globalThis.fetch,originalNow=Date.now;
const modelCalls={primary:0,backup:0};
let backupLimit=false,primaryRecovered=false;
globalThis.fetch=async url=>{
  if(String(url).endsWith('/interactions')){
    modelCalls.primary++;
    if(primaryRecovered)return Response.json({steps:[{content:[{type:'text',text:'Ovoz qaytdi.'}]}]});
    return Response.json({error:{details:[{retryDelay:'15s'}]}},{status:429,headers:{'Retry-After':'12'}});
  }
  modelCalls.backup++;
  if(backupLimit)return Response.json({error:{}},{status:429,headers:{'Retry-After':'20'}});
  return Response.json({candidates:[{content:{parts:[{text:'Malika, javob ber.'}]}}]});
};
try{
  const {geminiClassroom}=await import('../modules/classroom/ai-provider.mjs');
  const pcm=Buffer.alloc(6400),signal=new AbortController().signal;
  for(let call=0;call<2;call++)assert.equal(await geminiClassroom.transcribe(pcm,signal),'Malika, javob ber.');
  assert.deepEqual(modelCalls,{primary:1,backup:2});
  assert.equal(geminiClassroom.remaining('voice'),0);
  backupLimit=true;
  for(let call=0;call<2;call++){
    await assert.rejects(geminiClassroom.transcribe(pcm,signal),error=>error.code===429 && error.retryAt-Date.now()>14000);
  }
  assert.deepEqual(modelCalls,{primary:1,backup:3});
  assert(geminiClassroom.remaining('text')>19000);
  const recoveredAt=originalNow()+21000;
  Date.now=()=>recoveredAt;
  primaryRecovered=true;
  assert.equal(geminiClassroom.remaining('transcription'),0);
  assert.equal(await geminiClassroom.transcribe(pcm,signal),'Ovoz qaytdi.');
  assert.equal(modelCalls.primary,2);
}finally{
  globalThis.fetch=originalFetch;Date.now=originalNow;
}


console.log('Named commands, transcription, voice, playback receipts, human floor, board and scoped provider cooldowns passed.');
