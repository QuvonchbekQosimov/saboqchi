import { spawn } from 'node:child_process';
import { createServer, request } from 'node:http';
import { createServer as createSecureServer } from 'node:https';
import { classroomTLS } from '../modules/classroom/classroom-tls.mjs';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const port=Number(process.env.HACKATHON_PORT || 3050);
const offset=port-3050;
const classroomPort=4435+offset, defensePort=4437+offset, nextPort=3051+offset, pythonPort=8051+offset;
const python=resolve(process.platform==='win32'?'.venv/Scripts/python.exe':'.venv/bin/python');
const require=createRequire(import.meta.url);
const children=[];
let closing=false;
let server,lanServer;
const lanAddress=process.env.SABOQCHI_LAN_ADDRESS;
const inviteOrigin=lanAddress?'https://'+lanAddress+':'+(port+2):'';
const createWindows=new Map();
const securityPolicy=[
  "default-src 'self'", "base-uri 'self'", "object-src 'none'", "frame-ancestors 'self'",
  "form-action 'self'", "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self' data:",
  "connect-src 'self' https://generativelanguage.googleapis.com wss://generativelanguage.googleapis.com",
  "media-src 'self' blob:", "worker-src 'self' blob:", "frame-src 'self' blob:",
].join('; ');

function creationRetry(route,address) {
  const now=Date.now();
  for(const [key,entry] of createWindows)if(entry.until<=now)createWindows.delete(key);
  const windows=[[route+':'+address,route==='classroom'?20:8],[route,route==='classroom'?180:70]];
  for(const [key,max] of windows){
    const entry=createWindows.get(key);
    if(entry?.count>=max)return Math.ceil((entry.until-now)/1000);
  }
  for(const [key] of windows){
    const entry=createWindows.get(key)||{count:0,until:now+600000};
    entry.count++;createWindows.set(key,entry);
  }
  return 0;
}
function close(){
  if(closing)return;
  closing=true;
  lanServer?.closeAllConnections();lanServer?.close();
  server?.closeAllConnections();
  server?.close();
  for(const child of children)child.kill();
}
function run(command,args,cwd,env={}){
  const child=spawn(command,args,{cwd,windowsHide:true,stdio:'inherit',env:{...process.env,...env}});
  children.push(child);
  child.on('error', error=>{console.error(error);process.exitCode=1;close()});
  child.on('exit', code=>{if(!closing){process.exitCode=code||1;close()}});
}
async function ready(path,port){
  for(let i=0;i<150&&!closing;i++){
    const response=await fetch('http://127.0.0.1:'+port+path,{signal:AbortSignal.timeout(1000)}).catch(()=>null);
    if(response?.ok){await response.body?.cancel();return;}
    await delay(200);
  }
  throw Error('Xizmat ishga tushmadi: '+port+path);
}
if(!existsSync(python))throw Error('Python virtual muhiti mavjud emas.');
process.on('SIGINT',close);process.on('SIGTERM',close);
try{
  run(python,['-m','uvicorn','backend.app.main:app','--host','127.0.0.1','--port',String(pythonPort)],process.cwd());
  run(process.execPath,['local-server.mjs'],resolve('modules/classroom'),{PORT:String(classroomPort),SABOQCHI_INTEGRATED:'1',SABOQCHI_INTERNAL_BACKEND:'http://127.0.0.1:'+pythonPort,SABOQCHI_INVITE_ORIGIN:inviteOrigin,PUBLIC_ORIGIN:''});
  run(process.execPath,['server.mjs'],resolve('modules/defense'),{DEFENSE_HOST:'127.0.0.1',DEFENSE_PORT:String(defensePort),DEFENSE_INVITE_ORIGIN:inviteOrigin,SABOQCHI_INTERNAL_BACKEND:'http://127.0.0.1:'+pythonPort,DEFENSE_TLS_PORT:'0',DEFENSE_TLS_CERT:'',DEFENSE_TLS_KEY:''});
  run(process.execPath,[require.resolve('next/dist/bin/next'),'start','--hostname','127.0.0.1','--port',String(nextPort)],resolve('frontend'));
  await Promise.all([ready('/api/health',pythonPort),ready('/students.html',classroomPort),ready('/',defensePort),ready('/',nextPort)]);
  const paths=[
    ['/laboratoriyalar/sinf',classroomPort],
    ['/laboratoriyalar/himoya',defensePort],
  ];
  const allowedHosts=new Set(['127.0.0.1:'+port,'localhost:'+port]);
  function proxy(req,res){
    const lan=Boolean(req.socket.encrypted);
    const baseline={
      'Content-Security-Policy':securityPolicy, 'X-Frame-Options':'SAMEORIGIN',
      'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
      'Permissions-Policy':'camera=(self), microphone=(self), display-capture=(self)',
    };
    if(lan)baseline['Strict-Transport-Security']='max-age=31536000';
    for(const [name,value] of Object.entries(baseline))res.setHeader(name,value);
    const ownOrigin=lan?inviteOrigin:'http://'+req.headers.host;
    if((lan ? req.headers.host!==new URL(inviteOrigin).host : !allowedHosts.has(req.headers.host)) || (req.headers.origin && req.headers.origin!==ownOrigin)){
      res.writeHead(403,{'Content-Type':'text/plain; charset=utf-8'});res.end('Bu manzildan kirish mumkin emas.');return;
    }
    const original=new URL(req.url,'http://localhost');
    const module=paths.find(([prefix])=>original.pathname===prefix || original.pathname.startsWith(prefix+'/'));
    let target=nextPort, pathname=original.pathname;
    if(module){
      target=module[1];
      pathname=pathname.slice(module[0].length)||'/';
      if(original.pathname===module[0]){
        res.writeHead(302,{Location:module[0]+'/'+original.search});res.end();return;
      }
    }else if(pathname.startsWith('/board/'))target=classroomPort;
    else if(pathname.startsWith('/api/'))target=pythonPort;
    const creation=target===classroomPort && req.method==='GET' && pathname==='/api/invite' ? 'classroom' :
      target===defensePort && req.method==='POST' && ['/api/rooms','/api/demo'].includes(pathname) ? 'defense' : null;
    if(creation){
      const retry=creationRetry(creation,req.socket.remoteAddress);
      if(retry){
        res.writeHead(429,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Retry-After':retry});
        res.end(JSON.stringify({error:'Xona ochish limiti to‘ldi. Birozdan keyin qayta urinib ko‘ring.'}));return;
      }
    }
    const headers={...req.headers};
    for(const name of ['x-forwarded-for','x-forwarded-host','x-forwarded-proto','forwarded'])delete headers[name];
    if(lan){
      headers['x-forwarded-for']=req.socket.remoteAddress;
      headers['x-forwarded-proto']='https';
      if((target===defensePort && pathname.startsWith('/api/') && !original.searchParams.get('room') && !(pathname==='/api/rooms' && req.method==='POST') && !(pathname==='/api/history' && req.method==='GET'))){
        res.writeHead(403);res.end();return;
      }
    }
    const upstream=request({hostname:'127.0.0.1',port:target,path:pathname+original.search,headers,method:req.method},reply=>{
      for(const name of Object.keys(baseline))delete reply.headers[name.toLowerCase()];
      if(module || pathname.startsWith('/api/') || ['/hisob','/kirish','/royxatdan-otish','/parolni-tiklash','/ish-xonasi'].includes(pathname)){
        res.setHeader('X-Robots-Tag','noindex, nofollow');
      }
      res.writeHead(reply.statusCode,reply.headers);
      reply.pipe(res);
    });
    upstream.on('error',()=>{if(!res.headersSent)res.writeHead(502,{'Content-Type':'text/plain; charset=utf-8'});res.end('Mahalliy xizmatga ulanib bo‘lmadi.');});
    res.on('close',()=>upstream.destroy());
    req.pipe(upstream);
  }
  server=createServer(proxy);
  if(lanAddress){
    lanServer=createSecureServer(classroomTLS(resolve('.saboqchi'),lanAddress),proxy);
    lanServer.on('error',e=>{console.error(e.message);close();});
    lanServer.listen(port+2,lanAddress);
  }
  server.on('error',error=>{console.error(error.message);process.exitCode=1;close();});
  server.listen(port,'127.0.0.1',()=>console.log('SaboqchiHackathon: http://127.0.0.1:'+port+'/'));
}catch(error){console.error(error.message);process.exitCode=1;close();}
