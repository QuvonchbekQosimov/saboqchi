import { attachClassAI, createClassAI } from './ai-live.mjs';
import { classroomMembers } from './classroom-members.mjs';
import {createLesson} from './lesson-server.mjs';
import {lessonReports} from './lesson-reports.mjs';
import https from 'node:https';
import {classroomTLS} from './classroom-tls.mjs';
import {cameraSignaling} from './camera-signal.mjs';
import http from 'node:http';
import { createReadStream, readFileSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { randomUUID,createHmac,timingSafeEqual,createHash } from 'node:crypto';
import path from 'node:path';

const integrated=process.env.SABOQCHI_INTEGRATED==='1';
const bind=integrated?'127.0.0.1':'0.0.0.0';
const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 4173);
const publicURL=process.env.PUBLIC_ORIGIN ? new URL(process.env.PUBLIC_ORIGIN) : null;
const password=process.env.TEACHER_PASSWORD;
if(publicURL && (publicURL.protocol!=='https:' || !password || password.length<16)) throw Error('PUBLIC_ORIGIN HTTPS va kamida 16 belgili TEACHER_PASSWORD talab qilinadi.');
const teacherSession=randomUUID();
const hash=value=>createHash('sha256').update(value).digest();
const turnURLs=(process.env.TURN_URLS||'').split(',').map(s=>s.trim()).filter(Boolean);
if(publicURL && (!turnURLs.length || !process.env.TURN_SECRET)) console.warn('TURN sozlanmagan: ayrim tarmoqlarda ovoz/video ulanmasligi mumkin.');
function rtcConfig(){
  if(!publicURL)return [];
  const servers=[{urls:process.env.STUN_URL || 'stun:stun.l.google.com:19302'}];
  if(turnURLs.length && process.env.TURN_SECRET){
    const username=Math.floor(Date.now()/1000+3600)+':'+randomUUID();
    servers.push({urls:turnURLs,username,credential:createHmac('sha1',process.env.TURN_SECRET).update(username).digest('base64')});
  }
  return servers;
}
const tlsPort = port+1;
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.mp4':'video/mp4','.woff2':'font/woff2','.woff':'font/woff','.json':'application/json'};
const lanAddress = () => Object.entries(networkInterfaces()).flatMap(([name, entries]) =>
  entries.filter(ip => ip.family === 'IPv4' && !ip.internal && !ip.address.startsWith('169.254.')).map(ip => ({name, address:ip.address}))
).filter(ip => !/vethernet|wsl|docker|virtualbox|vmware|hyper-v|loopback|tunnel|teredo|isatap/i.test(ip.name))
 .sort((a,b) => Number(/wi-fi|wlan|ethernet$/i.test(b.name))-Number(/wi-fi|wlan|ethernet$/i.test(a.name)))[0]?.address;

function parseHostHeader(raw = '') {
  const value = String(raw).split(',')[0].trim();
  if (!value) return { host: '', hostname: '', port: '' };
  try {
    const parsed = new URL('http://' + value);
    return { host: value, hostname: parsed.hostname.toLowerCase(), port: parsed.port };
  } catch {
    return { host: value, hostname: value.toLowerCase(), port: '' };
  }
}

function isOwnAddress(remoteAddress = '') {
  const clean = String(remoteAddress).replace(/^::ffff:/i, '');
  if (['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(remoteAddress) || clean === '127.0.0.1') return true;
  return Object.values(networkInterfaces()).flat().some(ip => ip.address === clean);
}

function isLoopbackHost(hostname) {
  return ['localhost', '127.0.0.1', '::1', '[::1]', '::ffff:127.0.0.1', '0.0.0.0'].includes(hostname);
}

function isPrivateIPv4(hostname) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(hostname);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254);
}

function isLocalHostname(hostname) {
  return !hostname || isLoopbackHost(hostname) || isPrivateIPv4(hostname) || hostname.endsWith('.local');
}

function resolveRequestContext(req) {
  const forwardedHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
  const hostHeader = forwardedHost || String(req.headers.host || '').trim() || ('127.0.0.1:' + port);
  const { host, hostname, port: hostPort } = parseHostHeader(hostHeader);
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  const proto = (forwardedProto === 'http' || forwardedProto === 'https') ? forwardedProto : (req.socket.encrypted ? 'https' : 'http');
  const forwardedFor = String(req.headers['x-forwarded-for'] || '').trim();
  const hasProxyGlobalHint = Boolean(forwardedHost && !isLocalHostname(hostname));
  const isLocalHost = isLocalHostname(hostname);
  const isGlobal = Boolean(
    !isLocalHost ||
    hasProxyGlobalHint ||
    (publicURL && (hostname === publicURL.hostname.toLowerCase() || forwardedFor))
  );
  const origin = `${isGlobal && !forwardedProto && !req.socket.encrypted ? 'https' : proto}://${host}`;
  return { host, hostname, hostPort, proto, origin, isLocalHost, isGlobal, forwardedProto, forwardedFor };
}
const json = (res,status,data) => {
  res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});
  res.end(JSON.stringify(data));
};
const reports=lessonReports(process.env.SABOQCHI_REPORT_DB || path.resolve(root,'../../.saboqchi/classroom-reports.sqlite'),json);
const rooms=new Map();
const restorePath=process.env.SABOQCHI_RESTORE_LESSON;
let initial=restorePath?JSON.parse(readFileSync(restorePath,'utf8')):undefined;

function openRoom(owner, saved) {
  const room=saved?.room || randomUUID();
  if(rooms.has(room))return rooms.get(room);
  const students=new Map(saved?.state.students);
  const roster=()=>[...students.values()].filter(s=>Date.now()-s.lastSeen<90000).map(({id,name})=>({id,name}));
  const entry={room,students,roster};
  entry.lesson=createLesson(room,students,json,()=>{
    rooms.delete(room);
    entry.ai.close();
    entry.signal.close();
  },key=>{entry.ai.revoke(key);entry.signal.remove(key);},roster,saved?.state,
  activity=>reports.save(room,entry.lesson.teacher,students,activity,owner),
  state=>reports.checkpoint(room,owner,state),id=>entry.ai.removePersona(id),
  state=>reports.checkpointAI(room,state),()=>entry.ai.topicChanged());
  entry.signal=cameraSignaling(room,students,json,entry.lesson.teacher);
  entry.ai=createClassAI(entry);
  entry.lesson.checkpoint();
  rooms.set(room,entry);
  return entry;
}

const newRoomWindows=new Map();
function reserveNewRoom(address){
  const now=Date.now();
  for(const [key,window] of newRoomWindows)if(window.end<=now)newRoomWindows.delete(key);
  const counters=[['address:'+address,20],['total',180]].map(([key,limit])=>({key,limit,window:newRoomWindows.get(key)||{count:0,end:now+600000}}));
  const retryAt=Math.max(0,...counters.filter(({window,limit})=>window.count>=limit).map(({window})=>window.end));
  if(retryAt)throw Object.assign(new Error('Yangi xona ochish limiti to‘ldi.'),{retryAfter:Math.ceil((retryAt-now)/1000)});
  for(const {key,window} of counters){window.count++;newRoomWindows.set(key,window);}
}

function ownerRoom(owner,address) {
  const existing=reports.byOwner(owner);
  if(existing)return openRoom(owner,existing);
  const legacy=owner==='local' && initial ? {room:initial.room,state:initial} : undefined;
  if(legacy)initial=undefined;
  else if(address)reserveNewRoom(address);
  return openRoom(owner,legacy);
}

async function accountOwner(req) {
  if(!integrated || !req.headers.cookie?.split(/; */).some(cookie=>cookie.startsWith('saboqchi_account=')))return null;
  const result=await fetch(new URL('/api/auth/session',process.env.SABOQCHI_INTERNAL_BACKEND || 'http://127.0.0.1:8051'),{
    headers:{Cookie:req.headers.cookie},signal:AbortSignal.timeout(4000)});
  if(!result.ok)throw Error('Hisob xizmatiga ulanib bo‘lmadi.');
  const {account}=await result.json();
  return account?.id ? 'account:'+account.id : null;
}

const handler=async (req,res) => {
  try {
    const ctx = resolveRequestContext(req);
    const url = new URL(req.url, ctx.origin);
    if(integrated && url.pathname.startsWith('/laboratoriyalar/sinf/'))url.pathname=url.pathname.slice('/laboratoriyalar/sinf'.length);
    if((publicURL || password) && url.pathname==='/api/teacher-login' && req.method==='POST'){
      const expectedOrigin = publicURL && ctx.isGlobal ? publicURL.origin : ctx.origin;
      if((req.headers.origin && req.headers.origin!==expectedOrigin && req.headers.origin!==ctx.origin) || req.headers['content-type']!=='application/json')return json(res,403,{error:'Ruxsat yo‘q.'});
      let body='';for await(const chunk of req){body+=chunk;if(body.length>2048)return json(res,413,{});}
      const supplied=JSON.parse(body)?.password;
      if(!password || typeof supplied!=='string'||!timingSafeEqual(hash(password),hash(supplied))) return json(res,403,{error:'Parol noto‘g‘ri.'});
      const cookieFlags = (ctx.proto === 'https' || publicURL) ? ' Path=/; Secure; HttpOnly; SameSite=Strict' : ' Path=/; HttpOnly; SameSite=Strict';
      const cookieName = (ctx.proto === 'https' || publicURL) ? '__Host-class-teacher=' : 'class-teacher=';
      res.setHeader('Set-Cookie', cookieName + teacherSession + ';' + cookieFlags);
      return json(res,200,{ok:true});
    }
    const roomId=url.searchParams.get('room');
    const record=roomId && !rooms.has(roomId) ? reports.byRoom(roomId) : null;
    const entry=rooms.get(roomId) || (record && openRoom(record.owner,record));
    if(url.pathname==='/api/ice' && req.method==='GET'){
      if(!entry)return json(res,403,{});
      return json(res,200,{iceServers:(ctx.isGlobal || publicURL) ? rtcConfig() : []});
    }
    if(url.pathname==='/api/report')return await reports.handle(req,res,url,await accountOwner(req));
    if(url.pathname==='/api/history' && req.method==='GET'){
      const owner=await accountOwner(req);
      return owner?json(res,200,{reports:reports.history(owner)}):json(res,401,{error:'O‘tgan darslarni ko‘rish uchun hisobingizga kiring.'});
    }
    if (['/api/lesson','/api/events','/api/camera','/api/students'].includes(url.pathname)) {
      if(!entry && url.pathname==='/api/camera' && req.method==='POST')return json(res,200,{closed:true});
      if(!entry)return json(res,410,{error:'Dars yakunlangan yoki havola eskirgan.'});
      if(url.pathname==='/api/camera')return await entry.signal(req,res,url);
      if(url.pathname==='/api/students')return await classroomMembers(req,res,url,{
        ...entry,currentRoom:()=>rooms.has(roomId)?roomId:null,json});
      return await entry.lesson.handle(req,res,url);
    }
    if (!publicURL && !ctx.isGlobal && url.pathname === '/classroom-ca.cer') {
      res.writeHead(200,{'Content-Type':'application/x-x509-ca-cert','Content-Disposition':'attachment; filename="saboqchi-ca.cer"'});
      return createReadStream(path.join(root,'.local-tls','classroom-ca.cer')).pipe(res);
    }
    if (!publicURL && !ctx.isGlobal && !req.socket.encrypted && !ctx.forwardedProto && url.searchParams.has('join') && !isLoopbackHost(ctx.hostname)) {
      const lan = lanAddress();
      if (lan) return res.writeHead(302,{Location:'https://'+lan+':'+tlsPort+url.pathname+url.search}).end();
    }
    if (url.pathname === '/api/invite' && req.method === 'GET') {
      const remoteLocal = isOwnAddress(req.socket.remoteAddress) && !ctx.forwardedFor;
      if(integrated){
        const owner=await accountOwner(req);
        if(!owner && !remoteLocal)return json(res,401,{error:'Jonli dars ochish uchun hisobingizga kiring.'});
        const {room:classroom,lesson}=ownerRoom(owner || 'local',ctx.forwardedFor || req.socket.remoteAddress);
        const link=new URL('/laboratoriyalar/sinf/students.html?join='+classroom,process.env.SABOQCHI_INVITE_ORIGIN||ctx.origin).href;
        return json(res,200,{room:classroom,teacher:lesson.teacher,reader:lesson.reader,scope:process.env.SABOQCHI_INVITE_ORIGIN?'lan':'local',origin:ctx.origin,link,accountOwned:Boolean(owner)});
      }

      const cookies = (req.headers.cookie || '').split(/;\s*/);
      const hasTeacherCookie = cookies.includes('__Host-class-teacher=' + teacherSession) || cookies.includes('class-teacher=' + teacherSession);
      if(ctx.isGlobal){
        if(password && !hasTeacherCookie)return json(res,401,{error:'Ustoz sifatida kiring.'});
        if(!password && !remoteLocal)return json(res,403,{error:'Taklifni o‘qituvchi yaratadi.'});
        const {room:classroom,lesson}=ownerRoom('local');
        const baseOrigin = (publicURL && !ctx.isLocalHost) ? publicURL.origin : (publicURL && ctx.forwardedFor ? publicURL.origin : ctx.origin);
        return json(res,200,{room:classroom,teacher:lesson.teacher,reader:lesson.reader,scope:'global',origin:baseOrigin,link:new URL('/students.html?join='+classroom,baseOrigin).href});
      }
      if (!remoteLocal) return json(res,403,{error:'Taklifni o‘qituvchi yaratadi.'});
      const lan=lanAddress();
      if(lan && lan!==tlsAddress && secureServer){
        secureServer.setSecureContext(classroomTLS(root,lan));tlsAddress=lan;
      }
      const {room:classroom,lesson}=ownerRoom('local');
      const primaryOrigin = isLoopbackHost(ctx.hostname)
        ? ctx.origin
        : (req.socket.encrypted ? ctx.origin : ('https://' + (lan || ctx.hostname) + ':' + tlsPort));
      const lanLink = lan ? ('https://' + lan + ':' + tlsPort + '/students.html?join=' + classroom) : undefined;
      const primaryLink = primaryOrigin + '/students.html?join=' + classroom;
      return json(res,200,{room:classroom,teacher:lesson.teacher,reader:lesson.reader,scope:'local',origin:primaryOrigin,link:primaryLink,...(lanLink && lanLink!==primaryLink?{lanLink}:{})});
    }
    if (url.pathname === '/favicon.ico') return res.writeHead(204).end();
    const rawPath=decodeURIComponent(url.pathname);
    const file=(rawPath==='/'||rawPath==='/index.html')?'students.html':decodeURIComponent(url.pathname.slice(1));
    if (!['GET','HEAD'].includes(req.method) || file.includes('..') || (!/^board\/[a-zA-Z0-9_./-]+$/.test(file) && !/^(closed\.html|students\.html|classroom\.(js|css)|classroom-ui\.css|camera\.js|report\.(?:js|css)|lesson\.js|ai-(?:class|capture|video)\.js|media\/(?:img\/)?[\w.-]+\.(mp4|png|jpg|svg))$/.test(file))) return res.writeHead(404).end();
    const filename=path.join(root,file);
    const {size}=await stat(filename);
    let start=0,end=size-1,status=200;
    const headers={'Content-Type':types[path.extname(file)],'Accept-Ranges':'bytes',
      'Cache-Control':/^(students|closed)\.html$/.test(file)?'no-store':'no-cache'};
    if (req.headers.range) {
      const m=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
      start=m?Number(m[1]):size;
      end=m?.[2]?Math.min(Number(m[2]),end):end;
      if(start>end || start>=size) return res.writeHead(416,{'Content-Range':'bytes */'+size}).end();
      status=206; headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
    }
    res.writeHead(status,{...headers,'Content-Length':end-start+1});
    if(req.method==='HEAD') return res.end();
    const stream=createReadStream(filename,{start,end});
    res.on('close',()=>stream.destroy());
    stream.on('error',()=>res.destroy()).pipe(res);
  } catch(error) {
    if(res.headersSent)return res.destroy();
    if(error.code==='ENOENT')return res.writeHead(404).end();
    if(error.retryAfter){res.setHeader('Retry-After',String(error.retryAfter));return json(res,429,{error:error.message});}
    return json(res,503,{error:'Sinf ma’lumotini o‘qish yoki saqlashda xatolik. Qayta urinib ko‘ring.'});
  }
}; 
let tlsAddress=lanAddress() || '127.0.0.1';
const secureServer=(publicURL||integrated)?null:https.createServer(classroomTLS(root,tlsAddress),handler);
const localServer=http.createServer(handler);
const findOpenRoom=room=>rooms.get(room);
const requestOrigin=req=>resolveRequestContext(req).origin;
attachClassAI(localServer,findOpenRoom,requestOrigin);
if(secureServer)attachClassAI(secureServer,findOpenRoom,requestOrigin);
secureServer?.listen(tlsPort,'0.0.0.0');
localServer.listen(port,bind,()=>console.log('Sinf: http://127.0.0.1:'+port+'/students.html'));
