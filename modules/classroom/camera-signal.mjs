import {randomUUID} from 'node:crypto';

export function cameraSignaling(room, students, json, teacher) {
  const peers = new Map();
  let closed=false;
  function removePeer(id){
    peers.delete(id);
    for(const peer of peers.values())peer.queue=peer.queue.filter(message=>message.from!==id);
  }
  const sweep = setInterval(() => {
    for (const [id,p] of peers) if (Date.now()-p.last>30000) removePeer(id);
  },10000);
  sweep.unref();
  const handle=async (req,res,url) => {
    if(url.searchParams.get('room')!==room)return json(res,410,{});
    if(closed)return json(res,200,{closed:true});
    if (req.method!=='POST' || req.headers['content-type']!=='application/json') return json(res,403,{});
    let body='';
    for await (const chunk of req) {
      body+=chunk;
      if(body.length>65536) return json(res,413,{});
    }
    let msg;
    try { msg=JSON.parse(body); } catch { return json(res,400,{}); }
    if(closed)return json(res,200,{closed:true});
    if(!msg || typeof msg!=='object')return json(res,400,{});
    if (msg.action==='register') {
      const student=students.get(msg.key);
      if (!student && (msg.key || msg.teacher !== teacher)) return json(res,403,{});
      const instance=typeof msg.instance==='string' && /^[a-f0-9-]{36}$/.test(msg.instance)?msg.instance:undefined;
      if(instance){
        const previous=[...peers].find(([,peer])=>peer.instance===instance && peer.key===msg.key);
        if(previous){
          previous[1].last=Date.now();
          return json(res,200,{id:previous[0],secret:previous[1].secret});
        }
      }
      const id=randomUUID(), secret=randomUUID();
      peers.set(id,{secret,key:msg.key,instance,student:student?.id || "teacher",last:Date.now(),queue:[]});
      return json(res,200,{id,secret});
    }
    const peer=peers.get(msg.id);
    if (!peer || peer.secret!==msg.secret) return json(res,401,{});
    peer.last=Date.now();
    const member=students.get(peer.key);
    if (member) member.lastSeen=peer.last;
    if (msg.action==='poll') return json(res,200,{others:[...peers.keys()].filter(id=>id!==msg.id),messages:peer.queue.splice(0)});
    if (msg.action==='leave') {
      removePeer(msg.id);
      if(member && ![...peers.values()].some(p=>p.key===peer.key)) member.lastSeen=0;
      return json(res,200,{});
    }
    if(msg.action!=='send' || !['offer','answer','off'].includes(msg.type) || msg.to===msg.id ||
      (msg.type!=='off' && (typeof msg.sdp!=='string' || msg.sdp.length>60000)) ||
      (msg.call!==undefined && (typeof msg.call!=='string' || msg.call.length>40)))return json(res,400,{});
    const dest=peers.get(msg.to);
    if(!dest)return json(res,200,{delivered:false});
    dest.queue=dest.queue.filter(event=>event.from!==msg.id || event.type!==msg.type &&
      !([event.type,msg.type].includes('off') && [event.type,msg.type].includes('offer')));
    dest.queue.push({from:msg.id,student:peer.student,type:msg.type,sdp:msg.sdp,call:msg.call});
    if(dest.queue.length>120)dest.queue.shift();
    return json(res,200,{delivered:true});
  };
  handle.remove=key=>{for(const [id,p] of peers)if(p.key===key)removePeer(id);};
  handle.close=()=>{closed=true;clearInterval(sweep);peers.clear();};
  return handle;
}
