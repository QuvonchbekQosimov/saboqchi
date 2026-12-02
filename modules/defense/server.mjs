import http from 'node:http';
import https from 'node:https';
import { randomUUID } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { dirname, extname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DefenseError, apply, fresh, minutes, publicState, preparePersonalRoom, joinJudge } from './model.mjs';
import { signaling } from './signal.mjs';

const base = dirname(fileURLToPath(import.meta.url));
const publicDirectory = join(base, 'public');
const dataDirectory = process.env.DEFENSE_DATA_DIR ? resolve(process.env.DEFENSE_DATA_DIR) : join(base, 'data');
const statePath = join(dataDirectory, 'session.json');
const assetDirectory = join(dataDirectory, 'assets');
const port = Number(process.env.DEFENSE_PORT || '4181');
const bindAddress = process.env.DEFENSE_HOST || '0.0.0.0';
const tlsPort = Number(process.env.DEFENSE_TLS_PORT || '0');
const tlsKey = process.env.DEFENSE_TLS_KEY;
const tlsCert = process.env.DEFENSE_TLS_CERT;
if (Boolean(tlsKey) !== Boolean(tlsCert) || (tlsPort && !tlsKey)) {
  throw new Error('HTTPS uchun DEFENSE_TLS_KEY va DEFENSE_TLS_CERT birga beriladi.');
}
if (!Number.isInteger(port) || port < 1 || port > 65535 ||
    !Number.isInteger(tlsPort) || tlsPort < 0 || tlsPort > 65535 || tlsPort === port) {
  throw new Error('Himoya serveri portlari noto‘g‘ri.');
}
const assetTypes = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'text/plain']);
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.pdf': 'application/pdf', '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm',
};

mkdirSync(assetDirectory, { recursive: true });
let state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : fresh();
const live = {media:signaling(() => state), get state(){return state;}, set state(value){state=value;}};
const demos = new Map();
const localOperator = req => isOwnAddress(req.socket.remoteAddress) && !req.headers['x-forwarded-for'];
const personalRooms=new Map();
const roomsDir=join(dataDirectory,'rooms');
mkdirSync(roomsDir,{recursive:true});
function roomById(id){
  if(!/^[a-f0-9-]{36}$/.test(id))return;
  if(personalRooms.has(id))return personalRooms.get(id);
  const file=join(roomsDir,id+'.json');
  if(!existsSync(file))return;
  const room={file,state:JSON.parse(readFileSync(file,'utf8')),personal:true};
  if(preparePersonalRoom(room.state))atomicWrite(file,JSON.stringify(room.state));
  room.media=signaling(()=>room.state);
  personalRooms.set(id,room);
  return room;
}
function createPersonal(data){
  const admin={role:'operator'};
  const value=fresh();
  apply(value,{action:'setup',title:data.title,candidate:data.name,institution:''},admin);
  apply(value,{action:'addMember',role:'candidate',name:data.name},admin);

  apply(value,{action:'setPhase',phase:'presentation'},admin);
  preparePersonalRoom(value);
  const id=randomUUID();
  atomicWrite(join(roomsDir,id+'.json'),JSON.stringify(value));
  return {id,candidate:value.members[0].inviteToken};
}
function demoRoom() {
  const now=Date.now();
  for(const [id,demo] of demos)if(now-demo.used>7200000){
    for(const asset of demo.assets)if(existsSync(join(assetDirectory,asset)))unlinkSync(join(assetDirectory,asset));
    demos.delete(id);
  }
  if(demos.size>=30)throw new DefenseError(429,'Sinov xonalari band. Keyinroq urinib ko‘ring.');
  let sample=fresh();
  const actor={role:'operator',memberId:null,name:'Tashkilotchi'};
  const change=payload=>{sample=apply(sample,payload,actor,uploadMaterial);};
  change({action:'setup',title:'Zamonaviy ta’limda raqamli yondashuvlar',candidate:'Sinov himoyachi',institution:'Saboqchi ilmiy kengashi'});
  for(const [role,name] of [['candidate','Sinov himoyachi'],['chair','Kengash raisi'],['opponent','Rasmiy opponent'],['supervisor','Ilmiy rahbar'],['secretary','Ilmiy kotib']]){
    change({action:'addMember',name,role});
  }
  change({action:'addSlide',title:'Tadqiqot maqsadi',content:'Darsdagi faollikni o‘lchash va raqamli mashqlar natijasini baholash.'});
  change({action:'addSlide',title:'Tadqiqot usuli',content:'Ikki guruh natijalari kuzatuv va yakuniy mashqlar orqali solishtiriladi.'});
  change({action:'setPhase',phase:'presentation'});
  const opponent=sample.members.find(member=>member.role==='opponent');
  sample=apply(sample,{action:'ask',text:'Tadqiqot usulining ilmiy yangiligi nimada?'},{role:opponent.role,memberId:opponent.id,name:opponent.name},uploadMaterial);
  const id=randomUUID();
  const host=randomUUID();
  const demo={state:sample,used:now,host,assets:new Set()};
  demo.media=signaling(()=>demo.state);
  demos.set(id,demo);
  return {id,host,candidate:sample.members.find(member=>member.role==='candidate').inviteToken};
}

function atomicWrite(file, data) {
  const temporary = file + '.' + randomUUID() + '.tmp';
  try {
    writeFileSync(temporary, data);
    renameSync(temporary, file);
  } catch (error) {
    if (existsSync(temporary)) unlinkSync(temporary);
    throw error;
  }
}

function json(res, value, status = 200, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(value));
}

async function readJson(req, max = 18 * 1024 * 1024) {
  if (!req.headers['content-type']?.startsWith('application/json')) {
    throw new DefenseError(415, 'JSON ma’lumoti kerak.');
  }
  if (Number(req.headers['content-length']) > max) throw new DefenseError(413, 'Yuborilgan ma’lumot juda katta.');
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= max) chunks.push(chunk);
  }
  if (size > max) throw new DefenseError(413, 'Yuborilgan ma’lumot juda katta.');
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new DefenseError(400, 'JSON ma’lumoti noto‘g‘ri.'); }
}

function loopback(value) {
  return ['localhost', '127.0.0.1', '::1', '[::1]', '::ffff:127.0.0.1'].includes(String(value || '').toLowerCase());
}

function isOwnAddress(remoteAddress = '') {
  const clean = String(remoteAddress).replace(/^::ffff:/i, '');
  if (loopback(remoteAddress) || clean === '127.0.0.1') return true;
  return Object.values(networkInterfaces()).flat().some(ip => ip.address === clean);
}

function lanAddress() {
  return Object.entries(networkInterfaces())
    .flatMap(([name, values]) => values.filter(net => net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254.'))
      .map(net => ({ name, address: net.address })))
    .filter(net => !/vethernet|wsl|docker|virtualbox|vmware|hyper-v|loopback|tunnel|teredo|isatap/i.test(net.name))
    .sort((a, b) => Number(/wi-fi|wlan|ethernet$/i.test(b.name)) - Number(/wi-fi|wlan|ethernet$/i.test(a.name)))[0]?.address;
}

function requestOrigin(req) {
  const forwardedHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
  const host = forwardedHost || req.headers.host || ('127.0.0.1:' + port);
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  const protocol = (forwardedProto === 'http' || forwardedProto === 'https') ? (forwardedProto + ':') : (req.socket.encrypted ? 'https:' : 'http:');
  return new URL(protocol + '//' + host);
}

function invitationOrigin(origin) {
  if (process.env.DEFENSE_INVITE_ORIGIN) return new URL(process.env.DEFENSE_INVITE_ORIGIN).origin;
  if (!loopback(origin.hostname)) return origin.origin;
  if (loopback(bindAddress) || !tlsPort) return origin.origin;
  const lan = lanAddress();
  if (lan) {
    origin.hostname = lan;
    origin.protocol = 'https:';
    origin.port = String(tlsPort);
  }
  return origin.origin;
}

function authenticate(req, room) {
  const roomState=room.state;
  const token = req.headers['x-defense-participant'];
  if (token) {
    const person = roomState.members.find(member => member.inviteToken === token);
    if (!person) throw new DefenseError(401, 'Taklif havolasi eskirgan yoki bekor qilingan.');
    return { role: person.role, memberId: person.id, name: person.name, personal: Boolean(room.personal) };
  }
  if (!room.personal && localOperator(req) && (!room.host || req.headers['x-defense-demo-host']===room.host)) return { role: 'operator', memberId: null, name: 'Tashkilotchi' };
  throw new DefenseError(401, 'Ishtirokchi uchun taklif havolasini oching.');
}

function uploadMaterial(payload) {
  const { data, contentType } = payload;
  if (!assetTypes.has(contentType) || typeof data !== 'string' || data.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(data)) {
    throw new DefenseError(400, 'PDF, PNG, JPG, WebP yoki matn faylini tanlang.');
  }
  const buffer = Buffer.from(data, 'base64');
  if (!buffer.length || buffer.length > 12 * 1024 * 1024) throw new DefenseError(413, 'Fayl hajmi 12 MB dan oshmasligi kerak.');
  const matches = {
    'application/pdf': () => buffer.subarray(0, 5).toString() === '%PDF-',
    'image/png': () => buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
    'image/jpeg': () => buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255,
    'image/webp': () => buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP',
    'text/plain': () => !buffer.includes(0),
  };
  if (!matches[contentType]()) throw new DefenseError(400, 'Fayl tanlangan formatga mos kelmaydi.');
  const assetId = randomUUID();
  const rawName = typeof payload.fileName === 'string' ? payload.fileName.split(/[\\/]/).pop() : 'material';
  const fileName = rawName?.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 160) || 'material';
  atomicWrite(join(assetDirectory, assetId), buffer);
  return { assetId, fileName, contentType };
}

function sendFile(req, res, file, contentType, cache = 'no-cache') {
  let size;
  try {
    const info = statSync(file);
    if (!info.isFile()) throw new Error();
    size = info.size;
  } catch { throw new DefenseError(404, 'Fayl topilmadi.'); }

  const headers = {
    'Content-Type': contentType, 'Content-Length': size, 'Cache-Control': cache, 'Accept-Ranges': 'bytes',
  };
  let bounds;
  const range = req.headers.range;
  if (range) {
    const parts = /^bytes=(\d*)-(\d*)$/.exec(range);
    let from, to;
    if (parts && (parts[1] || parts[2])) {
      from = parts[1] ? Number(parts[1]) : Math.max(0, size - Number(parts[2]));
      to = parts[1] && parts[2] ? Math.min(size - 1, Number(parts[2])) : size - 1;
    }
    if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from >= size || to < from) {
      res.writeHead(416, { 'Content-Range': 'bytes */' + size });
      return res.end();
    }
    bounds = { start: from, end: to };
    headers['Content-Range'] = 'bytes ' + from + '-' + to + '/' + size;
    headers['Content-Length'] = to - from + 1;
  }
  res.writeHead(bounds ? 206 : 200, headers);
  if (req.method === 'HEAD') return res.end();
  const stream = createReadStream(file, bounds);
  res.on('close', () => stream.destroy());
  stream.on('error', () => res.destroy());
  stream.pipe(res);
}

function sendAsset(req, res, id, roomState) {
  const material = [...roomState.slides, ...roomState.documents].find(item => item.assetId === id);
  if (!material) throw new DefenseError(404, 'Material topilmadi.');
  res.setHeader('Content-Disposition', "inline; filename*=UTF-8''" + encodeURIComponent(material.fileName));
  sendFile(req, res, join(assetDirectory, material.assetId), material.contentType, 'private, no-cache');
}

async function handle(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const origin = requestOrigin(req);
  const url = new URL(req.url, origin);
  if (req.method === 'POST' && req.headers.origin && req.headers.origin !== origin.origin) {
    throw new DefenseError(403, 'Manba ruxsati yo‘q.');
  }

  if (url.pathname.startsWith('/api/')) {
    if(url.pathname==='/api/demo' && req.method==='POST'){
      if(!localOperator(req))throw new DefenseError(403,'Sinovni tashkilotchi ochadi.');
      await readJson(req,1024);
      return json(res,demoRoom(),201);
    }
    if(url.pathname==='/api/rooms' && req.method==='POST'){
      const data=await readJson(req,4096);
      return json(res,{...createPersonal(data),inviteOrigin:invitationOrigin(origin)},201);
    }
    const personalId=url.searchParams.get('room');
    const demoId=url.searchParams.get('demo');
    const room=personalId?roomById(personalId):demoId?demos.get(demoId):live;
    if(!room)throw new DefenseError(404,'Sinov xonasi yopilgan. Yangi sinov oching.');
    if(demoId)room.used=Date.now();
    if(room.personal && url.pathname==='/api/join-judge' && req.method==='POST'){
      const data=await readJson(req,2048);
      const next=structuredClone(room.state);
      const member=joinJudge(next,data?.invitation,data?.deviceKey,data?.name);
      if(next.revision!==room.state.revision){
        atomicWrite(room.file,JSON.stringify(next));
        room.state=next;
      }
      return json(res,{participant:member.inviteToken});
    }

    if (/^\/api\/assets\/[a-f\d-]{36}$/.test(url.pathname) && ['GET', 'HEAD'].includes(req.method)) {
      return sendAsset(req, res, url.pathname.split('/').pop(), room.state);
    }
    if (req.method === 'GET' && url.pathname === '/api/state') {
      return json(res, publicState(room.state, authenticate(req,room), invitationOrigin(origin)));
    }
    if (req.method === 'GET' && url.pathname === '/api/export') {
      authenticate(req,room);
      return json(res, minutes(room.state), 200, { 'Content-Disposition': 'attachment; filename="himoya-bayonnomasi.json"' });
    }
    if (req.method === 'POST' && url.pathname === '/api/signal') {
      const data = await readJson(req, 120 * 1024);
      return json(res, room.media.handle(authenticate(req,room), data));
    }
    if (req.method === 'POST' && url.pathname === '/api/action') {
      const data = await readJson(req);
      const actor = authenticate(req,room);
      const next = apply(structuredClone(room.state), data, actor, payload=>{
        const asset=uploadMaterial(payload);
        room.assets?.add(asset.assetId);
        return asset;
      });
      next.revision = room.state.revision + 1;
      if(room.personal)atomicWrite(room.file,JSON.stringify(next));
      else if (!demoId) {
        if (next.result && !room.state.result) {
          const filename = 'minutes-' + next.result.finalizedAt.replace(/[:.]/g, '-') + '.json';
          atomicWrite(join(dataDirectory, filename), JSON.stringify(minutes(next), null, 2));
        }
        atomicWrite(statePath, JSON.stringify(next));
      }
      room.state = next;
      room.media.sweep();
      return json(res, publicState(room.state, actor, invitationOrigin(origin)));
    }
    throw new DefenseError(404, 'Amal topilmadi.');
  }

  if (!['GET', 'HEAD'].includes(req.method)) throw new DefenseError(405, 'Usul qo‘llanmaydi.');
  if (url.pathname === '/favicon.ico') { res.writeHead(204); return res.end(); }
  const pathname = decodeURIComponent(url.pathname);
  const file = resolve(publicDirectory, '.' + (pathname === '/' ? '/index.html' : pathname));
  const internal = relative(publicDirectory, file);
  if (!internal || internal.startsWith('..') || isAbsolute(internal)) throw new DefenseError(404, 'Sahifa topilmadi.');
  return sendFile(req, res, file, types[extname(file).toLowerCase()] || 'application/octet-stream');
}

const serve = (req, res) => {
  handle(req, res).catch(error => {
    if (res.headersSent) return res.destroy();
    if (!(error instanceof DefenseError)) console.error(error);
    return json(res, { error: error instanceof DefenseError ? error.message : 'Himoya holatini o‘qish yoki saqlashda xatolik.' }, error.status || 500);
  });
};

const tlsOptions = tlsKey && { key: readFileSync(tlsKey), cert: readFileSync(tlsCert) };
if (tlsOptions && tlsPort) {
  https.createServer(tlsOptions, serve).listen(tlsPort, bindAddress, () => {
    console.log('Himoya HTTPS: https://localhost:' + tlsPort);
  });
}
const secureMain = tlsOptions && !tlsPort;
const server = secureMain ? https.createServer(tlsOptions, serve) : http.createServer(serve);
server.listen(port, bindAddress, () => {
  console.log('Dissertatsiya himoyasi: ' + (secureMain ? 'https' : 'http') + '://127.0.0.1:' + port);
});
