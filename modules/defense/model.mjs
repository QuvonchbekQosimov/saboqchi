import { randomUUID } from 'node:crypto';

export const ROLES = ['chair', 'opponent', 'council', 'supervisor', 'secretary', 'candidate'];
export const VOTERS = new Set(['chair', 'opponent', 'council', 'supervisor']);
const OPEN_PHASES = new Set(['presentation', 'council', 'questions', 'documents']);
const CHOICES = ['yes', 'no', 'abstain'];
const CRITERIA = ['novelty', 'impact', 'speech'];
const DEFAULT_SECONDS = 1200;

export class DefenseError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function reject(message, status = 400) {
  throw new DefenseError(status, message);
}

function text(value, label, max, optional = false) {
  if (optional && (value === undefined || value === '')) return '';
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    reject(label + ' ' + max + ' belgidan oshmasligi va kiritilishi kerak.');
  }
  return value.trim();
}

function locate(list, id, label) {
  const item = list.find(entry => entry.id === id);
  if (!item) reject(label + ' topilmadi.', 404);
  return item;
}

function required(allowed, message = 'Bu amal uchun ruxsat yetarli emas.') {
  if (!allowed) reject(message, 403);
}

export function fresh(roomSettings = {}) {
  return {
    revision: 0,
    phase: 'setup',
    title: '',
    candidate: '',
    institution: '',
    members: [],
    slides: [],
    slideIndex: 0,
    documents: [],
    questions: [],
    pinnedQuestionId: null,
    voters: [],
    votes: {},
    timer: { duration: DEFAULT_SECONDS, remainingMs: DEFAULT_SECONDS * 1000, endsAt: null },
    result: null,
    recording: false,
    startedAt: null,
    ...roomSettings,
  };
}

export function preparePersonalRoom(state) {
  if(state.judgeInvites)return false;
  state.judgeInvites=[];
  if(state.judgeInvitation){
    delete state.judgeInvitation;
    return true;
  }
  state.aiJudges=[
    {id:'ai-method',name:'AI hakam · Metodika',clip:'male'},
    {id:'ai-evidence',name:'AI hakam · Natijalar',clip:'female'}
  ];
  if(OPEN_PHASES.has(state.phase)){
    const prompts=[ '«'+state.title+'» mavzusini o‘rganishda qaysi usulni tanladingiz va nega?',
      'Asosiy xulosangizni qaysi natija yoki misol tasdiqlaydi?'];
    for(const [index,judge] of state.aiJudges.entries()){
      state.questions.push({id:randomUUID(),author:judge.name,authorId:judge.id,text:prompts[index],
        status:'pending',answer:'',createdAt:new Date().toISOString()});
    }
  }
  return true;
}

export function joinJudge(state, invitation, deviceKey, name) {
  const slot=state.judgeInvites?.find(invite=>invite.token===invitation);
  required(slot,'Taklif havolasi yaroqsiz yoki bekor qilingan.');
  required(typeof deviceKey==='string' && /^[a-f0-9-]{36}$/i.test(deviceKey),'Qurilma kaliti yaroqsiz.');
  if(slot.memberId){
    const previous=locate(state.members,slot.memberId,'Hakam');
    required(previous.deviceKey===deviceKey,'Bu shaxsiy taklif boshqa qurilmada ishlatilgan.');
    return previous;
  }
  required(!state.members.some(member=>member.deviceKey===deviceKey),'Siz bu xonaga avval qo‘shilgansiz.');
  if(['voting','result'].includes(state.phase))reject('Ovoz berish boshlangan. Yangi hakam qo‘shib bo‘lmaydi.',409);
  editMember(state,{name,role:slot.role});
  const member=state.members.at(-1);
  member.deviceKey=deviceKey;
  slot.memberId=member.id;
  state.revision++;
  return member;
}

export function rights(actor) {
  const operator = actor.role === 'operator';
  const moderate = operator || actor.role === 'chair';
  return {
    manageMembers: operator,
    moderate,
    record: moderate,
    editMaterials: moderate || actor.role === 'secretary' || actor.role === 'candidate',
    answer: actor.role === 'candidate' || (moderate && !actor.personal),
    ask: operator || actor.role !== 'candidate',
    vote: VOTERS.has(actor.role),
  };
}

export function clock(timer, now = Date.now()) {
  const remainingMs = timer.endsAt ? Math.max(0, timer.endsAt - now) : timer.remainingMs;
  return { ...timer, remainingMs, running: Boolean(timer.endsAt && remainingMs > 0) };
}

function editMember(state, payload, member) {
  const name = text(payload.name, 'A’zo ismi', 100);
  const role = payload.role;
  const affiliation = text(payload.affiliation ?? '', 'Ilmiy daraja / lavozim', 120, true);
  if (!ROLES.includes(role)) reject('A’zoning rolini tanlang.');
  if ((role === 'chair' || role === 'candidate') &&
      state.members.some(person => person.role === role && person.id !== member?.id)) {
    reject('Bu rolga allaqachon ishtirokchi tayinlangan.', 409);
  }
  if (state.members.some(person => person.id !== member?.id && person.role === role &&
      person.name.toLocaleLowerCase('uz') === name.toLocaleLowerCase('uz'))) {
    reject('Shu ism va roldagi a’zo ro‘yxatda bor.', 409);
  }
  if (member) Object.assign(member, { name, role, affiliation });
  else state.members.push({ id: randomUUID(), name, role, affiliation, inviteToken: randomUUID() });
  if (role === 'candidate') state.candidate = name;
}

function changePhase(state, phase, now) {
  if (phase === state.phase) return;
  if (state.phase === 'setup') {
    if (phase !== 'presentation') reject('Avval himoyani boshlang.', 409);
    if (!state.title || !state.candidate) reject('Mavzu va himoyachi ismini kiriting.');
    state.startedAt = new Date(now).toISOString();
  } else if (state.phase === 'voting') {
    if (!OPEN_PHASES.has(phase) || Object.keys(state.votes).length) {
      reject('Ovozlar qabul qilingach, bosqichni o‘zgartirib bo‘lmaydi.', 409);
    }
    state.voters = [];
  } else if (phase === 'voting') {
    const voters = state.members.filter(member => VOTERS.has(member.role)).map(member => member.id);
    if (!voters.length) reject('Ovoz berish uchun kamida bitta hay’at a’zosini qo‘shing.');
    state.voters = voters;
    state.votes = {};
    state.votingPaused = false;
  } else if (!OPEN_PHASES.has(phase)) {
    reject('Ushbu bosqichga o‘tish mumkin emas.', 409);
  }
  if (phase === 'voting') {
    state.timer.remainingMs = clock(state.timer, now).remainingMs;
    state.timer.endsAt = null;
  }
  state.phase = phase;
}

function setClock(state, { command, seconds }, now) {
  const current = clock(state.timer, now);
  if (command === 'pause') {
    state.timer.remainingMs = current.remainingMs;
    state.timer.endsAt = null;
  } else if (command === 'start') {
    if (current.running) return;
    if (current.remainingMs <= 0) reject('Vaqt tugagan. Taymerni qayta o‘rnating.', 409);
    state.timer.endsAt = now + current.remainingMs;
  } else if (command === 'reset') {
    const duration = seconds === undefined || seconds === '' ? state.timer.duration : Number(seconds);
    if (!Number.isInteger(duration) || duration < 1 || duration > 14400) {
      reject('Davomiylik 1 soniyadan 4 soatgacha bo‘lishi kerak.');
    }
    state.timer = { duration, remainingMs: duration * 1000, endsAt: null };
  } else reject('Taymer buyrug‘i topilmadi.');
}

function updateMaterial(state, payload, upload, isSlide, mode) {
  const list = isSlide ? state.slides : state.documents;
  const item = mode === 'add' ? { id: randomUUID() } : locate(list, payload.id, 'Material');
  if (mode === 'remove') {
    const selected = state.slides[state.slideIndex];
    list.splice(list.indexOf(item), 1);
    if (isSlide) {
      const shifted = state.slides.indexOf(selected);
      state.slideIndex = shifted >= 0 ? shifted : Math.max(0, Math.min(state.slideIndex, list.length - 1));
    }
    return;
  }
  const title = text(payload.title, 'Material nomi', 180);
  const field = isSlide ? 'content' : 'text';
  const body = payload[field] === undefined ? item[field] || '' : text(payload[field], 'Material matni', 24000, true);
  const kind = !isSlide && text(payload.type ?? item.type ?? 'Hujjat', 'Hujjat turi', 60);
  const verdict = !isSlide ? text(payload.verdict ?? item.verdict ?? '', 'Taqriz xulosasi', 40, true) : undefined;
  if (!body && !payload.data && (!item.assetId || payload.clearFile)) reject('Matn yoki fayl qo‘shing.');
  const media = payload.data ? upload(payload) : payload.clearFile
    ? { assetId: undefined, fileName: undefined, contentType: undefined, evidence:undefined }
    : {};
  Object.assign(item, { title, [field]: body, ...(isSlide ? {} : { type: kind, ...(verdict ? { verdict } : { verdict: '' }) }), ...media });
  if (mode === 'add') list.push(item);
}

function ask(state, { author, text: message }, actor, now) {
  required(OPEN_PHASES.has(state.phase), 'Savollar himoya davomida qabul qilinadi.');
  const member = actor.memberId
    ? locate(state.members, actor.memberId, 'Savol muallifi')
    : author
      ? locate(state.members, author, 'Savol muallifi')
      : null;
  const entry = {
    id: randomUUID(),
    author: member?.name || 'Tashkilotchi',
    authorId: member?.id ?? null,
    text: text(message, 'Savol', 4000),
    status: 'pending',
    answer: '',
    createdAt: new Date(now).toISOString(),
  };
  state.questions.push(entry);
  if (!state.pinnedQuestionId) state.pinnedQuestionId = entry.id;
}

function castVote(state, payload, actor) {
  const id = actor.memberId;
  if (state.phase !== 'voting') reject('Ovoz berish bosqichi ochiq emas.', 409);
  if(state.votingPaused)reject('Ovoz berish vaqtincha to‘xtatilgan.',409);
  required(id && state.voters.includes(id) && (!payload.memberId || payload.memberId === id));
  if (Object.hasOwn(state.votes, id)) reject('Sizning ovozingiz allaqachon qabul qilingan.', 409);
  if (!CHOICES.includes(payload.choice)) reject('Ovoz berish variantini tanlang.');
  let ratings;
  if (payload.ratings !== undefined && payload.ratings !== null) {
    ratings = {};
    for (const field of CRITERIA) {
      const value = payload.ratings[field];
      if (!Number.isInteger(value) || value < 1 || value > 5) reject('Mezon baholari 1 dan 5 gacha bo‘lishi kerak.');
      ratings[field] = value;
    }
  }
  state.votes[id] = { choice: payload.choice, ...(ratings ? { ratings } : {}) };
}

function finalize(state, now, allowQuorum) {
  const votes = Object.values(state.votes);
  const quorum=Math.floor(state.voters.length/2)+1;
  if(state.phase!=='voting' || state.votingPaused || !state.voters.length ||
      (votes.length!==state.voters.length && (!allowQuorum || votes.length<quorum))){
    reject('Natijani tasdiqlash uchun ovoz berish ochiq va kvorum yetarli bo‘lishi kerak.',409);
  }
  const counts = Object.fromEntries(CHOICES.map(choice => [choice, votes.filter(ballot => ballot.choice === choice).length]));
  const threshold = quorum;
  const scores = votes.filter(vote => vote.ratings).map(vote => vote.ratings);
  const criteria = scores.length
    ? Object.fromEntries(CRITERIA.map(field => [field, Math.round(scores.reduce((sum, score) => sum + score[field], 0) * 10 / scores.length) / 10]))
    : null;
  state.result = {
    ...counts, threshold, total: votes.length, passed: counts.yes >= threshold, criteria, absent: state.voters.length - votes.length,
    finalizedAt: new Date(now).toISOString(),
  };
  state.phase = 'result';
  state.recording = false;
}

export function apply(state, payload, actor, upload, now = Date.now()) {
  if (!payload || Array.isArray(payload) || typeof payload !== 'object') reject('So‘rov noto‘g‘ri.');
  const permission = rights(actor);
  const { action, id } = payload;
  if (action === 'reset') {
    required(permission.manageMembers);
    if (!['setup', 'result'].includes(state.phase)) reject('Faol himoyani avval yakunlang.', 409);
    return fresh({
      title: state.title, candidate: state.candidate, institution: state.institution,
      members: state.members, slides: state.slides, documents: state.documents,
      timer: { duration: state.timer.duration, remainingMs: state.timer.duration * 1000, endsAt: null },
    });
  }
  if (state.phase === 'result') reject('Tasdiqlangan natija o‘zgartirilmaydi.', 409);
  if (['setup', 'addMember', 'updateMember', 'removeMember'].includes(action)) {
    required(permission.manageMembers);
    if (state.phase === 'voting') reject('Ovoz berish paytida hay’at tarkibi o‘zgarmaydi.', 409);
    if (action === 'setup') {
      state.title = text(payload.title, 'Himoya mavzusi', 250);
      state.candidate = text(payload.candidate, 'Himoyachi ismi', 100);
      state.institution = text(payload.institution, 'Muassasa', 150, true);
      const candidate = state.members.find(person => person.role === 'candidate');
      if (candidate) candidate.name = state.candidate;
    } else if (action === 'addMember') editMember(state, payload);
    else {
      const member = locate(state.members, id, 'Hay’at a’zosi');
      if (action === 'updateMember') editMember(state, payload, member);
      else state.members.splice(state.members.indexOf(member), 1);
    }
  } else if(action==='judge-invite' || action==='revoke-invite'){
    required(actor.personal && actor.role==='candidate');
    if(!OPEN_PHASES.has(state.phase))reject('Ovoz berishdan oldin takliflarni boshqaring.',409);
    if(action==='judge-invite'){
      required(['chair','council'].includes(payload.role),'Hakam rolini tanlang.');
      const invites=state.judgeInvites;
      if(invites.length>=30)reject('Takliflar soni chegaraga yetdi.');
      if(payload.role==='chair' && (state.members.some(m=>m.role==='chair') || invites.some(i=>i.role==='chair')))
        reject('Rais uchun taklif allaqachon bor.',409);
      invites.push({token:randomUUID(),role:payload.role,label:text(payload.label,'Taklif nomi',100),memberId:null});
    }else{
      const slot=state.judgeInvites.find(invite=>invite.token===payload.token);
      if(!slot)reject('Taklif topilmadi.',404);
      state.judgeInvites=state.judgeInvites.filter(invite=>invite!==slot);
      if(slot.memberId)state.members=state.members.filter(member=>member.id!==slot.memberId);
    }
  } else if(action==='pause-vote' || action==='resume-vote'){
    required(permission.moderate);
    if(state.phase!=='voting')reject('Ovoz berish ochiq emas.',409);
    state.votingPaused=action==='pause-vote';
  } else if (action === 'setPhase') {
    required(permission.moderate);
    changePhase(state, payload.phase, now);
  } else if (action === 'timer') {
    required(permission.moderate);
    setClock(state, payload, now);
  } else if (action === 'slide') {
    required(permission.moderate || (actor.role === 'candidate' && state.phase === 'presentation'));
    if (state.phase === 'voting') reject('Ovoz berish vaqtida slaydlar o‘zgarmaydi.',409);
    if (!Number.isInteger(payload.index) || payload.index < 0 || payload.index >= state.slides.length) reject('Slayd topilmadi.', 404);
    state.slideIndex = payload.index;
  } else if (/^(add|update|remove)(Slide|Document)$/.test(action)) {
    const isSlide = action.endsWith('Slide');
    required(isSlide ? permission.moderate || actor.role==='candidate' : permission.editMaterials);
    if (state.phase === 'voting') reject('Ovoz berish vaqtida materiallar o‘zgarmaydi.', 409);
    updateMaterial(state, payload, upload, isSlide, action.replace(/(Slide|Document)$/, ''));
  } else if (action === 'chat') {
    if(!OPEN_PHASES.has(state.phase))reject('Bu bosqichda chat yopiq.',409);
    state.messages=[...(state.messages||[]).slice(-99),{name:actor.name,text:text(payload.text,'Xabar',1000),at:now}];
  } else if (action === 'ask') {
    required(permission.ask);
    ask(state, payload, actor, now);
  } else if (action === 'pinQuestion') {
    required(permission.moderate);
    if (id) locate(state.questions, id, 'Savol');
    state.pinnedQuestionId = id || null;
  } else if (action === 'answer' || action === 'resolve') {
    required(action === 'answer' ? permission.answer : permission.moderate);
    if (!OPEN_PHASES.has(state.phase)) reject('Savol-javob bosqichi faol emas.', 409);
    const question = locate(state.questions, id, 'Savol');
    if (question.status === 'resolved') reject('Savol allaqachon yopilgan.', 409);
    if (action === 'answer') question.answer = text(payload.answer, 'Javob', 8000);
    question.status = action === 'answer' ? 'answered' : 'resolved';
    question.answeredAt = new Date(now).toISOString();
    if (action === 'resolve' && state.pinnedQuestionId === question.id) {
      state.pinnedQuestionId = state.questions.find(q => q.status === 'pending' && q.id !== question.id)?.id ?? null;
    }
  } else if (action === 'vote') castVote(state, payload, actor);
  else if (action === 'finalize') {
    required(permission.moderate);
    finalize(state, now, payload.allowQuorum===true);
  } else if (action === 'recording') {
    required(permission.record);
    // This is the shared indicator of the operator's capture state.
    if (typeof payload.enabled !== 'boolean') reject('Yozuv holati noto‘g‘ri.');
    state.recording = payload.enabled;
  } else reject('Amal topilmadi.', 404);
  return state;
}

export function publicState(state, viewer, inviteOrigin) {
  const { voters, votes, members, slides, documents, judgeInvitation, judgeInvites, ownerId, councilSignature, ...rest } = state;
  const permission = rights(viewer);
  const ownVote = viewer.memberId ? votes[viewer.memberId] : undefined;
  const material = ({ assetId, evidence, ...item }) => ({
    ...(evidence ? {sourcePages:evidence.pages.length,sourceTruncated:Boolean(evidence.truncated)} : {}),
    ...item,
    ...(assetId ? { assetUrl: '/api/assets/' + assetId } : {}),
  });
  return {
    ...rest,
    members: members.map(({ inviteToken, deviceKey, ...member }) => (permission.manageMembers ? { ...member, inviteToken } : member)),
    slides: slides.map(material),
    documents: documents.map(material),
    ...(viewer.personal && viewer.role === 'candidate' ? {
      judgeInvites: judgeInvites || []
    } : {}),
    viewer: { ...viewer, permissions: permission },
    inviteOrigin,
    timer: clock(state.timer),
    ballot: {
      submitted: Object.keys(votes).length,
      paused: Boolean(state.votingPaused),
      quorum: Math.floor(voters.length/2)+1,
      total: voters.length,
      votedIds: Object.keys(votes),
      voterIds: voters,
      canVote: state.phase === 'voting' && !state.votingPaused && voters.includes(viewer.memberId) && !ownVote,
      myChoice: ownVote?.choice ?? null,
      votes: state.result ? { yes: state.result.yes, no: state.result.no, abstain: state.result.abstain } : null,
    },
  };
}

export function minutes(state) {
  if (state.phase !== 'result') reject('Bayonnoma natija tasdiqlangandan so‘ng ochiladi.', 409);
  return {
    title: state.title, candidate: state.candidate, institution: state.institution,
    startedAt: state.startedAt, finalizedAt: state.result.finalizedAt,
    members: state.members.map(({ name, role }) => ({ name, role })),
    questions: state.questions.filter(question => !state.aiJudges?.some(judge => judge.id === question.authorId))
      .map(({ author, text, status, answer }) => ({ author, text, status, answer })),
    result: state.result,
  };
}
