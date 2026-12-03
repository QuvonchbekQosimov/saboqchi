import { spawn } from 'node:child_process';
import { createServer, request } from 'node:http';
import { createServer as createSecureServer } from 'node:https';
import { accountFor } from '../modules/account-session.mjs';
import { classroomTLS } from '../modules/classroom/classroom-tls.mjs';
import { createRequire } from 'node:module';
import { createReadStream, existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const root=fileURLToPath(new URL('../',import.meta.url));

export async function startSaboqchi(mode='start', options=[]){
const dev=mode==='dev';
const port=Number(process.env.HACKATHON_PORT || 3050);
if(!Number.isInteger(port) || port<1 || port>60534)throw Error('Mahalliy server porti 1–60534 oralig‘ida bo‘lishi kerak.');
const offset=port-3050;
const classroomPort=4435+offset, defensePort=4437+offset, nextPort=3051+offset, pythonPort=8051+offset;
const accountsOrigin='http://127.0.0.1:'+pythonPort;
const bundledPython=resolve(root,process.platform==='win32'?'.venv/Scripts/python.exe':'.venv/bin/python');
const python=process.env.SABOQCHI_PYTHON || (existsSync(bundledPython)?bundledPython:'python');
const require=createRequire(import.meta.url);
const children=[];
let closing=false;
let server,lanServer;
const lanOverride=process.env.SABOQCHI_LAN_ADDRESS;
const lanAddress=lanOverride ?? (port===3050 ? classroomAddress() : undefined);
const classroomOnlyLAN=!lanOverride && Boolean(lanAddress);
const lanCA=resolve(root,'.saboqchi/.local-tls/classroom-ca.cer');
const inviteOrigin=lanAddress?'https://'+lanAddress+':'+(port+2):'';
const createWindows=new Map();
const securityPolicy=[
  "default-src 'self'", "base-uri 'self'", "object-src 'none'", "frame-ancestors 'self'",
  "form-action 'self'", "script-src 'self' 'unsafe-inline' " + (dev?"'unsafe-eval'":"'wasm-unsafe-eval'"),
  "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self' data:",
  "connect-src 'self' https://generativelanguage.googleapis.com wss://generativelanguage.googleapis.com"+(dev?` ws://127.0.0.1:${port} ws://localhost:${port}`+(lanAddress?` wss://${lanAddress}:${port+2}`:''):''),
  "media-src 'self' blob:", "worker-src 'self' blob:", "frame-src 'self' blob:",
].join('; ');

function classroomAddress() {
  const candidates=Object.entries(networkInterfaces()).filter(([name])=>!/(virtual|vethernet|wsl|vpn|loopback|tun|tap|docker|hyper-v|virtualbox|vmware)/i.test(name));
  candidates.sort(([a],[b])=>Number(/wi-fi|wireless|wlan|ethernet/i.test(b))-Number(/wi-fi|wireless|wlan|ethernet/i.test(a)));
  return candidates.flatMap(([,list])=>list || []).find(({family,internal,address})=>
    family==='IPv4' && !internal && /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(address))?.address;
}

function defenseCreationRetry(address) {
  const now=Date.now();
  for(const [key,entry] of createWindows)if(entry.until<=now)createWindows.delete(key);
  const windows=[['defense:'+address,8],['defense',70]];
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
process.on('SIGINT',close);process.on('SIGTERM',close);
try{
  run(python,['-m','uvicorn','backend.app.main:app','--host','127.0.0.1','--port',String(pythonPort)],root);
  run(process.execPath,['local-server.mjs'],resolve(root,'modules/classroom'),{PORT:String(classroomPort),SABOQCHI_INTEGRATED:'1',SABOQCHI_INTERNAL_BACKEND:'http://127.0.0.1:'+pythonPort,SABOQCHI_INVITE_ORIGIN:inviteOrigin,PUBLIC_ORIGIN:''});
  run(process.execPath,['server.mjs'],resolve(root,'modules/defense'),{DEFENSE_HOST:'127.0.0.1',DEFENSE_PORT:String(defensePort),DEFENSE_INVITE_ORIGIN:inviteOrigin,SABOQCHI_INTERNAL_BACKEND:'http://127.0.0.1:'+pythonPort,DEFENSE_TLS_PORT:'0',DEFENSE_TLS_CERT:'',DEFENSE_TLS_KEY:''});
  run(process.execPath,[require.resolve('next/dist/bin/next'),mode,'--hostname','127.0.0.1','--port',String(nextPort),...options],resolve(root,'frontend'),{SABOQCHI_BACKEND_ORIGIN:accountsOrigin});
  await Promise.all([ready('/api/health',pythonPort),ready('/students.html',classroomPort),ready('/',defensePort),ready('/',nextPort)]);
  const paths=[
    ['/laboratoriyalar/sinf',classroomPort],
    ['/laboratoriyalar/himoya',defensePort],
  ];
  const allowedHosts=new Set(['127.0.0.1:'+port,'localhost:'+port]);
  async function proxy(req,res){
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
    if((req.method==='GET' || req.method==='HEAD') && original.pathname==='/laboratoriyalar/sinf/classroom-ca.cer' && lanAddress && existsSync(lanCA)){
      res.writeHead(200,{'Content-Type':'application/x-x509-ca-cert','Content-Disposition':'attachment; filename="saboqchi-ca.cer"','Cache-Control':'no-store'});
      if(req.method==='HEAD')return res.end();
      return createReadStream(lanCA).on('error',()=>res.destroy()).pipe(res);
    }
    if(lan && classroomOnlyLAN && !/^\/(?:laboratoriyalar\/sinf(?:\/|$)|board\/|dizayn\/|_next\/|api\/auth\/|(?:login|kirish|royxatdan-otish|parolni-tiklash|hisob)\/?$|favicon\.ico$)/.test(original.pathname)){
      res.writeHead(404);res.end();return;
    }
    const module=paths.find(([prefix])=>original.pathname===prefix || original.pathname.startsWith(prefix+'/'));
    let pagePath;
    try{pagePath=decodeURIComponent(original.pathname);}catch{res.writeHead(400);return res.end();}
    const memberPage=module && /^(?:\/|\/(?:index|students|closed)\.html)?$/.test(pagePath.slice(module[0].length));
    if(memberPage || pagePath==='/board/index.html' || pagePath==='/board/'){
      try{
        if(!await accountFor(req,accountsOrigin)){
          const next=pagePath+original.search;
          res.writeHead(307,{Location:'/login?'+new URLSearchParams({next}),'Cache-Control':'no-store'});
          return res.end();
        }
      }catch(error){
        res.writeHead(503,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'});
        return res.end(error.message);
      }
    }
    let target=nextPort, pathname=original.pathname;
    if(module){
      target=module[1];
      pathname=pathname.slice(module[0].length)||'/';
      if(original.pathname===module[0]){
        res.writeHead(302,{Location:module[0]+'/'+original.search});res.end();return;
      }
    }else if(pathname.startsWith('/board/'))target=classroomPort;
    else if(pathname.startsWith('/api/'))target=pythonPort;
    if(target===defensePort && req.method==='POST' && ['/api/rooms','/api/demo'].includes(pathname)){
      try{
        if(!await accountFor(req,accountsOrigin)){
          res.writeHead(401,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
          return res.end(JSON.stringify({error:'Davom etish uchun hisobingizga kiring.',code:'account-required'}));
        }
      }catch(error){
        res.writeHead(503,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
        return res.end(JSON.stringify({error:error.message}));
      }
      const retry=defenseCreationRetry(req.socket.remoteAddress);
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
      if(module || pathname.startsWith('/api/') || ['/hisob','/login','/kirish','/royxatdan-otish','/parolni-tiklash','/ish-xonasi'].includes(pathname)){
        res.setHeader('X-Robots-Tag','noindex, nofollow');
      }
      res.writeHead(reply.statusCode,reply.headers);
      reply.pipe(res);
    });
    upstream.on('error',()=>{if(!res.headersSent)res.writeHead(502,{'Content-Type':'text/plain; charset=utf-8'});res.end('Mahalliy xizmatga ulanib bo‘lmadi.');});
    res.on('close',()=>upstream.destroy());
    req.pipe(upstream);
  }
  const upgrade=(req,socket,head)=>{
    const lan=Boolean(req.socket.encrypted);
    const ownOrigin=lan?inviteOrigin:'http://'+req.headers.host;
    if((lan ? req.headers.host!==new URL(inviteOrigin).host : !allowedHosts.has(req.headers.host)) || req.headers.origin!==ownOrigin){
      socket.destroy();return;
    }
    const url=new URL(req.url,'http://localhost');
    const classroom=url.pathname==='/laboratoriyalar/sinf/api/ai-live';
    const hotReload=dev && url.pathname==='/_next/hmr';
    if(!classroom && !hotReload){socket.destroy();return;}
    const headers={...req.headers};
    for(const name of ['x-forwarded-for','x-forwarded-host','x-forwarded-proto','forwarded'])delete headers[name];
    if(lan)headers['x-forwarded-proto']='https';
    const upstream=request({hostname:'127.0.0.1',port:classroom?classroomPort:nextPort,path:(classroom?'/api/ai-live':url.pathname)+url.search,headers});
    upstream.setTimeout(5000,()=>upstream.destroy());
    socket.on('error',()=>upstream.destroy());
    socket.on('close',()=>upstream.destroy());
    upstream.on('error',()=>socket.destroy());
    upstream.on('response',response=>{
      response.resume();
      if(!socket.destroyed)socket.end('HTTP/1.1 '+(response.statusCode===401?'401 Unauthorized':'503 Service Unavailable')+'\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
    });
    upstream.on('upgrade',(response,peer,buffer)=>{
      peer.setTimeout(0);
      peer.on('error',()=>socket.destroy());
      peer.on('close',()=>socket.destroy());
      socket.on('close',()=>peer.destroy());
      socket.write('HTTP/1.1 101 Switching Protocols\r\n'+
        Object.entries(response.headers).map(([key,value])=>key+': '+value+'\r\n').join('')+'\r\n');
      if(buffer.length)socket.write(buffer);
      if(head.length)peer.write(head);
      peer.pipe(socket).pipe(peer);
    });
    upstream.end();
  };
  server=createServer(proxy);
  server.on('upgrade',upgrade);
  if(lanAddress){
    lanServer=createSecureServer(classroomTLS(resolve(root,'.saboqchi'),lanAddress),proxy);
    lanServer.on('upgrade',upgrade);
    lanServer.on('error',e=>{console.error(e.message);close();});
    lanServer.listen(port+2,lanAddress,()=>console.log('Sinf uchun mahalliy tarmoq: '+inviteOrigin+'/laboratoriyalar/sinf/'));
  }
  server.on('error',error=>{console.error(error.message);process.exitCode=1;close();});
  server.listen(port,'127.0.0.1',()=>console.log('SaboqchiHackathon: http://127.0.0.1:'+port+'/'));
}catch(error){console.error(error.message);process.exitCode=1;close();}
}

if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url)await startSaboqchi();
