import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { WebSocket } from 'ws';

const dir=await mkdtemp(join(tmpdir(),'saboqchi-class-test-'));
const auth=createServer((req,res)=>{
  const id=/saboqchi_account=(first|second)/.exec(req.headers.cookie || '')?.[1];
  res.setHeader('Content-Type','application/json');
  res.end(JSON.stringify({account:id?{id}:null}));
});
auth.listen(0,'127.0.0.1');
await once(auth,'listening');
const reservation=createServer();
reservation.listen(0,'127.0.0.1');
await once(reservation,'listening');
const port=reservation.address().port;
reservation.close();
const base='http://127.0.0.1:'+port+'/laboratoriyalar/sinf/api';
let server;
async function start(){
  server=spawn(process.execPath,['modules/classroom/local-server.mjs'],{env:{
    ...process.env,PORT:String(port),SABOQCHI_INTEGRATED:'1',
    SABOQCHI_INTERNAL_BACKEND:'http://127.0.0.1:'+auth.address().port,
    SABOQCHI_REPORT_DB:join(dir,'class.sqlite'),SABOQCHI_RESTORE_LESSON:''
  },stdio:'inherit',windowsHide:true});
  for(let i=0;i<75;i++){
    if(await fetch(base+'/history').then(r=>r.status===401).catch(()=>false))return;
    await delay(100);
  }
  throw Error('Sinf serveri javob bermadi.');
}
async function stop(){
  if(!server || server.exitCode!==null || server.signalCode!==null)return;
  const exited=once(server,'exit');server.kill();await exited;
}
async function request(route,{account,secret,body,status=200}={}){
  const headers={};
  const signed=account===false?null:(account || (secret || body?'first':null));
  if(signed)headers.Cookie='saboqchi_account='+signed;
  if(secret)headers.Authorization='Bearer '+secret;
  if(body)headers['Content-Type']='application/json';
  const response=await fetch(base+route,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined});
  const data=await response.json();
  assert.equal(response.status,status,JSON.stringify(data));
  return data;
}
try{
  await start();
  await request('/invite',{status:401});
  const first=await request('/invite',{account:'first'});
  const second=await request('/invite',{account:'second'});
  const origin='http://127.0.0.1:'+port;
  const voice='ws://127.0.0.1:'+port+'/api/ai-live?room='+first.room;
  const guestSocket=new WebSocket(voice,{origin});
  const [refused]=await once(guestSocket,'error');
  assert.match(refused.message,/401/);
  const hostSocket=new WebSocket(voice,{origin,headers:{Cookie:'saboqchi_account=first'}});
  await once(hostSocket,'open');
  hostSocket.close();
  await once(hostSocket,'close');
  assert.notEqual(first.room,second.room);
  assert.notEqual(first.teacher,second.teacher);
  const route='/lesson?room='+first.room;
  const secondRoute='/lesson?room='+second.room;
  await request(route,{secret:second.teacher,body:{action:'details',title:'Yaroqsiz',topics:[]},status:403});
  await request(secondRoute,{secret:second.teacher,body:{action:'details',title:'Ikkinchi guruh',topics:[]}});
  const studentKey='c'.repeat(32);
  const student=await request('/students?room='+first.room,{body:{name:'Talaba',key:studentKey}});
  await request(route,{secret:first.teacher,body:{action:'details',title:'Algebra',topics:['Tenglama','Misol']}});
  const board={action:'board',revision:0,writeId:randomUUID(),scene:{elements:[{id:'shape'}]}};
  const firstWrite=await request(route,{secret:first.teacher,body:board});
  assert.equal(firstWrite.revision,1);
  const question={action:'question',key:studentKey,text:'Tenglama qanday yechiladi?',requestId:randomUUID()};
  const alias={...question,text:'  Tenglama   qanday yechiladi? ',requestId:randomUUID()};
  await request(route,{body:question});
  await request(route,{body:alias});
  await request(route,{secret:first.teacher,body:{action:'timer',command:'pause'}});
  await stop();
  await start();
  const restored=await request(route+'&board=1',{secret:first.teacher});
  assert.equal(restored.title,'Algebra');
  assert.equal(restored.scene.elements[0].id,'shape');
  assert.equal((await request(route,{secret:first.teacher,body:board})).revision,1,'replaying a committed board write after restart does not create a new revision');
  await request(route,{secret:first.teacher,body:{...board,writeId:randomUUID()},status:409});
  assert.equal(restored.questions[0].studentId,student.id);
  assert.equal(restored.questions[0].text,'Tenglama qanday yechiladi?');
  assert.equal(restored.activity.questions,1);
  assert.equal((await request('/invite',{account:'first'})).room,first.room);
  const entered=await request('/students?room='+first.room,{body:{name:'Talaba',key:studentKey}});
  assert.deepEqual(entered,student);
  await request(route,{secret:first.teacher,body:{action:'resolve-question',id:restored.questions[0].id,answer:'Ikkala tomonni soddalashtiring.'}});
  const retried=await request(route,{body:alias});
  assert.equal(retried.state.activity.questions,1);
  assert.equal(retried.state.activity.openQuestions,0);
  await request(route,{secret:first.teacher,body:{action:'finish'}});
  assert.equal((await request(secondRoute,{secret:second.teacher})).title,'Ikkinchi guruh');
  const report='/report?room='+first.room;
  const feedback={rating:3,issue:'Misollar',topic:'Tenglama',note:'Yana bir misol kerak'};
  const sameBrowser=await request(report+'&view=student',{account:'first',secret:studentKey});
  assert.equal(sameBrowser.role,'student');
  assert.equal(sameBrowser.activity,undefined);
  await request(report+'&view=teacher',{account:'first',secret:studentKey,status:403});
  await request(report+'&view=student',{account:'first',status:403});
  await request(report+'&view=student',{account:'first',secret:studentKey,body:feedback});
  await request(report,{secret:studentKey,body:{...feedback,rating:4}});
  const stats=await request(report,{account:'first'});
  assert.ok(stats.activity.durationMs>0 && stats.activity.durationMs<270000);
  assert.equal(stats.activity.answered,1);
  assert.deepEqual(stats.activity.timeline.map(event=>event.text),['Tenglama','Yozma savol · Tenglama']);
  assert.deepEqual(stats.activity.pending,[]);
  assert.equal(stats.received,1);
  assert.equal(stats.average,4);
  assert.deepEqual(stats.topics[0],{topic:'Tenglama',count:1});
  assert.equal((await request('/history',{account:'first'})).reports[0].room,first.room);
  assert.equal((await request('/history',{account:'second'})).reports.length,0);
  await request(report,{account:'second',status:403});
  await request(route,{secret:first.teacher,status:410});
  console.log('Xonalar ajratildi, server qayta yoqilganda doska va savol tiklandi, hisobot va fikr egasi tekshirildi.');
}finally{
  await stop();auth.close();
  await rm(dir,{recursive:true,force:true});
}
