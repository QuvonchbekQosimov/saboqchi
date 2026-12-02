'use strict';
window.defenseMedia = (() => {
  const incoming = new Map();
  const outgoing = new Map();
  const streams = new Map();
  const remoteStates = new Map();
  let credentials = null;
  let localCam = null;
  let localMic = null;
  let pollTimer = null;
  let allowed = true;
  let polling = false;
  let active = true;

  function myMemberKey() {
    const st = window.DfUI?.state?.();
    if (!st?.viewer) return null;
    return st.viewer.memberId || (st.viewer.role === 'operator' ? 'operator' : null);
  }

  function mediaSummary() {
    const live = new Set();
    const states = {};
    const me = myMemberKey();
    if (me && (localCam || localMic)) {
      live.add(me);
      states[me] = { video: Boolean(localCam), audio: Boolean(localMic) };
    }
    for (const [key, item] of remoteStates) {
      if (item.video || item.audio) live.add(key);
      states[key] = { ...item };
    }
    window.DfUI?.updateMedia?.({
      camera: Boolean(localCam),
      microphone: Boolean(localMic),
      liveIds: [...live],
      memberMedia: states,
    });
  }

  function paint() {
    const preview = document.getElementById('preview');
    const previewVideo = document.getElementById('preview-video');
    if (preview && previewVideo) {
      preview.hidden = !localCam || !allowed;
      if (previewVideo.srcObject !== localCam) {
        previewVideo.srcObject = localCam || null;
        if (localCam) previewVideo.play().catch(() => {});
      }
    }
    const me = myMemberKey();
    for (const tile of document.querySelectorAll('[data-member]')) {
      const id = tile.dataset.member;
      const video = tile.querySelector('.live-feed');
      if (!video) continue;
      const stream = (id === me && localCam) ? localCam : streams.get(id) || null;
      const hasVideo = Boolean(stream && stream.getVideoTracks().length);
      tile.dataset.video = String(hasVideo);
      if (video.srcObject !== stream) {
        video.srcObject = stream;
      }
      video.hidden = !hasVideo;
      const sample=tile.querySelector('.sample-feed');
      if(sample){sample.hidden=hasVideo;if(hasVideo)sample.pause();else if(sample.paused)sample.play().catch(()=>{});}
      if (hasVideo) video.play().catch(() => {});
    }
  }

  function dropPeer(map, peerId) {
    const entry = map.get(peerId);
    if (!entry) return;
    map.delete(peerId);
    if (entry.memberKey && streams.get(entry.memberKey) === entry.stream) {
      streams.delete(entry.memberKey);
      remoteStates.delete(entry.memberKey);
      paint();
      mediaSummary();
    }
    clearTimeout(entry.watchdog);
    entry.audio?.remove();
    try { entry.pc.close(); } catch {}
  }

  function createPeer(map, peerId, memberKey) {
    dropPeer(map, peerId);
    const pc = new RTCPeerConnection({ iceServers: [] });
    const entry = { pc, memberKey, tracks: {}, enabled: { video: false, audio: false } };
    map.set(peerId, entry);
    pc.onconnectionstatechange = () => {
      if (map.get(peerId) !== entry) return;
      if (pc.connectionState === 'connected') clearTimeout(entry.watchdog);
      if (pc.connectionState === 'failed') dropPeer(map, peerId);
      if (pc.connectionState === 'disconnected') {
        clearTimeout(entry.watchdog);
        entry.watchdog = setTimeout(() => {
          if (map.get(peerId) === entry && pc.connectionState !== 'connected') dropPeer(map, peerId);
        }, 6500);
      }
    };
    entry.watchdog = setTimeout(() => {
      if (map.get(peerId) === entry && pc.connectionState !== 'connected') dropPeer(map, peerId);
    }, 15000);
    return entry;
  }

  async function gatherSdp(pc, desc) {
    await pc.setLocalDescription(desc);
    if (pc.iceGatheringState !== 'complete') {
      await new Promise(resolve => {
        const finish = () => {
          clearTimeout(timer);
          pc.removeEventListener('icegatheringstatechange', check);
          resolve();
        };
        const check = () => { if (pc.iceGatheringState === 'complete') finish(); };
        const timer = setTimeout(finish, 2500);
        pc.addEventListener('icegatheringstatechange', check);
        check();
      });
    }
    return pc.localDescription.sdp;
  }

  async function syncOutgoing(peerId, entry) {
    if (!entry.senders || entry.channel?.readyState !== 'open') return;
    try {
      await Promise.all([
        entry.senders.audio.replaceTrack(localMic?.getAudioTracks()[0] || null),
        entry.senders.video.replaceTrack(localCam?.getVideoTracks()[0] || null),
      ]);
      if (entry.channel.readyState === 'open') {
        entry.channel.send(JSON.stringify({ video: Boolean(localCam), audio: Boolean(localMic) }));
      }
    } catch {
      if (outgoing.get(peerId) === entry) dropPeer(outgoing, peerId);
    }
  }

  function refreshAllOutgoing() {
    for (const [peerId, entry] of outgoing) void syncOutgoing(peerId, entry);
    mediaSummary();
  }

  async function sendSignal(action, payload = {}, keepalive = false) {
    return window.DfUI.request('/laboratoriyalar/himoya/api/signal', { action, ...payload }, keepalive);
  }

  async function sendOffer(peerId) {
    const entry = createPeer(outgoing, peerId, null);
    const pc = entry.pc;
    try {
      entry.senders = {};
      for (const kind of ['audio', 'video']) {
        const track = (kind === 'audio' ? localMic : localCam)?.getTracks()[0] || null;
        const transceiver = pc.addTransceiver(track || kind, { direction: 'sendonly' });
        entry.senders[kind] = transceiver.sender;
      }
      entry.channel = pc.createDataChannel('defense-media');
      entry.channel.onopen = () => syncOutgoing(peerId, entry);
      entry.channel.onmessage = event => {
        if (event.data === 'ready') void syncOutgoing(peerId, entry);
      };
      const sdp = await gatherSdp(pc, await pc.createOffer());
      if (outgoing.get(peerId)?.pc === pc && credentials) {
        await sendSignal('send', { ...credentials, to: peerId, type: 'offer', sdp });
      }
    } catch {
      if (outgoing.get(peerId)?.pc === pc) dropPeer(outgoing, peerId);
    }
  }

  async function handleMessage(msg) {
    if (msg.type === 'off') {
      dropPeer(incoming, msg.from);
      return;
    }
    if (msg.type === 'answer') {
      const pc = outgoing.get(msg.from)?.pc;
      if (pc?.signalingState === 'have-local-offer') {
        await pc.setRemoteDescription({ type: 'answer', sdp: msg.sdp });
      }
      return;
    }
    if (!allowed || msg.type !== 'offer') return;
    const key = msg.memberId || (msg.role === 'operator' ? 'operator' : msg.from);
    if (key && key === myMemberKey()) return;
    const entry = createPeer(incoming, msg.from, key);
    const renderRemote = () => {
      if (incoming.get(msg.from) !== entry) return;
      const { video, audio } = entry.tracks;
      remoteStates.set(key, { video: Boolean(video && entry.enabled.video), audio: Boolean(audio && entry.enabled.audio) });
      if (video && entry.enabled.video) {
        if (!entry.stream) entry.stream = new MediaStream([video]);
        streams.set(key, entry.stream);
      } else if (entry.stream && streams.get(key) === entry.stream) {
        streams.delete(key);
      }
      paint();
      mediaSummary();
      if (!audio || !entry.enabled.audio) {
        entry.audio?.remove();
        entry.audio = null;
        return;
      }
      if (!entry.audio) {
        const el = document.createElement('audio');
        el.autoplay = true;
        el.srcObject = new MediaStream([audio]);
        document.body.append(el);
        entry.audio = el;
        el.play().catch(() => {});
      }
    };
    entry.pc.ondatachannel = event => {
      entry.channel = event.channel;
      const requestState = () => {
        if (entry.channel.readyState === 'open') entry.channel.send('ready');
      };
      entry.channel.onopen = requestState;
      requestState();
      entry.channel.onmessage = msgEvent => {
        try {
          entry.enabled = JSON.parse(msgEvent.data);
          renderRemote();
        } catch {}
      };
    };
    entry.pc.ontrack = event => {
      entry.tracks[event.track.kind] = event.track;
      renderRemote();
    };
    await entry.pc.setRemoteDescription({ type: 'offer', sdp: msg.sdp });
    const sdp = await gatherSdp(entry.pc, await entry.pc.createAnswer());
    if (credentials) {
      await sendSignal('send', { ...credentials, to: msg.from, type: 'answer', sdp });
    }
  }

  async function poll() {
    if (!active) return;
    const st = window.DfUI?.state?.();
    if (!st || !allowed || !window.DfUI?.request) {
      pollTimer = setTimeout(poll, 1200);
      return;
    }
    if (polling) return;
    polling = true;
    try {
      if (!credentials) {
        for (const map of [incoming, outgoing]) {
          for (const id of [...map.keys()]) dropPeer(map, id);
        }
        const registration=await sendSignal('register',{waitForPhase:true});
        if(registration.suspended){setAllowed(false);return;}
        credentials=registration;
      }
      const { others:peers = [], messages = [], suspended } = await sendSignal('poll', credentials);
      if(suspended){setAllowed(false);return;}
      const others=peers.map(peer=>peer.id);
      for (const map of [incoming, outgoing]) {
        for (const id of [...map.keys()]) {
          if (!others.includes(id)) dropPeer(map, id);
        }
      }
      for (const msg of messages) {
        if (others.includes(msg.from)) await handleMessage(msg).catch(() => {});
      }
      if (allowed && (localCam || localMic)) {
        for (const id of others) {
          if (!outgoing.has(id)) void sendOffer(id);
        }
      }
    } catch {
      credentials = null;
    } finally {
      polling = false;
      if (active) pollTimer = setTimeout(poll, 1000);
    }
  }

  function stopLocalTracks() {
    localCam?.getTracks().forEach(t => t.stop());
    localMic?.getTracks().forEach(t => t.stop());
    localCam = null;
    localMic = null;
    paint();
    mediaSummary();
  }

  function leavePeers() {
    for (const map of [incoming, outgoing]) {
      for (const id of [...map.keys()]) dropPeer(map, id);
    }
    streams.clear();
    remoteStates.clear();
    if(credentials)void sendSignal('leave',credentials,true).catch(()=>{});
    credentials = null;
    paint();
    mediaSummary();
  }

  function mediaErrorMessage(err,kind) {
    const device=kind==='camera'?'Kamera':'Mikrofon';
    if (!navigator.mediaDevices?.getUserMedia) {
      return 'Kamera va mikrofon uchun localhost yoki HTTPS manzilidan foydalaning.';
    }
    return ({
      NotAllowedError: device+' uchun brauzer ruxsatini bering.',
      NotFoundError: device+' qurilmasi topilmadi.',
      NotReadableError: device+' boshqa dasturda band.',
      OverconstrainedError: 'Qurilma tanlangan o‘lchamni qo‘llamadi.',
    })[err?.name] || err?.message || 'Media qurilmasini yoqib bo‘lmadi.';
  }

  async function toggle(kind) {
    if (!allowed) {
      window.DfUI?.alert?.('Yopiq muhokama paytida himoyachi kamerasi va mikrofoni o‘chiriladi.');
      return;
    }
    if (kind === 'camera') {
      if (localCam) {
        localCam.getTracks().forEach(t => t.stop());
        localCam = null;
        paint();
        refreshAllOutgoing();
        return;
      }
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('HTTPS_REQUIRED');
        const capture = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 }, frameRate: { ideal: 24, max: 30 } },
        });
        if (!allowed) { capture.getTracks().forEach(t => t.stop()); return; }
        localCam = capture;
        localCam.getVideoTracks()[0].onended = () => {
          localCam = null;
          paint();
          refreshAllOutgoing();
        };
        paint();
        refreshAllOutgoing();
      } catch (err) {
        window.DfUI?.alert?.(mediaErrorMessage(err,kind));
      }
      return;
    }
    if (kind === 'microphone') {
      if (localMic) {
        localMic.getTracks().forEach(t => t.stop());
        localMic = null;
        refreshAllOutgoing();
        return;
      }
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('HTTPS_REQUIRED');
        const capture = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
          video: false,
        });
        if (!allowed) { capture.getTracks().forEach(t => t.stop()); return; }
        localMic = capture;
        localMic.getAudioTracks()[0].onended = () => {
          localMic = null;
          refreshAllOutgoing();
        };
        refreshAllOutgoing();
      } catch (err) {
        window.DfUI?.alert?.(mediaErrorMessage(err,kind));
      }
    }
  }

  function setAllowed(value) {
    const next = Boolean(value);
    if (allowed === next) return;
    allowed = next;
    if (!allowed) {
      stopLocalTracks();
      leavePeers();
    }
  }

  function stop() {
    active = false;
    clearTimeout(pollTimer);
    stopLocalTracks();
    leavePeers();
  }

  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', event => {
    if (event.persisted && !active) {
      active = true;
      clearTimeout(pollTimer);
      pollTimer = setTimeout(poll, 0);
    }
  });
  pollTimer = setTimeout(poll, 700);

  return { toggle, paint, setAllowed, stop };
})();
