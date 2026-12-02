import { randomUUID } from 'node:crypto';

const questionTextKey=text=>text.trim().replace(/\s+/g,' ').toLocaleLowerCase('uz');

export function createLesson(room, students, json, finishRoom, removePeers, getRoster = () => [], initial = {}, saveReport = () => {}, saveState = () => {}) {
  const teacher = initial.teacher ?? randomUUID(), clients=new Map(), reader=initial.reader ?? randomUUID(), blocked=new Set(initial.blocked), removedBuiltins=new Set(initial.removedBuiltins), removedStudents=new Set(initial.removedStudents);
  const builtinIds = new Set(['malika','nodira','sherbek','aziz']);
  let scene=initial.scene ?? {elements:[],files:{},background:'#ffffff'}, revision=initial.revision ?? 0;
  let view=initial.view ?? 'gallery', end=initial.end ?? Date.now()+270000, remaining=initial.remaining ?? 270000;
  const reactions=new Map(Object.entries(initial.reactions || {})), messages=initial.messages?.slice(-100) ?? [];
  const questions=new Map((initial.questions || []).map(q=>[q.id,q]));
  const activeQuestions=new Map(initial.activeQuestions);
  const pendingKeys=new Map();
  for(const [id,question] of questions){
    if(!question.text || question.status!=='pending')continue;
    const key=question.studentId+':'+questionTextKey(question.text);
    const original=pendingKeys.get(key);
    if(!original){pendingKeys.set(key,id);continue;}
    questions.delete(id);
    if(activeQuestions.get(question.studentId)===id)activeQuestions.set(question.studentId,original);
  }
  const questionRequests=new Map(initial.questionRequests || []);
  const chatByStudent=new Map(initial.chatByStudent || []);
  let chatCount=initial.chatCount ?? messages.length, studentChatCount=initial.studentChatCount ?? 0;
  const epoch=randomUUID();
  const started=initial.started ?? Date.now();
  const defaultDuration=270000;
  let counted=initial.countedMs ?? 0;
  let timerStarted=end ? initial.timerStarted || end-Math.min(defaultDuration,remaining || defaultDuration) : 0;
  function timerActivity(now){
    return counted + (end && timerStarted ? Math.max(0,Math.min(end,now)-timerStarted) : 0);
  }
  let answered=initial.answered ?? 0, dismissed=initial.dismissed ?? 0;
  let version=initial.version ?? 0, nextQuestion=initial.nextQuestion ?? 0, closed=false;
  let title=initial.title || '', topics=initial.topics || [];
  let activeTopic=topics.includes(initial.activeTopic) ? initial.activeTopic : topics[0] || '';

  function activity(roster) {
    const raised=new Set(), understood=new Set();
    for(const member of roster){
      const status=reactions.get(member.id);
      if(status?.hand)raised.add(member.id);
      if(status?.ok)understood.add(member.id);
    }
    const written=new Map();
    let openQuestions=0;
    for(const q of questions.values()){
      if(!q.text || q.status!=='pending')continue;
      openQuestions++;
      written.set(q.studentId,(written.get(q.studentId)||0)+1);
    }
    return {present:roster.length,hands:raised.size,understood:understood.size,
      questions:answered+dismissed+openQuestions,openQuestions,answered,dismissed,
      chatCount,studentChatCount,
      byStudent:Object.fromEntries(roster.map(member=>[member.id,{chat:chatByStudent.get(member.id)||0,
        openQuestions:written.get(member.id)||0}]))};
  }

  function setHand(student, raised) {
    const reaction=reactions.get(student.id)||{};
    reaction.hand=raised;
    reactions.set(student.id,reaction);
    const active=questions.get(activeQuestions.get(student.id));
    if(raised && (!active || active.status!=='pending'))return openQuestion(student,'');
    if(!raised && active && !active.text) {
      questions.delete(active.id);
      activeQuestions.delete(student.id);
    }
  }

  function openQuestion(student,text) {
    const id=String(++nextQuestion);
    const entry={id,studentId:student.id,name:student.name,at:Date.now(),text,status:'pending'};
    questions.set(id,entry);
    activeQuestions.set(student.id,id);
    return entry;
  }

  function updateQuestion(student,text) {
    const active=questions.get(activeQuestions.get(student.id));
    if(active && active.status==='pending' && !active.text) active.text=text;
    else return openQuestion(student,text);
    return active;
  }

  function rememberQuestion(requestId, question) {
    if(!requestId)return;
    questionRequests.set(requestId,question.id);
    if(questionRequests.size>500)questionRequests.delete(questionRequests.keys().next().value);
  }

  function resolveQuestion(id,answer) {
    const entry=questions.get(String(id));
    if(!entry || entry.status!=='pending')return false;
    if(entry.text){if(answer)answered++;else dismissed++;}
    entry.status=answer?'answered':'closed';
    entry.answer=answer;
    entry.resolvedAt=Date.now();
    if(activeQuestions.get(entry.studentId)===entry.id){
      activeQuestions.delete(entry.studentId);
      const nextPending=[...questions.values()].find(q=>q.studentId===entry.studentId && q.status==='pending');
      if(nextPending)activeQuestions.set(entry.studentId,nextPending.id);
    }
    const reaction=reactions.get(entry.studentId);
    if(reaction && !activeQuestions.has(entry.studentId))reaction.hand=false;
    const completed=[...questions.values()].filter(q=>q.status!=='pending');
    while(completed.length>50)questions.delete(completed.shift().id);
    return true;
  }
  function snapshot() {
    const roster=getRoster();
    return {epoch,version,title,topics,activeTopic,view,end,remaining,questions:[...questions.values()],reactions:Object.fromEntries(reactions),messages,revision,removedBuiltins:[...removedBuiltins],removedStudents:[...removedStudents],roster,activity:activity(roster)};
  }
  function send(res,event,data) {
    if(res.writableEnded || res.destroyed)return clients.delete(res);
    try{res.write('event: '+event+'\ndata: '+JSON.stringify(data)+'\n\n');}
    catch{clients.delete(res);}
  }
  function broadcast(event,data) {for(const client of [...clients.keys()]) send(client,event,data);}
  function checkpoint(){
    saveState({...snapshot(),teacher,reader,scene,started,countedMs:counted,timerStarted,answered,dismissed,nextQuestion,
      students:[...students],blocked:[...blocked],activeQuestions:[...activeQuestions],
      questionRequests:[...questionRequests],chatCount,studentChatCount,chatByStudent:[...chatByStudent]});
  }
  function sync(){version++;checkpoint();broadcast('lesson',snapshot());}
  return {teacher,reader,blocked,checkpoint,syncRoster:sync,async handle(req,res,url) {
    if(closed || url.searchParams.get('room')!==room) return json(res,410,{error:'Dars yakunlangan yoki topilmadi.'});
    if(url.pathname==='/api/events' && req.method==='GET') {
      const access=url.searchParams.get('access');
      const member=[...students.values()].find(s=>s.reader===access);
      if(access!==reader && !member)return json(res,403,{error:'Sinfga qayta kiring.'});
      res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','Connection':'keep-alive'});
      clients.set(res,member?.id);send(res,'lesson',snapshot());send(res,'board',scene);
      const beat=setInterval(()=>{if(res.writableEnded||res.destroyed){clearInterval(beat);clients.delete(res);return;}try{res.write(': ping\n\n');}catch{clearInterval(beat);clients.delete(res);}},15000);
      beat.unref?.();
      const cleanup=()=>{clearInterval(beat);clients.delete(res);};
      res.on('close',cleanup);res.on('error',cleanup);return;
    }
    if(url.pathname==='/api/lesson' && req.method==='GET'){
      const access=req.headers.authorization?.replace(/^Bearer /,'');
      if(access!==teacher && !students.has(access))return json(res,403,{error:'Ruxsat yo‘q.'});
      return json(res,200,url.searchParams.get('board')==='1'?{...snapshot(),scene}:snapshot());
    }
    if(req.method!=='POST'||req.headers['content-type']!=='application/json')return json(res,400,{});
    const host=req.headers.authorization==='Bearer '+teacher;
    let body='',size=0;
    for await(const chunk of req){size+=chunk.length;if(size>24*1024*1024)return json(res,413,{error:'Doska fayli juda katta.'});body+=chunk;}
    let d;try{d=JSON.parse(body)}catch{return json(res,400,{})}
    if(closed)return json(res,410,{error:'Dars yakunlangan.'});
    if(!d || typeof d!=='object')return json(res,400,{});
    const student=students.get(d.key);
    if(!host && !student)return json(res,403,{error:'Ruxsat yo‘q.'});
    if(d.action==='remove' && host){
      const entry=[...students].find(([,s])=>s.id===d.studentId);
      if(entry){
        const [key,s]=entry;
        blocked.add(key);removedStudents.add(s.id);students.delete(key);reactions.delete(s.id);
        for(const q of questions.values())if(q.studentId===s.id && q.status==='pending')resolveQuestion(q.id,'');
        removePeers(key);
        for(const [client,id] of clients)if(id===s.id){send(client,'dismiss','removed');client.end();clients.delete(client);}
        sync();return json(res,200,{ok:true,state:snapshot()});
      }
      if(builtinIds.has(d.studentId)){
        removedBuiltins.add(d.studentId);
        sync();return json(res,200,{ok:true});
      }
      return json(res,404,{error:'Talaba sinfdan chiqib ketgan.'});
    }
    if(d.action==='finish' && host){
      const pending=[...questions.values()].filter(q=>q.text && q.status==='pending').map(q=>q.text);
      const ended=Date.now();
      try { saveReport({started,ended,durationMs:timerActivity(ended),title,topics,answered,dismissed,pending,chatCount,studentChatCount,
        participants:new Set([...students.values()].map(student=>student.id).concat([...removedStudents])).size}); }
      catch { return json(res,503,{error:'Hisobot saqlanmadi. Dars ochiq, qayta urinib ko‘ring.'}); }
      closed=true;
      for(const client of clients.keys()){send(client,'dismiss','ended');client.end();}
      clients.clear();finishRoom();return json(res,200,{ok:true});
    }
    if(d.action==='details' && host) {
      if(typeof d.title!=='string' || d.title.trim().length>120 || !Array.isArray(d.topics) ||
          d.topics.length>12 || d.topics.some(topic=>typeof topic!=='string' || topic.trim().length>100)){
        return json(res,400,{error:'Mavzu va bosqichlar uzunligini tekshiring.'});
      }
      title=d.title.trim();
      topics=[...new Set(d.topics.map(topic=>topic.trim()).filter(Boolean))];
      if(!topics.includes(activeTopic))activeTopic=topics[0] || '';
    } else if(d.action==='topic' && host) {
      if(!topics.includes(d.topic))return json(res,400,{error:'Dars bosqichlaridan birini tanlang.'});
      activeTopic=d.topic;
    } else if(d.action==='board' && host && Array.isArray(d.scene?.elements)) {
      if(d.revision!==revision)return json(res,409,{error:'Doska boshqa oynada yangilandi.',scene,revision});
      scene=d.scene;revision++;sync();broadcast('board',scene);return json(res,200,{revision,state:snapshot()});
    } else if(d.action==='view' && host && ['gallery','board','teacher'].includes(d.view))view=d.view;
    else if(d.action==='timer' && host) {
      const now=Date.now();
      if(d.command==='pause' && end){counted=timerActivity(now);remaining=Math.max(0,end-now);end=0;timerStarted=0;}
      else if(d.command==='reset'){counted=timerActivity(now);remaining=defaultDuration;end=now+remaining;timerStarted=now;}
      else if(d.command==='start' && !end && remaining>0){timerStarted=now;end=now+remaining;}
      else if(d.command==='start' && (end && end<=now || !end && !remaining)){
        counted=timerActivity(now);remaining=defaultDuration;end=now+remaining;timerStarted=now;
      }
    } else if(d.action==='reaction' && student && ['hand','ok'].includes(d.kind)) {
      if(typeof d.value!=='boolean')return json(res,400,{error:'Holat noto‘g‘ri.'});
      if(d.kind==='hand')setHand(student,d.value);
      else {
        const state=reactions.get(student.id)||{};
        state.ok=d.value;reactions.set(student.id,state);
      }
    } else if(d.action==='question' && student) {
      const text=typeof d.text==='string'?d.text.trim():'';
      if(!text || text.length>600)return json(res,400,{error:'Savol 1–600 ta belgidan iborat bo‘lishi kerak.'});
      const requestId=typeof d.requestId==='string' && /^[a-f\d-]{36}$/i.test(d.requestId) ? student.id+':'+d.requestId : '';
      const key=questionTextKey(text);
      const existing=[...questions.values()].find(q=>q.studentId===student.id && q.status==='pending' &&
        q.text && questionTextKey(q.text)===key);
      if(requestId && questionRequests.has(requestId))return json(res,200,{state:snapshot()});
      if(existing){
        if(requestId){rememberQuestion(requestId,existing);checkpoint();}
        return json(res,200,{state:snapshot()});
      }
      const latest=updateQuestion(student,text);
      setHand(student,true);
      rememberQuestion(requestId,latest);
    } else if(d.action==='resolve-question' && host) {
      const answer=typeof d.answer==='string'?d.answer.trim():'';
      if(answer.length>600)return json(res,400,{error:'Javob 600 belgidan oshmasligi kerak.'});
      if(!resolveQuestion(d.id,answer))return json(res,409,{error:'Bu savol allaqachon yopilgan.'});
    } else if(d.action==='chat' && typeof d.text==='string' && d.text.trim()) {
      chatCount++;
      if(student){studentChatCount++;chatByStudent.set(student.id,(chatByStudent.get(student.id)||0)+1);}
      messages.push({name:host?'O‘qituvchi':student.name,text:d.text.trim().slice(0,600)});if(messages.length>100)messages.shift();
    } else return json(res,403,{});
    sync();json(res,200,{revision,state:snapshot()});
  }};
}
