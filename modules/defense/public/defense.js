'use strict';
const $ = id => document.getElementById(id);
const byId = (items, id) => (items || []).find(item => item.id === id);
const escapeHtml = (value = '') => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const esc = escapeHtml;
const icon = name => `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
const roles = {chair:'Ustoz-hakam (rais)', opponent:'Opponent', council:'Ustoz-hakam (a’zo)', supervisor:'Ilmiy rahbar', secretary:'Ilmiy kotib', candidate:'Himoyachi', operator:'Tashkilotchi'};
const roleDescriptions = {
  chair:'Himoyani boshqaradi, savol-javob va ovoz berishda ishtirok etadi.',
  opponent:'Rasmiy opponent: savol beradi va maxfiy ovoz berishda qatnashadi.',
  council:'Ilmiy kengash a’zosi: savol beradi va ovoz beradi.',
  supervisor:'Ilmiy rahbar: muhokama va ovoz berishda ishtirok etadi.',
  secretary:'Ilmiy kotib: hujjatlar va bayonnoma materiallarini boshqaradi.',
  candidate:'Dissertatsiya himoyachisi: taqdimot qiladi va savollarga javob beradi.',
  operator:'Mahalliy tashkilotchi: kengash tarkibi va jarayonni boshqaradi.',
};
const voterRoles = new Set(['chair','opponent','council','supervisor']);
const phases = {
  presentation:['screen','Taqdimot'], council:['people','Kengash'], questions:['message','Savol-javob'],
  documents:['file','Hujjatlar'], voting:['vote','Ovoz berish'], result:['check','Natija'],
};
const statusLabel = {pending:'Navbatda', answered:'Javob berildi', resolved:'Yopildi'};
const choices = {yes:'Yoqlayman (Rozi)', no:'Qarshiman (Qarshi)', abstain:'Betarafman'};
const criteria = {novelty:'Ilmiy yangilik', impact:'Amaliy ahamiyat', speech:'Himoya nutqi'};
const verdictLabels = {positive:'Ijobiy', revision:'Qayta ishlashga', negative:'Salbiy'};
const headers = new Headers();
const basePath=location.pathname.startsWith('/laboratoriyalar/himoya') ? '/laboratoriyalar/himoya' : '';
const roleMode=new URLSearchParams(location.search).get('rol');
const personalId=new URLSearchParams(location.search).get('room');
const demoId=new URLSearchParams(location.search).get('demo');
const fragment=new URLSearchParams(location.hash.slice(1));
const storageKey='defense-access:'+(personalId||demoId||'live');
let participantToken=fragment.get('participant');
let hostToken=fragment.get('host');
try {
  if(participantToken)sessionStorage.setItem(storageKey+':participant',participantToken);
  else if(roleMode!=='ustoz' && roleMode!=='himoyachi')participantToken=sessionStorage.getItem(storageKey+':participant');
  if(!participantToken && personalId)participantToken=localStorage.getItem('defense-candidate:'+personalId);
  if(hostToken)sessionStorage.setItem(storageKey+':host',hostToken);
  else if(demoId && roleMode==='ustoz')hostToken=sessionStorage.getItem(storageKey+':host');
} catch {}
if(fragment.has('participant') || fragment.has('host')){const clean=new URL(location.href);clean.hash=participantToken?'participant='+encodeURIComponent(participantToken):'';if(participantToken)clean.searchParams.set('rol','ishtirokchi');history.replaceState(null,'',clean.pathname+clean.search+clean.hash);}
if(participantToken)headers.set('X-Defense-Participant',participantToken);
if(hostToken)headers.set('X-Defense-Demo-Host',hostToken);
function roomUrl(path){
  const url=new URL(path,location.origin);
  if(personalId)url.searchParams.set('room',personalId);
  if(demoId && !url.pathname.endsWith('/api/demo'))url.searchParams.set('demo',demoId);
  return url.pathname+url.search;
}
function roleUrl(role,id,token,idKey){
  const url=new URL(basePath+'/',location.origin);
  url.searchParams.set('rol',role);
  if(id)url.searchParams.set('demo',id);
  if(token)url.hash=idKey+'='+encodeURIComponent(token);
  return url.href;
}
function entrance(){
  document.body.dataset.phase='entrance';
  renderAiJudges('entrance');
  const target=$('stage');
  target.innerHTML=`<section class="glass role-entrance"><h1>Himoyani boshlash</h1>
    <p>Dissertatsiya matni yoki PDFni qo‘shing. Kengash savollarini manba bilan ko‘rib, javoblaringiz asosida mashq qiling.</p>
    <form id="new-defense" class="form-stack">
    <label class="field">Himoyachining ismi<input name="name" required maxlength="100" autocomplete="name"></label>
    <label class="field">Himoya mavzusi<input name="title" required maxlength="250"></label>
    <button class="button primary">Himoyachi sifatida boshlash</button></form>
    <button class="button soft" id="launch-demo">Sinov xonasini ko‘rish</button><p role="status" id="entry-feedback"></p></section>`;
  $('new-defense').onsubmit=async e=>{
    e.preventDefault();const btn=e.target.querySelector('button');btn.disabled=true;
    $('entry-feedback').textContent='Himoya xonasi yaratilmoqda…';
    try {
      const result=await api(basePath+'/api/rooms',Object.fromEntries(new FormData(e.target)));
      const url=new URL(basePath+'/',location.origin);url.searchParams.set('room',result.id);
      try{localStorage.setItem('defense-candidate:'+result.id,result.candidate);}catch{}
      url.hash='participant='+result.candidate;location.assign(url.href);
    }catch(error){$('entry-feedback').textContent=error.message;btn.disabled=false;}
  };
  $('launch-demo').onclick=async event=>{
    const btn=event.currentTarget;
    btn.disabled=true;$('entry-feedback').textContent='Sinov xonasi yaratilmoqda…';
    try{
      const data=await api(basePath+'/api/demo',{});
      const host=roleUrl('ustoz',data.id,data.host,'host');
      const candidate=roleUrl('himoyachi',data.id,data.candidate,'participant');
      target.innerHTML=`<section class="glass role-entrance"><h1>Sinov xonasi tayyor</h1><p>O‘zgarishlarni ko‘rish uchun ikkala oynani oching.</p><div class="role-choices"><a class="button primary" href="${esc(host)}" target="_blank" rel="noopener">Sinov ustoz oynasi</a><a class="button soft" href="${esc(candidate)}" target="_blank" rel="noopener">Sinov himoyachi oynasi</a></div></section>`;
    }catch(error){$('entry-feedback').textContent=error.message;btn.disabled=false;}
  };
}

let candidateView, councilPreview, recognition, spokenQuestion;
let state, stateETag, signature, busy = false, selectedDocument, selectedQuestion, feedbackTimer, dialogFeedbackTimer;
let connected = false;
let dialogContext = 'page';
let setupDraft = null;
let docZoom = 100;
let docMarker = false;
const markedLines = new Set();
let pointerOn = false;
const textCache = new Map();
const local = {camera:false, microphone:false, recorder:null, recordingURL:null, liveIds:[], memberMedia:{}};

function button(label, action, {kind='', symbol='', id='', disabled=false} = {}) {
  return `<button type="button" class="button ${kind}" data-action="${action}" ${id ? `data-id="${esc(id)}"` : ''} ${disabled?'disabled':''}>${symbol ? icon(symbol) : ''}${esc(label)}</button>`;
}
function iconButton(symbol, label, action, id, disabled = false) {
  return `<button type="button" class="icon-inline" data-action="${action}" ${id ? `data-id="${esc(id)}"` : ''} aria-label="${esc(label)}" title="${esc(label)}" ${disabled?'disabled':''}>${icon(symbol)}</button>`;
}
function empty(symbol, title, description, action='') {
  return `<div class="empty">${icon(symbol)}<h3>${esc(title)}</h3><p class="subtle">${esc(description)}</p>${action}</div>`;
}
function feedback(message) {
  const dlg = $('dialog');
  if (dlg?.open && $('dialog-feedback')) {
    const box = $('dialog-feedback');
    box.textContent = message;
    box.hidden = false;
    clearTimeout(dialogFeedbackTimer);
    dialogFeedbackTimer = setTimeout(() => { box.hidden = true; }, 4000);
    return;
  }
  $('feedback').textContent = message;
  $('feedback').hidden = false;
  clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => { $('feedback').hidden = true; }, 3800);
}
function showFormError(form, message) {
  let box = form.querySelector('.form-error');
  if (!box) {
    box = document.createElement('p');
    box.className = 'form-error';
    box.setAttribute('role', 'alert');
    form.prepend(box);
  }
  box.textContent = message;
}
function clearFormError(form) {
  form?.querySelector('.form-error')?.remove();
}
function setConnected(value) {
  if (connected === value) return;
  connected = value;
  $('connection').classList.toggle('off', !value);
  $('connection').lastElementChild.textContent = value ? 'Mahalliy' : 'Ulanish uzildi';
}
async function api(url, data, keepalive = false) {
  if(!basePath && url.startsWith('/laboratoriyalar/himoya/'))url=url.slice('/laboratoriyalar/himoya'.length);
  const timeout=data?.data || data?.action==='prepare-council'?22000:6000;
  const opts = {headers:new Headers(headers),cache:'no-store',keepalive,signal:AbortSignal.timeout(timeout)};
  const stateRequest = !data && url.endsWith('/api/state');
  if (stateRequest && stateETag) opts.headers.set('If-None-Match', stateETag);
  if (data) {
    opts.method = 'POST';
    opts.headers.set('Content-Type','application/json');
    opts.body = JSON.stringify(data);
  }
  let response;
  try {
    response = await fetch(roomUrl(url), opts);
  } catch {
    throw new Error('Serverga ulanib bo‘lmadi. Ulanishni tekshiring.');
  }
  if (stateRequest && response.status === 304) return null;
  const result = await response.json().catch(()=>({}));
  if(response.status===401 && result.code==='account-required')location.assign('/login?'+new URLSearchParams({next:location.pathname+location.search+location.hash}));
  if (!response.ok) throw Object.assign(new Error(result.error || 'Amal bajarilmadi.'),{status:response.status});
  if (stateRequest) stateETag = response.headers.get('ETag');
  return result;
}
async function perform(payload) {
  if (busy) return false;
  busy = true;
  try {
    const result = await api('/laboratoriyalar/himoya/api/action', payload);
    setConnected(true);
    applyState(result.state ?? result);
    return true;
  } catch (error) {
    feedback(error.message);
    return false;
  } finally { busy = false; }
}
function permissions() {
  return state.viewer?.permissions ?? (state.viewer?.role === 'operator' ? {manageMembers:true,moderate:true,record:true,editMaterials:true,answer:true,ask:true} : {});
}
function panelHead(title, description='', controls='') {
  return `<div class="panel-head"><div><h2>${esc(title)}</h2>${description ? `<p class="subtle">${esc(description)}</p>` : ''}</div>${controls}</div>`;
}
function memberName(value) {
  return byId(state.members, value)?.name ?? value;
}
function initials(name) {
  return String(name || 'Saboqchi').trim().split(/\s+/u).slice(0,2).map(word=>[...word][0]).join('').toUpperCase();
}
function pendingQuestionsForMember(memberId) {
  return (state.questions || []).filter(q => q.status === 'pending' && q.authorId === memberId);
}
function memberTile(person, {forcedRole, clickable=false, badge='', speaking=false, showIcons=false} = {}) {
  const me = state.viewer?.memberId === person.id || (person.id === 'operator' && state.viewer?.role === 'operator');
  const role = roles[forcedRole ?? person.role] || 'A’zo';
  const liveSet = new Set(local.liveIds || []);
  const isLive = liveSet.has(person.id);
  const mediaInfo = local.memberMedia?.[person.id];
  const profile=person.clip || (['opponent','secretary','council'].includes(person.role)?'female':'male');
  const sampleClips=person.role==='candidate' || personalId ? null : window.defenseSampleClips?.[profile];
  const sample=sampleClips?.[speaking?'speaking':'idle'] || sampleClips?.idle;
  const sampleUrl=sample?basePath+'/media/council-clips/'+encodeURIComponent(sample):'';
  const samplePoster=sample?basePath+'/media/council-clips/'+(profile==='female'?'female':'male')+'-poster.jpg':'';
  const clickableAttrs = clickable && person.id && !['unassigned-candidate','operator'].includes(person.id)
    ? `data-action="member-view" data-id="${esc(person.id)}" tabindex="0" role="button"`
    : '';
  return `<div class="tile ${person.role === 'chair' ? 'chair' : ''} ${speaking ? 'speaking' : ''} ${clickableAttrs ? 'tile-clickable' : ''}" data-member="${esc(person.id)}" ${clickableAttrs}>
    <video class="live-feed" playsinline autoplay muted hidden></video>
    ${sampleUrl? `<video class="sample-feed" src="${esc(sampleUrl)}" data-fallback="${esc(basePath+'/media/council-clips/'+encodeURIComponent(sampleClips.idle))}" poster="${esc(samplePoster)}" playsinline autoplay loop muted preload="metadata" aria-label="Vaqtinchalik namuna video"></video><span class="tile-sample">Namuna video</span>`:''}<div class="initial" aria-hidden="true">${esc(initials(person.name))}</div>
    ${isLive ? '<span class="tile-live">LIVE</span>' : ''}
    ${badge ? `<span class="tile-qbadge">${esc(badge)}</span>` : (me ? '<span class="tile-state">Siz</span>' : '')}
    ${showIcons ? `<div class="tile-icons">${mediaInfo?.audio ? `<span>${icon('mic')}</span>` : ''}${mediaInfo?.video ? `<span>${icon('camera')}</span>` : ''}</div>` : ''}
    <div class="tile-tag" title="${esc(role+' · '+person.name)}"><span>${esc(role+' · '+person.name)}</span></div></div>`;
}
function candidateTile(opts = {}) {
  const member = state.members.find(p => p.role === 'candidate');
  return memberTile(member || {id:'unassigned-candidate',name:state.candidate || 'Himoyachi',role:'candidate'}, opts);
}
function setupValues() {
  return {
    title: setupDraft?.title ?? state.title ?? '',
    candidate: setupDraft?.candidate ?? state.candidate ?? '',
    institution: setupDraft?.institution ?? state.institution ?? '',
  };
}
function setupView() {
  const members = state.members;
  return `<div class="layout setup-layout">
    <section class="glass setup-intro"><span class="eyebrow">Ilmiy kengash · Himoyaga tayyorgarlik</span><h1>Dissertatsiya himoyasi</h1>
      <p>Himoya mavzusini, ishtirokchilar ro‘yxatini va taqdimot materiallarini tayyorlang.</p>
      <div class="split-actions">${button('Himoyani boshlash','start-defense',{kind:'primary',symbol:'play'})} ${button('Materiallar','materials',{symbol:'file'})}</div>
    </section>
    <section class="glass panel setup-config">
      ${panelHead('Himoya ma’lumotlari')}
      ${setupForm('setup', true)}
      <div class="block-divider"></div>
      ${panelHead('Komissiya',members.length?`${members.length} nafar ishtirokchi`:'Rais, opponent va a’zolar',button('A’zo qo‘shish','member-new',{symbol:'plus'}))}
      <div class="member-list">${members.length ? members.map(memberRow).join('') : empty('people','Komissiya ro‘yxati bo‘sh','Rais, opponent, ilmiy rahbar va himoyachini qo‘shing.')}</div>
    </section></div>`;
}
function setupForm(id, useDraft = false) {
  const vals = useDraft ? setupValues() : {title: state.title || '', candidate: state.candidate || '', institution: state.institution || ''};
  return `<form id="${id}" class="form-stack" data-form="setup" novalidate>
    <label class="field">Mavzu<input name="title" required maxlength="250" value="${esc(vals.title)}" placeholder="Masalan: Zamonaviy ta’limda sun’iy intellekt texnologiyalari"></label>
    <label class="field">Himoyachining ismi<input name="candidate" required maxlength="100" value="${esc(vals.candidate)}" placeholder="Ism va familiya"></label>
    <label class="field">Ta’lim muassasasi<input name="institution" maxlength="150" value="${esc(vals.institution)}" placeholder="Masalan: O‘zbekiston Milliy universiteti"></label>
    <div class="form-actions"><button class="button soft" type="submit">Saqlash</button></div>
  </form>`;
}
function memberRow(member) {
  const canManage = permissions().manageMembers;
  const sub = [roles[member.role] || member.role, member.affiliation].filter(Boolean).join(' · ');
  const actions = `<div class="row-actions">${iconButton('eye','A’zo ma’lumotlari','member-view',member.id)}${canManage && member.inviteToken ? iconButton('link','Taklif havolasi','member-invite',member.id) : ''}${canManage ? iconButton('edit','A’zoni tahrirlash','member-edit',member.id) + iconButton('trash','A’zoni o‘chirish','member-remove',member.id) : ''}</div>`;
  return `<div class="member-row"><div><strong>${esc(member.name)}</strong><small>${esc(sub)}</small></div>${actions}</div>`;
}
function safeAsset(url) {
  if (!url) return null;
  try {
    const value = new URL(url.startsWith('/api/assets/') ? basePath+url : url, location.origin);
    return value.origin === location.origin ? roomUrl(value.pathname + value.search) : null;
  } catch { return null; }
}
function loadTextAsset(file) {
  if (textCache.has(file)) return;
  textCache.set(file, {status:'loading'});
  fetch(file, {cache:'no-store',signal:AbortSignal.timeout(8500)}).then(r => r.ok ? r.text() : Promise.reject()).then(t => {
    textCache.set(file, {status:'ready',text:t});
    if (state) render();
  }).catch(() => {
    textCache.set(file, {status:'failed'});
    if (state) render();
  });
}
function attachment(item) {
  const file = safeAsset(item.assetUrl);
  if (!file) return '';
  if (item.contentType === 'application/pdf') {
    return `<div class="asset-viewer"><iframe title="${esc(item.title)}" src="${esc(file)}"></iframe></div>`;
  }
  if (item.contentType === 'text/plain') {
    loadTextAsset(file);
    const preview=textCache.get(file);
    if(preview.status==='failed')return `<div class="asset-viewer text-preview"><p role="status">Matn faylini ochib bo‘lmadi.</p>${button('Qayta urinish','text-preview-retry',{id:item.id})}</div>`;
    if(preview.status==='loading')return '<div class="asset-viewer text-preview" role="status">Yuklanmoqda…</div>';
    return `<div class="asset-viewer"><pre class="text-preview">${esc(preview.text)}</pre></div>`;
  }
  return `<div class="asset-viewer"><img src="${esc(file)}" alt="${esc(item.title)}"></div>`;
}
const operatorTile={id:'operator',name:'Ustoz',role:'operator'};
function presentationView() {
  const slide = state.slides[state.slideIndex];
  const controls = permissions().moderate || (state.viewer?.role==='candidate' && state.phase==='presentation');
  const livePeople=state.members.filter(p=>local.liveIds.includes(p.id));
  const rail = [
    ...(local.liveIds.includes('operator')?[operatorTile]:[]),
    ...livePeople.filter(p=>p.id!==state.viewer?.memberId),
        ...state.members.filter(p=>p.role!=='candidate' && !livePeople.includes(p)),
  ].slice(0,4);
  const canEdit = permissions().editMaterials;
  return `<div class="layout presentation">
    <section class="glass slide-frame"><div class="slide-surface ${pointerOn ? 'pointer-on' : ''}" id="slide-surface">
      <div class="slide-toolbar"><span class="badge">${icon('screen')} Himoya taqdimoti</span>
        <div class="split-actions">${slide ? `<span class="badge">${state.slideIndex+1} / ${state.slides.length}</span>` : ''}${slide?.assetUrl ? downloadAsset(slide) : ''}${canEdit ? button('Slaydlar','materials',{symbol:'edit'}) : ''}</div></div>
      ${slide ? `<article class="slide-copy"><h2>${esc(slide.title)}</h2>${slide.content ? `<p class="slide-text">${esc(slide.content)}</p>` : ''}${attachment(slide)}</article>`
        : `<article class="slide-copy"><span class="eyebrow">Dissertatsiya himoyasi</span><h1>${esc(state.title || 'Mavzu kiritilmagan')}</h1><p class="slide-text">${esc(state.candidate || 'Himoyachi belgilanmagan')}${state.institution ? `<br>${esc(state.institution)}` : ''}</p>${canEdit ? `<div class="split-actions" style="justify-content:flex-start">${button('Slayd qo‘shish','slide-new',{kind:'primary',symbol:'plus'})}</div>` : ''}</article>`}
      ${slide ? `<span class="slide-counter-badge">${state.slideIndex+1} / ${state.slides.length}</span>` : ''}
      ${controls && state.slides.length > 1 ? `<div class="slide-toolbar"><div class="split-actions">${iconButton('arrow-left','Oldingi slayd','slide-prev','',state.slideIndex===0)}${iconButton('arrow-right','Keyingi slayd','slide-next','',state.slideIndex===state.slides.length-1)}</div></div>` : ''}
    </div></section>
    <aside class="glass people-rail" aria-label="Kengash a’zolari">
      <div class="rail-label"><span>Kengash</span><span>${rail.length}</span></div>
      ${rail.length ? rail.map(p => memberTile(p, {clickable:true, showIcons:true})).join('') : `<div class="rail-empty">${empty('people','Komissiya',personalId?'Taklif qilingan ustoz ismini kiritganda shu yerda ko‘rinadi.':'Ro‘yxat hali shakllanmagan.',permissions().manageMembers ? button('A’zo qo‘shish','member-new',{symbol:'plus'}) : '')}</div>`}
    </aside>
  </div>`;
}
function councilView() {
  const members = [...(local.liveIds.includes('operator')?[operatorTile]:[]),...state.members];
  const pending = (state.questions || []).filter(q => q.status === 'pending');
  return `<section class="council-stage">
    <div class="standalone-head"><h1>Kengash a’zolari</h1>
      <div class="split-actions">${permissions().manageMembers ? button('A’zo qo‘shish','member-new',{kind:'primary',symbol:'plus'}) + button('Komissiyani tahrirlash','settings',{symbol:'edit'}) : ''}</div></div>
    ${members.length ? `<div class="tile-grid">${members.map(p => {
      const qIdx = pending.findIndex(q => q.authorId === p.id);
      const badge = qIdx >= 0 ? `Savol #${qIdx + 1}` : '';
      return memberTile(p, {clickable:true, badge, speaking: p.role === 'chair' || qIdx === 0, showIcons:true});
    }).join('')}</div>`
     : `<div class="glass panel">${empty('people','Komissiya ro‘yxati bo‘sh','Tashkilotchi kengash raisi, opponentlar va himoyachini qo‘shishi mumkin.',permissions().manageMembers?button('A’zo qo‘shish','member-new',{kind:'primary',symbol:'plus'}):'')}</div>`}
  </section>`;
}
function activeQuestion() {
  return byId(state.questions, selectedQuestion)
    || byId(state.questions, state.pinnedQuestionId)
    || state.questions.find(q => q.status === 'pending')
    || state.questions[0];
}
function questionView() {
  const active = activeQuestion();
  const author = active && byId(state.members, active.authorId);
  const tools=personalId && state.viewer?.role==='candidate' ? `<div class="council-actions">${button('Manbadan savollar tayyorlash','prepare-council',{kind:'primary'})}${button('Mashq xulosasi','practice-summary')}</div>` : '';
  const questionIndex = active ? state.questions.indexOf(active) + 1 : 0;
  const available = permissions();
  return `<div class="layout questions-stage">
    <section class="question-focus">
      <article class="glass question-feature pin-card">${active ? `<div class="split-actions"><span class="badge">${icon('pin')} Tanlangan savol · ${questionIndex} / ${state.questions.length}</span><span class="badge ${active.status==='pending'?'warn':'done'}">${esc(statusLabel[active.status] || active.status)}</span></div>
        <h2 class="question-text">${esc(active.text)}</h2>${questionSource(active)}${button('Savolni eshitish','speak-question',{id:active.id})}${active.answer?`<p class="subtle question-text">Javob: ${esc(active.answer)}</p>`:''}`
        : empty('message','Savollar navbati bo‘sh','Kengash a’zolari yoki opponentlar bergan savollar shu yerda ko‘rinadi.', available.ask ? button('Savol berish','question-new',{kind:'primary',symbol:'plus'}) : '')}</article>
      <div class="question-pair">${author ? memberTile(author, {clickable:true, speaking:active.status==='pending', showIcons:true}) : `<div class="tile feature-empty">${active ? esc(active.author || 'Savol beruvchi') : 'Savol beruvchi'}</div>`}${candidateTile({clickable:true, showIcons:true})}</div>
    </section>
    <aside class="glass panel queue-panel">${panelHead('Savollar navbati','',available.ask ? button('Savol berish','question-new',{symbol:'plus'}) : '')}${tools}
      <div class="queue-list">${state.questions.length ? state.questions.map(q => questionRow(q, q.id === active?.id)).join('') : '<p class="subtle">Navbat hali bo‘sh.</p>'}</div>
    </aside></div>`;
}
function questionSource(q){
  const s=q.source;
  return s?`<blockquote class="defense-evidence"><strong>${esc(s.material)}${s.page?' · '+s.page+'-sahifa':''}</strong><p>${esc(s.quote)}</p></blockquote>`:'';
}
function questionRow(q, isPinned = false) {
  const available = permissions();
  const who = byId(state.members, q.authorId)?.name || q.author || 'Kengash a’zosi';
  return `<article class="question-row ${isPinned ? 'pinned' : ''}"><div class="row-top"><small>${esc(who)}</small><span class="badge ${q.status==='pending'?'warn':'done'}">${esc(statusLabel[q.status] || q.status)}</span></div>
    <p class="question-text">${esc(q.text)}</p>${q.answer ? `<p class="answer">${esc(q.answer)}</p>` : ''}${judgeReview(q.aiReview)}
    <div class="split-actions">${button('Ko‘rish','question-focus',{id:q.id})}
      ${available.answer && q.status!=='resolved' ? button(q.answer?'Javobni tahrirlash':'Javob yozish','question-answer',{id:q.id}) : ''}
      ${available.moderate && q.status!=='resolved' ? button('Yopish','question-resolve',{id:q.id,symbol:'check'}) : ''}</div></article>`;
}
function judgeReview(review) {
  if (!review) return '';
  const labels = {
    pending:'AI hakam javobingizni tahlil qilmoqda…',
    unconfigured:'Bu xonada AI tahlili hali sozlanmagan.',
    unavailable:'AI tahlili vaqtincha mavjud emas. Javobni qayta yuborib sinang.',
  };
  if (review.status === 'ready') return `<div class="judge-review"><strong>AI hakam fikri</strong><p>${esc(review.feedback)}</p></div>`;
  return labels[review.status] ? `<p class="subtle" role="status">${labels[review.status]}</p>` : '';
}
function downloadAsset(item) {
  const file = safeAsset(item.assetUrl);
  return file ? `<a class="button" href="${esc(file)}" download="${esc(item.fileName || '')}">${icon('download')} Yuklab olish</a>` : '';
}
function renderMarkedText(doc) {
  const lines = String(doc.text || '').split(/\r?\n/);
  return `<div class="doc-text ${docMarker ? 'doc-marker-on' : ''}">${lines.map((line, i) => {
    const key = doc.id + ':' + i;
    return `<p class="doc-line ${markedLines.has(key) ? 'marked' : ''}" data-doc-line="${esc(key)}">${line ? esc(line) : '&nbsp;'}</p>`;
  }).join('')}</div>`;
}
function documentsView() {
  const current = byId(state.documents, selectedDocument) || state.documents[0];
  const canEdit = permissions().editMaterials;
  const reviewDoc = current?.type === 'review' ? current : state.documents.find(d => d.type === 'review');
  const presenter = state.members.find(p => p.role === 'candidate') || {id:'unassigned-candidate', name:state.candidate || 'Himoyachi', role:'candidate'};
  const scale = docZoom / 100;
  return `<div class="layout document-stage">
    <section class="glass panel document-canvas">
      ${panelHead('Himoya hujjatlari', current ? documentType(current.type) : '', `<div class="doc-toolbar">${current ? button('Marker','doc-marker',{kind:docMarker?'primary':'soft',symbol:'edit'}) : ''}${current ? downloadAsset(current) : ''}</div>`)}
      ${current ? `<div class="doc-zoom-wrap"><article class="document-sheet" style="font-size:${Math.round(15 * scale)}px"><span class="eyebrow">${esc(documentType(current.type))}</span><h2>${esc(current.title)}</h2>
        ${current.text ? renderMarkedText(current) : ''}${attachment(current)}</article>
        <div class="doc-zoom-rail" aria-label="Hujjat masshtabi">${iconButton('plus','Kattalashtirish','doc-zoom-in','')}<small style="text-align:center;font-weight:700;color:#4a3928">${docZoom}%</small>${iconButton('arrow-left','Kichiklashtirish','doc-zoom-out','')}${iconButton('reset','Asl o‘lcham','doc-zoom-reset','')}</div></div>`
        : empty('file','Hujjatlar qo‘shilmagan','Dissertatsiya matni, rasmiy taqriz va qo‘shimcha materiallar shu yerda ochiladi.', canEdit ? button('Hujjat qo‘shish','doc-new',{kind:'primary',symbol:'plus'}) : '')}
    </section>
    <aside class="doc-side">
      ${memberTile(presenter, {clickable:true, showIcons:true})}
      ${reviewDoc ? `<article class="glass review-card"><div class="row-top"><strong>Rasmiy taqriz</strong>${reviewDoc.verdict ? `<span class="badge ${reviewDoc.verdict==='negative'?'warn':'done'}">${esc(verdictLabels[reviewDoc.verdict] || reviewDoc.verdict)}</span>` : '<span class="badge done">Ijobiy</span>'}</div><p class="subtle">${esc(reviewDoc.title)}</p>${reviewDoc.text ? `<ul>${reviewDoc.text.split(/\r?\n/).filter(Boolean).slice(0,4).map(line=>`<li>${esc(line)}</li>`).join('')}</ul>` : ''}</article>` : ''}
      <section class="glass panel doc-index">${panelHead('Hujjatlar ro‘yxati','',canEdit ? button('Qo‘shish','doc-new',{symbol:'plus'}) : '')}
        <div class="docs-list">${state.documents.map(doc=>`<div class="doc-entry ${doc.id===current?.id?'selected':''}">
          <button class="linkish" type="button" data-action="doc-open" data-id="${esc(doc.id)}">${esc(doc.title)}<br><small>${esc(documentType(doc.type))}${doc.verdict ? ' · ' + esc(verdictLabels[doc.verdict] || doc.verdict) : ''}</small></button>
          ${canEdit ? `<div class="row-actions">${iconButton('edit','Hujjatni tahrirlash','doc-edit',doc.id)}${iconButton('trash','Hujjatni o‘chirish','doc-remove',doc.id)}</div>` : ''}</div>`).join('') || '<p class="subtle">Ro‘yxat bo‘sh.</p>'}</div>
      </section>
    </aside></div>`;
}
function documentType(type) {
  return {review:'Rasmiy taqriz', protocol:'Bayonnoma', thesis:'Dissertatsiya', other:'Qo‘shimcha material'}[type] || type || 'Hujjat';
}
function votingView() {
  const b = state.ballot;
  const isCandidate = state.viewer?.role === 'candidate';
  if (isCandidate) {
    return `<article class="glass vote-panel"><div class="state-icon">${icon('lock')}</div><span class="eyebrow">Yopiq muhokama</span><h1>Kutish xonasi</h1><p class="subtle">${b.paused?'Ovoz berishda tanaffus. Berilgan ovozlar saqlangan.':'Kengash a’zolari maxfiy ovoz bermoqda. Natija e’lon qilinganda shu sahifada ochiladi.'}</p>${personalId?button('Hakamga havolani qayta yuborish','judge-invite'):''}</article>`;
  }
  const votersList = state.members.filter(m => voterRoles.has(m.role));
  const votedSet = new Set(b.votedIds || []);
  const councilTiles = votersList.slice(0, 4);
  const progress = `<progress value="${b.submitted}" max="${Math.max(1, b.total)}" aria-label="Qabul qilingan ovozlar"></progress><strong>Ovoz berildi: ${b.submitted} / ${b.total} a’zo</strong>`;
  return `<div class="voting-shell">
    <aside class="glass voting-sidebar">
      <div class="inst-pill">${esc(state.institution || 'Ilmiy kengash')}</div>
      <div><h3 style="margin-bottom:8px">Ovoz beruvchi a’zolar</h3>
      <div class="voter-mini-list">${votersList.length ? votersList.map(m => `<div class="voter-mini"><span>${esc(m.name)}<br><small style="color:var(--muted)">${esc(roles[m.role])}</small></span><span class="voter-dot ${votedSet.has(m.id)?'done':''}" title="${votedSet.has(m.id)?'Ovoz berildi':'Kutilmoqda'}"></span></div>`).join('') : '<p class="subtle">Ovoz beruvchi a’zolar qo‘shilmagan.</p>'}</div></div>
      ${permissions().manageMembers ? button('Sozlamalar','settings',{kind:'soft',symbol:'settings'}) : ''}
    </aside>
    <div class="voting-main">
      <div class="voting-banner"><span class="live-dot"></span> Yopiq muhokama · Himoyachi kutish xonasida</div>
      ${councilTiles.length ? `<div class="voting-tiles">${councilTiles.map(m => memberTile(m, {showIcons:true})).join('')}</div>` : ''}
      <article class="glass vote-panel">
        <div class="state-icon">${icon('lock')}</div><span class="eyebrow">Kengash muhokamasi</span><h1>Maxfiy ovoz berish</h1>
        ${progress}
        <p class="subtle">Kvorum — kamida ${b.quorum} ta ovoz. ${!b.paused && b.total && b.submitted<b.quorum?'Natijani e’lon qilish uchun kvorum hali yetarli emas.':!b.paused && b.submitted>=b.quorum && b.submitted<b.total?'Kvorum yetarli. Qisman qatnashuv bilan e’lon qilishni tasdiqlaysiz.':''} ${b.paused?'Ovoz berish vaqtincha to‘xtatilgan. Berilgan ovozlar saqlangan.':''}</p>
        ${b.demoChairVoted ? `<p class="badge done">${icon('check')} Rais ovozi qabul qilindi</p>` :
          b.myChoice ? `<p class="badge done" style="margin-top:10px">${icon('check')} Ovozingiz qabul qilindi (${esc(choices[b.myChoice] || b.myChoice)})</p>` :
          b.demoChairCanVote ? `<h2>Sinov raisi sifatida ovoz berish</h2>${voteForm(true)}` : b.canVote ? voteForm() :
          `<p class="subtle">${permissions().moderate ? 'Kengash a’zolari o‘z shaxsiy taklif havolalari orqali maxfiy ovoz beradi.' : 'Natija barcha kengash a’zolari ovoz bergach e’lon qilinadi.'}</p>`}
        ${permissions().moderate ? `<div class="vote-actions">${button('Natijani e’lon qilish',b.submitted===b.total?'finalize':'finalize-quorum',{kind:'primary',symbol:'check',disabled:b.paused || !b.total || b.submitted<b.quorum})}${button(b.paused?'Ovoz berishni davom ettirish':'Tanaffus qilish',b.paused?'resume-vote':'pause-vote')}${!b.submitted ? button('Ovoz berishni bekor qilish','cancel-voting',{symbol:'arrow-left'}) : ''}</div>` : ''}
      </article>
    </div>
  </div>`;
}
function voteForm(demoChair = false) {
  return `<form data-form="${demoChair ? 'demo-chair-vote' : 'vote'}" class="vote-options">
    <div class="star-criteria-list">${Object.entries(criteria).map(([key, label]) => `
      <div class="star-criterion" data-criterion="${key}">
        <div class="star-criterion-head"><span>${label}</span>
          <div class="star-row" role="radiogroup" aria-label="${label}">
            ${[1,2,3,4,5].map(n => `<button type="button" class="star-btn" data-star-field="${key}" data-star-value="${n}" aria-label="${n} yulduz">${icon('star')}</button>`).join('')}
          </div>
        </div>
        <div class="star-bar"><span data-star-bar="${key}" style="width:0%"></span></div>
        <input type="hidden" name="${key}" value="">
      </div>`).join('')}
    </div>
    <fieldset class="vote-choices large"><legend class="field" style="margin-bottom:6px">Qaroringiz</legend>
      ${Object.entries(choices).map(([v, label]) => `<label class="vote-choice ${v}"><input name="choice" type="radio" value="${v}" required>${label}</label>`).join('')}
    </fieldset>
    <div class="form-actions"><button class="button primary" type="submit">Ovozni yuborish</button></div>
  </form>`;
}
function resultView() {
  const r = state.result;
  if (!r) return `<article class="glass result-panel">${empty('vote','Natija kutilmoqda','Kengash ovozi e’lon qilingach natija ko‘rinadi.')}</article>`;
  const participants = [...state.members];
  const leftTiles = participants.slice(0, 2);
  const rightTiles = participants.slice(2, 4);
  const card = `<article class="glass result-panel"><div class="state-icon">${icon(r.passed?'check':'file')}</div>
    <span class="eyebrow">Ilmiy kengash qarori</span>
    <h1>${r.passed?'Himoya muvaffaqiyatli o‘tdi':'Himoya tasdiqlanmadi'}</h1>
    <p class="subtle">${esc(state.candidate)} · ${esc(state.title)}</p>
    <div class="tallies">${[['yes','Yoqlab'],['no','Qarshi'],['abstain','Betaraf'],...(r.absent?[['absent','Ovoz bermadi']]:[])].map(([key,name])=>`<div><b>${r[key]}</b><span>${name}</span></div>`).join('')}</div>
    ${r.criteria ? `<div class="criteria-summary">${Object.entries(criteria).map(([key, label]) => `<div><span>${label}</span><b>${r.criteria[key]} / 5</b></div>`).join('')}</div>` : ''}
    <div class="vote-actions">${button(r.passed?'Bayonnoma va sertifikatni yuklab olish':'Bayonnomani yuklab olish','export-certificate',{kind:'primary',symbol:'download'})}${button('JSON bayonnoma','export',{symbol:'file'})}${button('Chop etish','print',{symbol:'file'})}${permissions().manageMembers ? button('Yangi himoya','reset',{symbol:'reset'}) : ''}</div></article>`;
  const newRoom=personalId && state.viewer?.role==='candidate' ? '<a class="button primary" href="'+basePath+'/">Yangi himoya boshlash</a>' : '';
  if (!participants.length) return card+newRoom;
  return `<div class="result-shell">
    <div class="result-main">${card}${newRoom}</div>
    <div class="result-side result-left">${leftTiles.map(m => memberTile(m, {showIcons:true})).join('')}</div>
    <div class="result-side result-right">${rightTiles.map(m => memberTile(m, {showIcons:true})).join('')}</div>
  </div>`;
}
function waitingView() {
  return `<section class="glass initial-state"><div class="state-icon">${icon('clock')}</div><h1>Himoya kutilmoqda</h1><p class="subtle">${esc(state.title || 'Dissertatsiya himoyasi')} · ${esc(roles[state.viewer?.role] || 'Ishtirokchi')}</p><p>Tashkilotchi himoyani boshlaganda sahifa o‘zi yangilanadi.</p></section>`;
}
function renderAiJudges(phase){
  const judges=$('ai-judges');
  const practice = personalId && state?.viewer?.role === 'candidate' && phase === 'questions';
  judges.hidden = phase !== 'entrance' && !practice;
  const valid=new Set((state?.aiJudges||[]).map(judge=>judge.id));
  if(practice)for(const tile of judges.querySelectorAll('[data-ai]'))if(!valid.has(tile.dataset.ai))tile.remove();
  if (judges.hidden) {
    judges.replaceChildren();
    return;
  }
  {
    const current=phase==='questions' && state?activeQuestion():null;
    for(const person of state?.aiJudges || [{id:'ai-method',name:'AI hakam · Metodika',clip:'male'},{id:'ai-evidence',name:'AI hakam · Natijalar',clip:'female'}]){
      let tile=judges.querySelector('[data-ai="'+person.id+'"]');
      if(!tile){
        tile=document.createElement('figure');tile.dataset.ai=person.id;
        tile.innerHTML='<video autoplay muted loop playsinline></video><figcaption></figcaption>';
        tile.querySelector('figcaption').textContent=person.name;
        judges.append(tile);
      }
      const question = practice && (state.questions.find(q=>q.authorId===person.id && q.status==='pending') ||
        state.questions.find(q=>q.authorId===person.id));
      let control = tile.querySelector('button');
      if (question && !control) {
        control = document.createElement('button');
        control.type = 'button';
        control.textContent = 'Savolni ochish';
        control.setAttribute('aria-label',person.name + ' savolini ochish');
        control.dataset.action = 'ai-question';
        tile.append(control);
      }
      if (question && control) control.dataset.id = question.id;
      const video=tile.querySelector('video');
      const speaking=Boolean(current && current.id===spokenQuestion && current.authorId===person.id);
      const clip=window.defenseSampleClips[person.clip][speaking?'speaking':'idle'];
      const src=basePath+'/media/judge-preview/'+clip;
      if(video.getAttribute('src')!==src){video.src=src;video.play().catch(()=>{});}
    }
  }
}
function render() {
  const allow = permissions();
  $('settings').hidden = !allow.manageMembers && !allow.editMaterials;
  if ($('rec-badge')) $('rec-badge').hidden = !state.recording;
  const role=state.viewer?.role;
  const viewing=role==='candidate';
  $('viewer-label').hidden=false;
  $('viewer-label').textContent=(viewing?'Himoyachi':role==='operator'?'Ustoz / tashkilotchi':roles[role])+(demoId?' · Sinov':'');
  const locked=['setup','voting','result'].includes(state.phase);
  if(state.phase!=='voting')councilPreview=null;
  const phase = viewing && !locked && candidateView ? candidateView : councilPreview && allow.moderate ? councilPreview : (state.phase || 'setup');
  const displayKey=phase+(phase==='presentation'?':'+state.slideIndex:'');
  const animate=$('stage').dataset.displayKey!==displayKey;
  $('stage').dataset.displayKey=displayKey;
  $('phase-nav').hidden = phase === 'setup';
  const hasVoters = state.members.some(member => voterRoles.has(member.role));
  const options = phase === 'result' ? ['result'] : state.phase === 'voting' && viewing ? ['voting'] : ['presentation','council','questions','documents',...(viewing?[]:['voting'])];
  $('phase-nav').innerHTML = options.map(value => `<button type="button" data-action="phase" data-id="${value}" class="${value==='voting'?'vote-link':''}" ${phase===value ? 'aria-current="page"' : ''} ${(!allow.moderate && (!viewing || locked || value==='voting')) || (value==='voting' && !hasVoters && value!==phase) ? 'disabled' : ''}>${icon(phases[value][0])}${phases[value][1]}</button>`).join('');
  const views = {setup:allow.moderate?setupView:waitingView,presentation:presentationView,council:councilView,questions:questionView,documents:documentsView,voting:votingView,result:resultView};
  $('stage').innerHTML = (councilPreview && allow.moderate?'<div class="vote-preview-note" role="status">Ovoz berish davom etmoqda. Kengash materiali ko‘rib chiqilmoqda.</div>':'')+(views[phase] || waitingView)();
  if(animate && matchMedia('(prefers-reduced-motion: no-preference)').matches)$('stage').animate([{opacity:.72,transform:'translateY(4px)'},{opacity:1,transform:'none'}],200);
  renderAiJudges(phase);
  document.body.dataset.phase = phase;
  renderDock(phase);
  window.defenseMedia?.paint();
}
function dockButton(symbol, label, action, {selected=false, klass='', caption=label}={}) {
  return `<button type="button" title="${esc(label)}" aria-label="${esc(label)}" data-action="${action}" class="${klass}" ${['camera','microphone','record','pointer'].includes(action)?`aria-pressed="${selected}"`:''}>${icon(symbol)}<span>${esc(caption)}</span></button>`;
}
function renderDock(phase = document.body.dataset.phase || state.phase) {
  const blocked = phase === 'voting' && state.viewer?.role === 'candidate';
  const hidden = ['setup','result'].includes(phase) || blocked;
  $('dock').hidden = hidden;
  if (hidden) return;
  const mod = permissions().moderate;
  const buttons = [];
  if(personalId && state.viewer?.role==='candidate')buttons.push(dockButton('link','Ustoz-hakamni taklif qilish','judge-invite',{caption:'Taklif'}));
  if(state.phase!=='voting')buttons.push(dockButton('message','Chat','room-chat'));
  buttons.push(dockButton('mic',local.microphone?'Mikrofonni o‘chirish':'Mikrofonni yoqish','microphone',{selected:local.microphone,caption:'Mikrofon'}));
  buttons.push(dockButton('camera',local.camera?'Kamerani o‘chirish':'Kamerani yoqish','camera',{selected:local.camera,caption:'Kamera'}));
  if (mod && phase === 'presentation') buttons.push(dockButton('edit','Ko‘rsatkich','pointer',{selected:pointerOn}));
  if (mod && phase === 'questions' && (state.questions || []).length > 1) {
    buttons.push(dockButton('arrow-right','Keyingi savol','question-next'));
  }
  if (mod && phase !== 'voting') {
    buttons.push(dockButton('clock','Taymer','timer'));
  }
  if (permissions().record && navigator.mediaDevices?.getDisplayMedia && typeof MediaRecorder !== 'undefined') {
    buttons.push(dockButton('record',local.recorder?'Yozuvni to‘xtatish':'Ekran yozuvi','record',{selected:!!local.recorder,klass:local.recorder?'on-recording':'',caption:'Yozuv'}));
  }
  $('dock').innerHTML = buttons.join('');
}
function tick() {
  if (!state?.timer) return;
  const timer = state.timer;
  const milliseconds = timer.running && timer.endsAt ? Math.max(0, Number(timer.endsAt) - Date.now()) : timer.remainingMs;
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  if (!Number.isFinite(seconds)) return;
  const mins = String(Math.floor(seconds / 60)).padStart(2, '0');
  const secs = String(seconds % 60).padStart(2, '0');
  $('time').textContent = `${mins}:${secs}`;
  const inDialog = $('dialog-time');
  if (inDialog) inDialog.textContent = $('time').textContent;
}
function paintChat(){
  const target=$('room-messages');
  if(target)target.innerHTML=(state.messages||[]).map(m=>`<p><strong>${esc(m.name)}</strong> · ${esc(m.text)}</p>`).join('')||'Hozircha xabar yo‘q.';
}
function applyState(next) {
  if (!next || typeof next.phase !== 'string') return;
  const oldPhase = state?.phase;
  if(state && next.revision < state.revision)return;
  if(oldPhase && oldPhase!==next.phase){candidateView=undefined;saveCandidateView();}
  state = next;
  if(!oldPhase && state.viewer?.role==='candidate' && ['presentation','council','questions','documents'].includes(state.phase)){
    try{const saved=sessionStorage.getItem(storageKey+':view');if(['presentation','council','questions','documents'].includes(saved))candidateView=saved;}catch{}
  }
  paintChat();
  if(next.phase==='voting' && $('room-send') && $('dialog').open)$('dialog').close();
  const {timer, ...stable} = state;
  const mark = JSON.stringify([stable, local.liveIds, docZoom, docMarker, [...markedLines], pointerOn]);
  if (mark !== signature) {
    const motion = $('stage').querySelector('textarea:focus, input:focus, select:focus');
    if (motion && oldPhase === state.phase && !busy) { tick(); return; }
    signature = mark;
    render();
  }
  if (oldPhase !== state.phase) window.defenseMedia?.setAllowed(state.phase!=='result' && !(state.phase === 'voting' && state.viewer?.role === 'candidate'));
  tick();
}
function saveCandidateView(){try{sessionStorage.setItem(storageKey+':view',candidateView||'');}catch{}}
function startPolling() {
  let refreshing=false,timer,failures=0;
  async function refresh() {
    if(refreshing)return;
    clearTimeout(timer);
    refreshing=true;
    if (!busy && navigator.onLine) {
      try {
        applyState(await api('/laboratoriyalar/himoya/api/state'));
        if (!state) throw new Error('Sinf holati olinmadi.');
        setConnected(true);
        $('error-banner').hidden = true;failures=0;
      } catch (error) {
        setConnected(false);failures++;
        if (!state || error.status===401) {
          if(error.status===401){window.defenseMedia?.stop();$('dock').hidden=true;$('phase-nav').hidden=true;$('settings').hidden=true;}
          $('error-banner').textContent = error.message;
          $('error-banner').hidden = false;
          $('stage').innerHTML = `<article class="glass initial-state">${empty('warning','Himoya ochilmadi','Mahalliy serverni yoki taklif havolasini tekshiring.')}</article>`;
        }
      }
    }
    refreshing=false;
    if(navigator.onLine)timer=window.setTimeout(refresh,Math.min(8000,1200*2**Math.min(failures,3)));
  }
  addEventListener('online',refresh);
  addEventListener('offline',()=>{clearTimeout(timer);setConnected(false);});
  refresh();
  window.setInterval(tick, 250);
}

function openDialog(title, html, wide=false) {
  if ($('dialog-feedback')) $('dialog-feedback').hidden = true;
  $('dialog-title').textContent = title;
  $('dialog-content').innerHTML = html;
  $('dialog').classList.toggle('wide', wide);
  if (!$('dialog').open) $('dialog').showModal();
  $('dialog-content').querySelector('input:not([type=hidden]), textarea, select, button')?.focus();
}
function settingsView() {
  dialogContext = 'settings';
  const editable = permissions().manageMembers;
  openDialog('Himoya sozlamalari', `${editable ? setupForm('edit-setup', false) : ''}
    ${editable ? `<div class="dialog-section">${panelHead('Komissiya a’zolari', state.members.length ? `${state.members.length} nafar ishtirokchi` : '', button('A’zo qo‘shish','member-new',{symbol:'plus'}))}
      <div class="member-list">${state.members.map(memberRow).join('') || '<p class="subtle">Komissiya ro‘yxati bo‘sh. Rais, opponent va a’zolarni qo‘shing.</p>'}</div></div>` : ''}
    ${permissions().editMaterials ? `<div class="dialog-actions">${button('Taqdimot va hujjatlar','materials',{symbol:'file'})}</div>` : ''}`, true);
}
function submit(label='Saqlash', extra='') {
  return `<div class="form-actions">${extra}<button type="submit" class="button primary">${label}</button></div>`;
}
function memberDetailView(id) {
  const m = byId(state.members, id);
  if (!m) { feedback('A’zo topilmadi.'); return; }
  const asked = (state.questions || []).filter(q => q.authorId === m.id).length;
  const canManage = permissions().manageMembers;
  openDialog('Komissiya a’zosi', `<div class="member-detail">
    <div class="member-detail-head">
      <div class="member-avatar-lg">${esc(initials(m.name))}</div>
      <div><h3 style="font-size:18px;margin-bottom:4px">${esc(m.name)}</h3>
        <span class="badge">${esc(roles[m.role] || m.role)}</span>
        ${m.affiliation ? `<p class="subtle" style="margin-top:4px">${esc(m.affiliation)}</p>` : ''}</div>
    </div>
    <p class="subtle">${esc(roleDescriptions[m.role] || '')}</p>
    <div class="member-meta-grid">
      <div class="member-meta-item"><small>Ovoz berish huquqi</small><strong>${voterRoles.has(m.role) ? 'Ha (Kengash ovozi)' : 'Yo‘q'}</strong></div>
      <div class="member-meta-item"><small>Berilgan savollar</small><strong>${asked} ta</strong></div>
    </div>
    ${canManage ? `<div class="dialog-actions">${m.inviteToken ? button('Taklif havolasi','member-invite',{id:m.id,symbol:'link'}) : ''}${button('Tahrirlash','member-edit',{id:m.id,symbol:'edit'})}${button('O‘chirish','member-remove',{id:m.id,kind:'danger',symbol:'trash'})}</div>` : ''}
  </div>`);
}
function memberEditor(id) {
  const m = byId(state.members, id);
  const opts = Object.entries(roles).filter(([key]) => key !== 'operator').map(([key, label]) => `<option value="${key}" ${key===m?.role?'selected':''}>${label}</option>`).join('');
  openDialog(m ? 'A’zoni tahrirlash' : 'A’zo qo‘shish', `<form class="form-stack" data-form="member" novalidate>
     <input type="hidden" name="id" value="${esc(id)}">
     <label class="field">Ism va familiya<input name="name" maxlength="100" required value="${esc(m?.name || '')}" placeholder="Masalan: Prof. Rustamov"></label>
     <label class="field">Rol<select name="role">${opts}</select><small>Rais va Himoyachi roli faqat 1 nafardan tayinlanadi. Rais, Opponent, A’zo va Ilmiy rahbar ovoz beradi.</small></label>
     <label class="field">Ilmiy daraja / lavozim (ixtiyoriy)<input name="affiliation" maxlength="120" value="${esc(m?.affiliation || '')}" placeholder="Masalan: Professor, Kafedra mudiri"></label>
     ${submit(m ? 'Yangilash' : 'Qo‘shish', button('Bekor qilish', dialogContext==='settings'?'settings':'close-dialog', {kind:'soft'}))}</form>`);
}
function materialsView() {
  const section = (items, kind, singular, plural) => `<section class="dialog-section">
   ${panelHead(plural, items.length ? `${items.length} ta material` : '', button(singular + ' qo‘shish', kind + '-new', {symbol:'plus'}))}
   <div class="member-list">${items.map((item, i) => `<div class="member-row"><div><strong>${kind==='slide'?`${i+1}. `:''}${esc(item.title)}</strong><small>${esc(item.fileName || (kind==='doc' ? documentType(item.type) : 'Matnli slayd'))}</small></div>
     <div class="row-actions">${iconButton('edit','Tahrirlash',kind+'-edit',item.id)}${iconButton('trash','O‘chirish',kind+'-remove',item.id)}</div></div>`).join('') || '<p class="subtle">Materiallar hali qo‘shilmagan.</p>'}</div>
   </section>`;
  openDialog('Taqdimot materiallari', section(state.slides,'slide','Slayd','Slaydlar') + section(state.documents,'doc','Hujjat','Hujjatlar'), true);
}
function materialEditor(kind, id) {
  const isSlide = kind === 'slide';
  const item = byId(isSlide ? state.slides : state.documents, id);
  const options = ['thesis','review','protocol','other'];
  openDialog((isSlide?'Slayd':'Hujjat')+(item?'ni tahrirlash':' qo‘shish'), `<form class="form-stack" data-form="material" novalidate>
    <input type="hidden" name="id" value="${esc(id)}"><input type="hidden" name="kind" value="${kind}">
    <label class="field">Nomi<input name="title" required maxlength="180" value="${esc(item?.title || '')}"></label>
    ${isSlide ? '' : `<label class="field">Turi<select name="type">${options.map(type=>`<option ${item?.type===type?'selected':''} value="${type}">${documentType(type)}</option>`).join('')}</select></label>
    <label class="field">Taqriz xulosasi (ixtiyoriy)<select name="verdict"><option value="">Ko‘rsatilmagan</option>${Object.entries(verdictLabels).map(([k,v])=>`<option value="${k}" ${item?.verdict===k?'selected':''}>${v}</option>`).join('')}</select></label>`}
    <label class="field">Matn<textarea name="body" maxlength="24000">${esc(isSlide?item?.content:item?.text)}</textarea></label>
    <label class="field">Fayl<span class="native-file"><input type="file" name="attachment" aria-label="Faylni tanlash" accept="application/pdf,image/png,image/jpeg,image/webp,text/plain"><span>Faylni tanlash</span><span data-chosen-file>Fayl tanlanmagan</span></span><small>PDF, rasm yoki matnli fayl · 12 MB gacha</small></label>
    ${item?.assetUrl ? `<label class="rate-option"><input type="checkbox" name="clearFile"> ${esc(item.fileName || 'Joriy fayl')} faylini olib tashlash</label>` : ''}
    ${submit()}</form>`);
}
function questionEditor(id) {
  if (id) {
    const q = byId(state.questions, id);
    openDialog('Savolga javob', `<p class="question-text">${esc(q.text)}</p><form class="form-stack dialog-section" data-form="answer" novalidate>
      <input type="hidden" name="id" value="${esc(id)}"><label class="field">Javob<textarea name="answer" required maxlength="8000">${esc(q.answer || '')}</textarea></label>
      ${button('Mikrofonda javob berish','dictate-answer')}<p class="subtle" id="defense-dictation" role="status"></p>
      ${state.judgeAnalysisEnabled && state.aiJudges?.some(judge=>judge.id===q.authorId) ? '<label class="analysis-choice"><input type="checkbox" name="analyze" checked> Javobni Gemini orqali tahlil qilish</label><small>Tahlil uchun mavzu, savol, manba parchasi va javob Google Gemini xizmatiga yuboriladi.</small>' : ''}
      ${submit('Javobni yuborish')}</form>`);
    return;
  }
  const me = state.viewer;
  const list = state.members.filter(m => ['chair','opponent','council','supervisor','secretary'].includes(m.role));
  if (!me.memberId && !list.length) {
    feedback('Savol yuborish uchun avval kengash a’zosini qo‘shing.');
    return;
  }
  openDialog('Savol berish', `<form class="form-stack" data-form="ask" novalidate>
    ${!me.memberId ? `<label class="field">A’zo<select name="author" required>${list.map(m=>`<option value="${esc(m.id)}">${esc(m.name)} (${esc(roles[m.role])})</option>`).join('')}</select></label>` : ''}
    <label class="field">Savol<textarea name="text" required maxlength="4000" placeholder="Dissertatsiya bo‘yicha savolingizni yozing…"></textarea></label>${submit('Navbatga qo‘shish')}</form>`);
}
function dictateAnswer(){
  const notice=$('defense-dictation');
  const field=$('dialog-content').querySelector('textarea[name=answer]');
  if(recognition){recognition.stop();return;}
  const Recognition=window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!Recognition){notice.textContent='Brauzer ovozni yozuvga aylantirishni qo‘llamaydi. Javobni yozing.';return;}
  let failure=false;
  const recognizer=new Recognition();
  recognition=recognizer;recognizer.lang='uz-UZ';recognizer.continuous=true;
  recognizer.onresult=event=>{
    for(let i=event.resultIndex;i<event.results.length;i++)if(event.results[i].isFinal){
      const piece=event.results[i][0].transcript.trim();
      field.value=[field.value.trim(),piece].filter(Boolean).join(' ').slice(0,8000);
    }
  };
  recognizer.onerror=event=>{
    failure=true;
    notice.textContent=event.error==='not-allowed'?'Mikrofonga ruxsat bering yoki javobni yozing.':'Ovozni yozuvga aylantirib bo‘lmadi. Javobni yozishingiz mumkin.';
  };
  recognizer.onend=()=>{if(recognition===recognizer)recognition=null;if(!failure)notice.textContent='Matnni tekshirib yuboring.';};
  try{notice.textContent='Tinglanmoqda. To‘xtatish uchun tugmani qayta bosing.';recognizer.start();}
  catch{recognition=null;notice.textContent='Mikrofonni ishga tushirib bo‘lmadi. Javobni yozing.';}
}
function speakQuestion(id){
  const q=byId(state.questions,id);
  if(!q || !window.speechSynthesis)return feedback('Bu brauzerda ovozli o‘qish mavjud emas.');
  if(spokenQuestion===id){speechSynthesis.cancel();spokenQuestion=null;renderAiJudges(document.body.dataset.phase);return;}
  const voice=speechSynthesis.getVoices().find(item=>item.lang.toLowerCase().startsWith('uz'));
  if(!voice)return feedback('Qurilmada o‘zbekcha o‘qish ovozi mavjud emas. Savol matni ko‘rinib turibdi.');
  speechSynthesis.cancel();
  const speech=new SpeechSynthesisUtterance(q.text);
  speech.voice=voice;speech.lang=voice.lang;
  const finish=()=>{if(spokenQuestion===id){spokenQuestion=null;renderAiJudges(document.body.dataset.phase);}};
  speech.onend=finish;speech.onerror=()=>{finish();feedback('Savolni ovozli o‘qib bo‘lmadi.');};
  spokenQuestion=id;renderAiJudges(document.body.dataset.phase);speechSynthesis.speak(speech);
}
addEventListener('pagehide',()=>{if(spokenQuestion)window.speechSynthesis?.cancel();recognition?.abort();});
function timerDialog() {
  const t = state.timer;
  const seconds = Math.round(t.duration ?? Number(t.remainingMs) / 1000);
  openDialog('Himoya taymeri', `<div class="card-heading"><p id="dialog-time" class="timer-display">${$('time').textContent}</p>
    ${button(t.running?'Pauza':'Boshlash',t.running?'timer-pause':'timer-start',{symbol:t.running?'pause':'play'})}</div>
    <form data-form="timer" class="form-stack dialog-section" novalidate><label class="field">Himoya vaqti, soniyada<input type="number" name="seconds" min="1" max="14400" required value="${seconds || 1200}"></label>${submit('Vaqtni qayta o‘rnatish')}</form>`);
}
function confirmAction(title, text, action, id) {
  openDialog(title, `<p>${esc(text)}</p><div class="dialog-actions">${button('Bekor qilish', dialogContext==='settings'?'settings':'close-dialog')}${button('Tasdiqlash', action, {kind:'danger', id})}</div>`);
}
function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  ($('dialog').open ? $('dialog') : document.body).append(field);
  field.select();
  const ok = document.execCommand('copy');
  field.remove();
  return ok ? Promise.resolve() : Promise.reject(new Error('Havolani qo‘lda nusxalang.'));
}
function inviteMember(id) {
  const member = byId(state.members, id);
  if (!member?.inviteToken) return;
  const origin = new URL(state.inviteOrigin || location.origin);
  const token = 'participant=' + encodeURIComponent(member.inviteToken);
  const path=basePath+'/' + (demoId?'?demo='+encodeURIComponent(demoId):'') + '#' + token;
  const share=origin.origin + path;
  const onDevice=location.origin + path;
  openDialog('Taklif havolasi', `<div class="form-stack"><p>${esc(member.name)} · ${esc(roles[member.role])}</p>
    <label class="field">Shaxsiy havola<input id="invite-url" readonly value="${esc(share)}"></label>
    <div class="dialog-actions"><a class="button" target="_blank" href="${esc(onDevice)}" rel="noopener">Bu qurilmada ochish</a>${button('Nusxalash','copy-invite',{symbol:'link',kind:'primary'})}</div></div>`);
}
function toBase64(file) {
  const reader = new FileReader();
  return new Promise((resolve, reject) => {
    reader.onload = () => resolve(String(reader.result).split(',', 2)[1]);
    reader.onerror = () => reject(new Error('Faylni o‘qib bo‘lmadi.'));
    reader.readAsDataURL(file);
  });
}
function formValues(form) {
  return Object.fromEntries(new FormData(form));
}
async function submitted(form, start=false) {
  clearFormError(form);
  const data = formValues(form);
  let command;
  switch (form.dataset.form) {
    case 'setup': {
      const title = String(data.title || '').trim();
      const candidate = String(data.candidate || '').trim();
      const institution = String(data.institution || '').trim();
      if (!title || title.length > 250) { showFormError(form, 'Himoya mavzusini kiriting (1–250 belgi).'); return false; }
      if (!candidate || candidate.length > 100) { showFormError(form, 'Himoyachi ismini kiriting (1–100 belgi).'); return false; }
      if (institution.length > 150) { showFormError(form, 'Ta’lim muassasasi nomi 150 belgidan oshmasligi kerak.'); return false; }
      command = {action:'setup', title, candidate, institution};
      break;
    }
    case 'member': {
      const name = String(data.name || '').trim();
      const role = data.role;
      const affiliation = String(data.affiliation || '').trim();
      if (!name || name.length > 100) { showFormError(form, 'A’zo ismini kiriting (1–100 belgi).'); return false; }
      if (!roles[role] || role === 'operator') { showFormError(form, 'A’zo rolini tanlang.'); return false; }
      if ((role === 'chair' || role === 'candidate') && state.members.some(p => p.role === role && p.id !== data.id)) {
        showFormError(form, 'Bu rolga allaqachon ishtirokchi tayinlangan.');
        return false;
      }
      if (state.members.some(p => p.id !== data.id && p.role === role && p.name.toLocaleLowerCase('uz') === name.toLocaleLowerCase('uz'))) {
        showFormError(form, 'Shu ism va roldagi a’zo ro‘yxatda bor.');
        return false;
      }
      command = {action: data.id ? 'updateMember' : 'addMember', id:data.id, name, role, affiliation};
      break;
    }
    case 'material': {
      const isSlide = data.kind === 'slide';
      const title = String(data.title || '').trim();
      const body = String(data.body || '').trim();
      if (!title || title.length > 180) { showFormError(form, 'Material nomini kiriting (1–180 belgi).'); return false; }
      const item = byId(isSlide ? state.slides : state.documents, data.id);
      if (!body && !data.attachment?.size && (!item?.assetUrl || data.clearFile === 'on')) {
        showFormError(form, 'Matn kiriting yoki fayl yuklang.');
        return false;
      }
      command = {action:(data.id?'update':'add')+(isSlide?'Slide':'Document'), id:data.id, title,
        ...(isSlide?{content:data.body}:{text:data.body,type:data.type,verdict:data.verdict || ''}), clearFile:data.clearFile==='on'};
      if (data.attachment?.size) {
        const file = data.attachment;
        if (file.size > 12 * 1024 * 1024) { showFormError(form, 'Fayl hajmi 12 MB dan oshmasligi kerak.'); return false; }
        const types = {'pdf':'application/pdf','png':'image/png','jpg':'image/jpeg','jpeg':'image/jpeg','webp':'image/webp','txt':'text/plain'};
        const contentType = types[file.name.split('.').at(-1).toLowerCase()];
        if (!contentType) { showFormError(form, 'PDF, PNG, JPEG, WebP yoki TXT faylini tanlang.'); return false; }
        command.fileName = file.name; command.contentType = contentType; command.data = await toBase64(file);
      }
      break;
    }
    case 'ask': {
      const msg = String(data.text || '').trim();
      if (!msg || msg.length > 4000) { showFormError(form, 'Savol matnini kiriting (1–4000 belgi).'); return false; }
      command = {action:'ask', author:state.viewer.memberId || data.author, text:msg};
      break;
    }
    case 'answer': {
      const ans = String(data.answer || '').trim();
      if (!ans || ans.length > 8000) { showFormError(form, 'Javob matnini kiriting (1–8000 belgi).'); return false; }
      command = {action:'answer', id:data.id, answer:ans, analyze:data.analyze === 'on'};
      break;
    }
    case 'timer': {
      const sec = Number(data.seconds);
      if (!Number.isInteger(sec) || sec < 1 || sec > 14400) { showFormError(form, 'Davomiylik 1 soniyadan 4 soatgacha bo‘lishi kerak.'); return false; }
      command = {action:'timer', command:'reset', seconds:sec};
      break;
    }
    case 'demo-chair-vote':
    case 'vote': {
      if (!data.choice) { showFormError(form, 'Ovoz berish qarorini tanlang.'); return false; }
      const rating = Object.fromEntries(Object.keys(criteria).filter(k => data[k]).map(k => [k, Number(data[k])]));
      if (Object.keys(rating).length && Object.keys(rating).length !== 3) {
        showFormError(form, 'Baholash mezonlarining uchalasini tanlang yoki bo‘sh qoldiring.');
        return false;
      }
      command = {action:form.dataset.form, choice:data.choice, ...(Object.keys(rating).length?{ratings:rating}:{})};
      break;
    }
    default: return false;
  }
  const save=form.querySelector('button[type=submit]');
  if(save)save.disabled=true;
  const saved=await perform(command);
  if(save)save.disabled=false;
  if(!saved)return false;
  if (form.dataset.form === 'setup') setupDraft = null;
  if (start) return perform({action:'setPhase', phase:'presentation'});
  if (form.closest('#dialog')) {
    if (form.dataset.form === 'member') {
      if (dialogContext === 'settings') settingsView();
      else $('dialog').close();
    } else if (form.dataset.form === 'material') {
      materialsView();
    } else if (form.dataset.form === 'timer') {
      timerDialog();
    } else {
      $('dialog').close();
    }
  }
  if (form.dataset.form === 'material') feedback('Material saqlandi.');
  if (form.dataset.form === 'setup') feedback('Sozlamalar saqlandi.');
  return true;
}
async function exportMinutes() {
  const data = await api('/laboratoriyalar/himoya/api/export');
  saveFile(new Blob([JSON.stringify(data, null, 2)], {type:'application/json'}), 'himoya-bayonnomasi.json');
}
async function exportCertificate() {
  const response = await fetch(roomUrl(basePath + '/api/export?format=pdf'), {
    headers:new Headers(headers), cache:'no-store', signal:AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw Error(data.error || 'PDF yuklab bo‘lmadi.');
  }
  saveFile(await response.blob(), state.result?.passed ? 'himoya-bayonnoma-sertifikat.pdf' : 'himoya-bayonnomasi.pdf');
  feedback('PDF tayyor.');
}
function saveFile(file, name) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
async function toggleRecording() {
  if (local.recorder) { local.recorder.stop(); return; }
  let stream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({video:true, audio:true});
  } catch (err) {
    feedback(err?.name === 'NotAllowedError' ? 'Ekran yozuvi bekor qilindi.' : 'Ekran yozuvini boshlab bo‘lmadi.');
    return;
  }
  if (!await perform({action:'recording', enabled:true})) { stream.getTracks().forEach(t => t.stop()); return; }
  const recorder = new MediaRecorder(stream);
  local.recorder = recorder;
  const chunks = [];
  recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  recorder.onstop = async () => {
    stream.getTracks().forEach(track => track.stop());
    local.recorder = null;
    renderDock();
    await perform({action:'recording', enabled:false});
    if (chunks.length) saveFile(new Blob(chunks, {type:recorder.mimeType}), 'himoya-yozuvi.' + (recorder.mimeType.includes('mp4') ? 'mp4' : 'webm'));
  };
  stream.getVideoTracks()[0].onended = () => { if (recorder.state !== 'inactive') recorder.stop(); };
  recorder.start(1000);
  renderDock();
}
async function route(action, id) {
  if (!state) return;
  switch (action) {
    case 'settings': settingsView(); return;
    case 'materials': materialsView(); return;
    case 'start-defense': await submitted($('setup'), true); return;
    case 'member-view': if (!$('dialog').open) dialogContext = 'page'; memberDetailView(id); return;
    case 'member-new': if (!$('dialog').open) dialogContext = 'page'; memberEditor(''); return;
    case 'member-edit': if (!$('dialog').open) dialogContext = 'page'; memberEditor(id); return;
    case 'judge-invite': {
      const links=(state.judgeInvites || []).map(invite=>{
        const url=new URL(basePath+'/',state.inviteOrigin);
        url.searchParams.set('room',personalId);
        url.hash='taklif='+invite.token;
        return `<div class="field"><label>${esc(invite.label)} · ${esc(roles[invite.role])}<input readonly value="${esc(url.href)}"></label><div class="split-actions">${button('Nusxalash','copy-judge-link',{id:invite.token})}${state.phase==='voting'?'':button('Bekor qilish','revoke-judge-link',{id:invite.token})}</div></div>`;
      }).join('');
      const reopenOnly=state.phase==='voting';
      openDialog('Ustoz-hakamlar taklifi',`${reopenOnly?'<p>Hakam avval foydalangan qurilmasida shu havolani qayta ochadi.</p>':`<form id="judge-invite-form" class="form-stack">
        <label class="field">Taklif nomi<input name="label" placeholder="Masalan, fakultet raisi" required maxlength="100"></label>
        <label class="field">Vakolat<select name="role"><option value="chair">Rais</option><option value="council">Kengash a’zosi</option></select></label>
        <button class="button primary">Shaxsiy taklif yaratish</button></form>`}${links}`);
      if(reopenOnly)return;
      $('judge-invite-form').onsubmit=async e=>{
        e.preventDefault();
        const command=Object.fromEntries(new FormData(e.currentTarget));
        if(await perform({action:'judge-invite',...command}))route('judge-invite');
      };
      return;
    }
    case 'copy-judge-link': {
      const field=[...$('dialog-content').querySelectorAll('[data-action=copy-judge-link]')].find(button=>button.dataset.id===id)?.closest('.field')?.querySelector('input');
      if(field)try{await copyText(field.value);feedback('Taklif havolasi nusxalandi.');}catch{field.select();}
      return;
    }
    case 'revoke-judge-link':
      confirmAction('Taklifni bekor qilish','Bu havola va uning hakam vakolati bekor qilinadi.','confirm-revoke-judge',id);
      return;
    case 'confirm-revoke-judge':
      if(await perform({action:'revoke-invite',token:id}))route('judge-invite');
      return;
    case 'pause-vote': case 'resume-vote':
      await perform({action});return;
    case 'finalize-quorum':
      confirmAction('Kvorum bilan yakunlash','Ovoz bermaganlar bayonnomada alohida ko‘rsatiladi. Qaror butun hay’at tarkibining ko‘pchiligiga asoslanadi.','confirm-quorum');
      return;
    case 'confirm-quorum':
      if(await perform({action:'finalize',allowQuorum:true}))$('dialog').close();
      return;
    case 'room-chat':
      openDialog('Himoya chati','<div id="room-messages" role="log"></div><form id="room-send" class="form-stack"><label class="field">Xabar<textarea required maxlength="1000"></textarea></label><button class="button primary">Yuborish</button></form>');
      paintChat();
      $('room-send').onsubmit=async e=>{e.preventDefault();const form=e.target;const btn=form.querySelector('button');btn.disabled=true;
        try{applyState(await api(basePath+'/api/action',{action:'chat',text:form.querySelector('textarea').value}));form.reset();}catch(error){feedback(error.message);}finally{btn.disabled=false;}};
      return;
    case 'member-invite': inviteMember(id); return;
    case 'member-remove':
      if (!$('dialog').open) dialogContext = 'page';
      confirmAction('A’zoni o‘chirish', `${byId(state.members, id)?.name || 'A’zo'} ro‘yxatdan o‘chiriladi.`, 'confirm-member', id);
      return;
    case 'confirm-member':
      if (await perform({action:'removeMember', id})) {
        if (dialogContext === 'settings') settingsView();
        else $('dialog').close();
      }
      return;
    case 'copy-invite':
      try { await copyText($('invite-url').value); feedback('Taklif havolasi nusxalandi.'); }
      catch { $('invite-url').select(); feedback('Havolani qo‘lda nusxalang.'); }
      return;
    case 'slide-new': case 'slide-edit': materialEditor('slide', id); return;
    case 'doc-new': case 'doc-edit': materialEditor('doc', id); return;
    case 'slide-remove': case 'doc-remove': confirmAction('Materialni o‘chirish', 'Tanlangan material sessiyadan olib tashlanadi.', action==='slide-remove'?'confirm-slide':'confirm-doc', id); return;
    case 'confirm-slide': case 'confirm-doc': if (await perform({action:action==='confirm-slide'?'removeSlide':'removeDocument', id})) materialsView(); return;
    case 'slide-prev': case 'slide-next':
      await perform({action:'slide', index:state.slideIndex + (action === 'slide-next' ? 1 : -1)}); return;
    case 'text-preview-retry': {
      const material=byId(state.slides,id) || byId(state.documents,id);
      const file=material && safeAsset(material.assetUrl);
      if(file){textCache.delete(file);render();}
      return;
    }
    case 'doc-open': selectedDocument = id; render(); return;
    case 'doc-zoom-in': docZoom = Math.min(160, docZoom + 15); render(); return;
    case 'doc-zoom-out': docZoom = Math.max(75, docZoom - 15); render(); return;
    case 'doc-zoom-reset': docZoom = 100; render(); return;
    case 'doc-marker': docMarker = !docMarker; render(); feedback(docMarker ? 'Marker yoqildi: matn qatorini bosing.' : 'Marker o‘chirildi.'); return;
    case 'pointer': pointerOn = !pointerOn; render(); return;
    case 'question-focus':
      selectedQuestion = id;
      if (permissions().moderate) await perform({action:'pinQuestion', id});
      else render();
      return;
    case 'question-next': {
      const qs = state.questions || [];
      if (!qs.length) return;
      const cur = activeQuestion();
      const idx = cur ? qs.indexOf(cur) : -1;
      const next = qs[(idx + 1) % qs.length];
      selectedQuestion = next.id;
      if (permissions().moderate) await perform({action:'pinQuestion', id:next.id});
      else render();
      return;
    }
    case 'prepare-council':
      openDialog('Manbadan savollar tayyorlash',`<div class="form-stack"><p>Kengash a’zolari dissertatsiyadagi dalillar bo‘yicha savol beradi.</p>
      ${state.judgeAnalysisEnabled?'<label class="analysis-choice"><input type="checkbox" id="council-ai"> Manba parchalarini Gemini bilan tahlil qilish</label><small>Faqat savolga kerakli parchalar Gemini xizmatiga yuboriladi.</small>':''}
      ${button('Savollarni tayyorlash','confirm-council',{kind:'primary'})}</div>`);
      return;
    case 'confirm-council': {
      const control=$('dialog-content').querySelector('[data-action=confirm-council]');
      control.disabled=true;feedback('Manba tahlil qilinmoqda…');
      if(await perform({action:'prepare-council',analyze:Boolean($('council-ai')?.checked)})){
        selectedQuestion=state.pinnedQuestionId;$('dialog').close();render();
      }else control.disabled=false;
      return;
    }
    case 'practice-summary': {
      const items=state.questions.filter(question=>question.source || question.aiReview?.status==='ready');
      const answered=items.filter(question=>question.answer).length;
      openDialog('Dalilli himoya xulosasi',`<p>${answered} / ${items.length} savolga javob berildi.</p>${items.length?items.map(question=>
        `<article class="question-row"><strong>${esc(question.author)}</strong><p>${esc(question.text)}</p>${questionSource(question)}
        <p>${question.answer?esc(question.answer):'Javob kutilmoqda.'}</p>${judgeReview(question.aiReview)}</article>`).join(''):'<p>Hisobot uchun material asosida savollar tayyorlang.</p>'}`,true);
      return;
    }
    case 'dictate-answer': dictateAnswer(); return;
    case 'speak-question': speakQuestion(id); return;
    case 'question-new': questionEditor(); return;
    case 'question-answer': questionEditor(id); return;
    case 'ai-question':
      if (!personalId || state.viewer?.role !== 'candidate' || ['setup','voting','result'].includes(state.phase)) return;
      candidateView = 'questions'; selectedQuestion = id; saveCandidateView();render();
      $('stage').scrollIntoView({block:'start'});
      return;
    case 'question-resolve': await perform({action:'resolve', id}); return;
    case 'phase':
      if(state.phase==='voting' && permissions().moderate){councilPreview=id==='voting'?null:id;render();return;}
      if(state.viewer?.role==='candidate'){
        if(!['setup','voting','result'].includes(state.phase) && ['presentation','council','questions','documents'].includes(id)){candidateView=id;saveCandidateView();render();}
      }else if(state.phase!==id)await perform({action:'setPhase',phase:id});
      return;
    case 'phase-council': return route('phase','council');
    case 'cancel-voting': await perform({action:'setPhase', phase:'presentation'}); return;
    case 'phase-questions': return route('phase','questions');
    case 'phase-documents': return route('phase','documents');
    case 'return': return route('phase','presentation');
    case 'timer': timerDialog(); return;
    case 'timer-start': case 'timer-pause': if (await perform({action:'timer', command:action.slice(6)})) timerDialog(); return;
    case 'finalize': confirmAction('Qarorni e’lon qilish', 'Yakuniy qaror barcha ishtirokchilarga ko‘rinadi.', 'confirm-finalize'); return;
    case 'confirm-finalize': if (await perform({action:'finalize'})) $('dialog').close(); return;
    case 'reset': confirmAction('Yangi himoya', 'Joriy himoyani yakunlab, yangi sozlamalarni boshlashni tasdiqlang.', 'confirm-reset'); return;
    case 'confirm-reset': if (await perform({action:'reset'})) { setupDraft = null; $('dialog').close(); } return;
    case 'export': await exportMinutes(); return;
    case 'export-certificate': await exportCertificate(); return;
    case 'print': print(); return;
    case 'record': await toggleRecording(); return;
    case 'camera': case 'microphone': await window.defenseMedia?.toggle(action); return;
    case 'close-dialog': $('dialog').close(); return;
  }
}

document.addEventListener('click', e => {
  const star = e.target.closest('button[data-star-field]');
  if (star) {
    const field = star.dataset.starField;
    const val = Number(star.dataset.starValue);
    const group = star.closest('[data-criterion]');
    const input = group?.querySelector(`input[name="${field}"]`);
    if (input) {
      const nextVal = Number(input.value) === val ? 0 : val;
      input.value = nextVal ? String(nextVal) : '';
      group.querySelectorAll('button[data-star-field]').forEach(btn => {
        btn.classList.toggle('filled', Number(btn.dataset.starValue) <= nextVal);
      });
      const bar = group.querySelector(`[data-star-bar="${field}"]`);
      if (bar) bar.style.width = `${nextVal * 20}%`;
    }
    return;
  }
  const docLine = e.target.closest('[data-doc-line]');
  if (docLine && docMarker) {
    const key = docLine.dataset.docLine;
    if (markedLines.has(key)) markedLines.delete(key); else markedLines.add(key);
    docLine.classList.toggle('marked', markedLines.has(key));
    return;
  }
  const control = e.target.closest('[data-action]');
  if (!control || control.disabled) return;
  route(control.dataset.action, control.dataset.id || '').catch(error => feedback(error.message));
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') {
    const tile = e.target.closest('.tile-clickable[data-action]');
    if (tile) { e.preventDefault(); route(tile.dataset.action, tile.dataset.id || '').catch(err => feedback(err.message)); return; }
  }
  if (!state || state.phase !== 'presentation' || $('dialog').open || !permissions().moderate || e.target.closest('input,textarea,button,select')) return;
  if (e.key === 'ArrowLeft' && state.slideIndex > 0) route('slide-prev');
  if (e.key === 'ArrowRight' && state.slideIndex < state.slides.length - 1) route('slide-next');
});
document.addEventListener('mousemove', e => {
  if (!pointerOn || state?.phase !== 'presentation') return;
  const surface = $('slide-surface');
  if (!surface || !surface.contains(e.target)) return;
  let dot = surface.querySelector('.laser-dot');
  if (!dot) { dot = document.createElement('span'); dot.className = 'laser-dot'; surface.append(dot); }
  const rect = surface.getBoundingClientRect();
  dot.style.left = (e.clientX - rect.left) + 'px';
  dot.style.top = (e.clientY - rect.top) + 'px';
});
document.addEventListener('input', e => {
  const setupFormEl = e.target.closest('form#setup');
  if (!setupFormEl) return;
  setupDraft = formValues(setupFormEl);
});
document.addEventListener('submit', e => {
  if (!e.target.matches('form[data-form]')) return;
  e.preventDefault();
  submitted(e.target).catch(error => feedback(error.message));
});
$('settings').addEventListener('click', settingsView);
$('dialog-close').addEventListener('click', () => $('dialog').close());
$('dialog').addEventListener('close',()=>recognition?.abort());
$('fullscreen').addEventListener('click', async () => {
  try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
  catch { feedback('Brauzer to‘liq ekran rejimini ocholmadi.'); }
});
window.DfUI = {
  request: api,
  state: () => state,
  alert: feedback,
  updateMedia(value) {
    if(Object.keys(value).every(key=>JSON.stringify(local[key])===JSON.stringify(value[key])))return;
    Object.assign(local, value);
    if (!state) return;
    const motion = $('stage').querySelector('textarea:focus, input:focus, select:focus');
    if (motion) { renderDock(); window.defenseMedia?.paint(); return; }
    const {timer, ...stable} = state;
    signature = JSON.stringify([stable, local.liveIds, docZoom, docMarker, [...markedLines], pointerOn]);
    render();
  },
  icon,
};
window.defenseRoomUrl=roomUrl;
function judgeEntry(invitation){
  renderAiJudges('join');
  $('stage').innerHTML=`<section class="glass role-entrance"><h1>Ustoz-hakam sifatida kirish</h1>
    <form id="judge-entry" class="form-stack"><label class="field">Ismingiz<input name="name" required maxlength="100" autocomplete="name"></label>
    <button class="button primary">Himoyaga qo‘shilish</button></form><p role="status" id="join-notice"></p></section>`;
  $('judge-entry').onsubmit=async e=>{
    e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button');btn.disabled=true;
    try{
      const storage='defense-judge-device:'+personalId;
      let deviceKey=localStorage.getItem(storage);
      if(!deviceKey){deviceKey=crypto.randomUUID();localStorage.setItem(storage,deviceKey);}
      const result=await api(basePath+'/api/join-judge',{invitation,deviceKey,name:form.elements.name.value.trim()});
      const url=new URL(location.href);url.hash='participant='+result.participant;
      history.replaceState(null,'',url.href);location.reload();
    }catch(error){$('join-notice').textContent=error.message;btn.disabled=false;}
  };
}
if(personalId && fragment.get('taklif'))judgeEntry(fragment.get('taklif'));
else if(participantToken || personalId || roleMode==='ustoz')startPolling();
else entrance();

document.addEventListener('error', event => {
  const video=event.target;
  if(!(video instanceof HTMLVideoElement) || !video.classList.contains('sample-feed'))return;
  const fallback=video.dataset.fallback;
  if(fallback && video.getAttribute('src')!==fallback)video.src=fallback;
},true);

document.addEventListener('change', event => {
  const input = event.target.closest('.native-file input');
  if (input) input.closest('.native-file').querySelector('[data-chosen-file]').textContent =
    input.files[0]?.name || 'Fayl tanlanmagan';
});
