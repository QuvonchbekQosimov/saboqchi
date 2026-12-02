import { randomUUID } from 'node:crypto';
import { DefenseError } from './model.mjs';

export function signaling(getState) {
  const peers = new Map();
  const lifetime = 20000;
  function remove(id) {
    peers.delete(id);
    for (const peer of peers.values()) peer.messages = peer.messages.filter(message => message.from !== id);
  }
  function sweep() {
    const state = getState();
    for (const [id, peer] of peers) {
      const member = state.members.find(person => person.id === peer.memberId);
      if (Date.now() - peer.lastSeen > lifetime ||
          (peer.memberId && !member) ||
          (state.phase === 'voting' && member?.role === 'candidate')) remove(id);
    }
  }
  return {
    sweep,
    handle(actor, payload) {
      sweep();
      if (getState().phase === 'voting' && actor.role === 'candidate') {
        if(payload?.action==='poll' || (payload?.action==='register' && payload.waitForPhase===true))return {others:[],messages:[],suspended:true};
        if(payload?.action==='leave')return {ok:true};
        throw new DefenseError(403, 'Yopiq muhokama tugaguncha himoyachi kutish xonasida.');
      }
      if (payload?.action === 'register') {
        const id = randomUUID(), secret = randomUUID();
        peers.set(id, {
          id, secret, memberId: actor.memberId, name: actor.name, role: actor.role, lastSeen: Date.now(), messages: [],
        });
        return { id, secret };
      }
      const peer = peers.get(payload?.id);
      if (!peer || peer.memberId !== actor.memberId || peer.secret !== payload.secret) {
        throw new DefenseError(401, 'Kamera ulanishini yangilang.');
      }
      peer.lastSeen = Date.now();
      if (payload.action === 'poll') {
        return {
          others: [...peers.values()].filter(person => person.id !== peer.id)
            .map(({ id, memberId, name, role }) => ({ id, memberId, name, role })),
          messages: peer.messages.splice(0),
        };
      }
      if (payload.action === 'leave') {
        remove(peer.id);
        return { ok: true };
      }
      if (payload.action === 'send' && ['offer', 'answer', 'off'].includes(payload.type)) {
        const remote = peers.get(payload.to);
        if (remote) {
          if (payload.type !== 'off' && (typeof payload.sdp !== 'string' || payload.sdp.length > 80000)) {
            throw new DefenseError(400, 'Kamera ulanish ma’lumoti noto‘g‘ri.');
          }
          remote.messages.push({
            from: peer.id, memberId: peer.memberId, name: actor.name, role: actor.role, type: payload.type, sdp: payload.sdp,
          });
          if (remote.messages.length > 48) remote.messages.shift();
        }
        return { ok: true };
      }
      throw new DefenseError(400, 'Kamera amali topilmadi.');
    },
  };
}
