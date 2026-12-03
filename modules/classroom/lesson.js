const lesson=window.lesson=(()=>{
 const el=id=>document.getElementById(id);
 const frame=el('whiteboard'), panel=el('lesson-panel'), board=el('board-view');
 let room,token,key,self,events,state={},scene={elements:[],files:{},background:'#ffffff'},pending,busy=false,rev=0,scheduled,ready=false, exiting=false, finishing=false;
 const removing=new Set();
 let boardWrite=null,boardRetry=null,boardConflict=null,boardDelay=500,boardNotice='';
 const recover=el('recover-board');
 let selectedQuestion=null, panelSignature='', polling=false, needsRefresh=false, sceneRevision=-1, refreshTimer;
 let questionDraft=null, sendingQuestion=false;
 const openBoardOnLoad=new URLSearchParams(location.search).get('doska')==='1';
 const guest=!!new URLSearchParams(location.search).get('join');
 async function post(data){
   let res;
   try{
     res=await fetch('/laboratoriyalar/sinf/api/lesson?room='+encodeURIComponent(room),{method:'POST',headers:{'Content-Type':'application/json','Authorization':token?'Bearer '+token:''},
       body:JSON.stringify({...data,key}),signal:AbortSignal.timeout(data.action==='board'?20000:6000)});
   }catch{throw Object.assign(Error('Serverga ulanib bo‘lmadi.'),{retryable:true});}
   if(!res.ok){
     const err=await res.json().catch(()=>({}));
     if(res.status===401 && err.code==='account-required')window.classroomLogin?.();
     const wait=Number(res.headers.get('Retry-After'));
     throw Object.assign(Error(err.error||'Ulanishni tekshiring.'),{status:res.status,revision:err.revision,
       retryable:res.status>=500 || res.status===408 || res.status===429,retryAfter:Number.isFinite(wait)?Math.max(0,wait)*1000:0});
   }
   const result=await res.json();
   if(result?.state && data.action!=='board')applyState(result.state);
   return result;
 }
 async function act(data){try{await post(data)}catch(e){showToast(e.message)}}
 function syncNotice(text){
   if(text!==undefined)el('connection-state').textContent=text;
   el('sync-state').textContent=boardNotice;
 }
 function boardMessage(text){boardNotice=text;syncNotice();}
 function scheduleBoard(delay=0){
   clearTimeout(scheduled);scheduled=null;
   if(!navigator.onLine || boardConflict || exiting)return;
   scheduled=setTimeout(()=>{scheduled=null;void flush();},delay);
 }
 function flush(){
   if(boardWrite)return boardWrite;
   if((!pending && !boardRetry) || boardConflict || exiting || !navigator.onLine)return null;
   clearTimeout(scheduled);scheduled=null;
   busy=true;
   const sending=boardRetry || {scene:pending,revision:rev,writeId:crypto.randomUUID()};
   if(!boardRetry)pending=null;
   let retryDelay=120;
   boardWrite=(async()=>{
     try{
       const result=await post({action:'board',...sending});
       rev=result.revision;sceneRevision=Math.max(sceneRevision,rev);
       boardRetry=null;boardDelay=500;boardMessage('');
       return true;
     }catch(error){
       if(error.status===409 && Number.isInteger(error.revision)){
         boardRetry=null;pending??=sending.scene;boardConflict={revision:error.revision,overwrite:true};
         recover.hidden=false;
         boardMessage('Doska boshqa oynada yangilandi. Sizning chizmangiz ushbu oynada saqlandi.');
       }else if(error.retryable || !error.status){
         boardRetry=sending;
         retryDelay=Math.max(boardDelay,Math.min(error.retryAfter||0,60000));
         boardDelay=Math.min(boardDelay*2,8000);
         boardMessage('Chizma ushbu oynada. Aloqa tiklanganda sinfga yuboriladi.');
       }else{
         boardRetry=null;pending??=sending.scene;boardConflict={revision:rev,overwrite:false};
         recover.hidden=false;boardMessage(error.message);
       }
       return false;
     }finally{
       busy=false;boardWrite=null;
       if((pending || boardRetry) && !finishing)scheduleBoard(retryDelay);
     }
   })();
   return boardWrite;
 }
 recover.onclick=()=>{
   if(!boardConflict || (boardConflict.overwrite && !confirm('Boshqa oynadagi doskani ushbu chizma bilan almashtirasizmi?')))return;
   rev=boardConflict.revision;boardConflict=null;recover.hidden=true;boardMessage('');
   scheduleBoard();
 };
 const compact=matchMedia('(max-width:900px),(max-height:530px)');
 // Keep the iframe mounted when a rotation crosses the breakpoint.
 function positionBoard(){
   const dock=document.querySelector('[data-purpose="floating-dock"]');
   if(guest && !dock.parentNode.contains(board))dock.before(board);
   if(!compact.matches && el('reader-mode').getAttribute('aria-pressed')==='true')el('reader-mode').click();
   el('reader-mode').hidden=!(guest && compact.matches);
   el('back-gallery').textContent=guest && compact.matches?'Talabalar':'Talabalarga qaytish';
   el('save-board').textContent=guest && compact.matches?'Saqlash':'PNG saqlash';
 }
 compact.addEventListener('change',positionBoard);
 el('reader-mode').onclick=()=>{
   const active=frame.contentWindow?.toggleReading?.();
   el('reader-mode').setAttribute('aria-pressed',String(!!active));
   el('reader-mode').textContent=active?'Ustozga ergashish':'Yaqinlashtirish';
 };
 function display(view){
   if(el('student-dialog').open)el('student-dialog').close();
   positionBoard();
   board.hidden=view!=='board';el('speaker-view').hidden=view!=='teacher';
   document.body.dataset.lessonView=view;
   if(view==='board' && ready && !frame.hasAttribute('src'))frame.src='/board/index.html';
   if(guest){
     const feed=el('teacher-feed');
     (view==='board'?el('board-teacher'):el('speaker-view')).prepend(feed);
   }
   if(view==='board')setTimeout(()=>frame.contentWindow?.dispatchEvent(new Event('resize')),50);
 }
 function drawState(){
   const removed=new Set(state.removedBuiltins||[]);
   for(const card of document.querySelectorAll('#participants-grid [data-student-id]')){
     if(!card.hasAttribute('data-guest') && removed.has(card.dataset.studentId))card.remove();
   }
   const dlg=el('student-dialog');
   if(dlg.open && !document.querySelector('#participants-grid [data-student-id="'+CSS.escape(dlg.dataset.studentId||'')+'"]'))dlg.close();
   const queue=(state.questions||[]).filter(q=>q.status==='pending');
   const count=el('question-count');
   count.hidden=!queue.length;count.textContent=queue.length;
   const mine=state.reactions?.[self]||{};
   for(const kind of ['hand','ok'])el('react-'+kind).setAttribute('aria-pressed',String(!!mine[kind]));
   el('react-hand').title=mine.hand?'Qo‘lni tushirish':'Qo‘l ko‘tarish';
   el('react-hand').setAttribute('aria-label',el('react-hand').title);
   el('react-hand').querySelector('span').textContent=el('react-hand').title;
   for(const card of document.querySelectorAll('[data-guest]')){
     const s=state.reactions?.[card.dataset.studentId]||{};let label=card.querySelector('.actual-reaction');
     if(!s.hand&&!s.ok){label?.remove();continue;}
     if(!label){label=document.createElement('span');label.className='actual-reaction reaction-chip';card.append(label);}
     const position=queue.findIndex(q=>q.studentId===card.dataset.studentId)+1;
     label.textContent=[s.hand?'Qo‘l ko‘tardi'+(position?' · '+position:''):'',s.ok?'Tushundim':''].filter(Boolean).join(' · ');
   }
   renderPlan();
   if(panel.open)panelContent();
 }
 function renderPlan(){
   const summary=el('lesson-plan');
   const topics=state.topics||[];
   summary.hidden=!state.title && !topics.length;
   el('live-title').textContent=state.title || 'Dars rejasi';
   summary.title=state.title || 'Dars rejasi';
   el('live-topic').textContent=state.activeTopic ? (topics.indexOf(state.activeTopic)+1)+' / '+topics.length+' · '+state.activeTopic : '';
   const panel=el('lesson-plan-dialog');
   if(!panel.open)return;
   el('lesson-plan-title').textContent=state.title || 'Dars rejasi';
   const list=el('lesson-stages');
   const signature=JSON.stringify([topics,state.activeTopic,!!token]);
   if(list.dataset.signature===signature)return;
   list.dataset.signature=signature;
   list.replaceChildren(...topics.map(topic=>{
     const item=document.createElement('li');
     if(topic===state.activeTopic)item.setAttribute('aria-current','step');
     if(token && topic!==state.activeTopic){
       const button=document.createElement('button');
       button.type='button';button.className='secondary';button.textContent=topic;
       button.onclick=()=>act({action:'topic',topic});
       item.append(button);
     }else item.textContent=topic;
     return item;
   }));
   el('lesson-stages-empty').hidden=topics.length>0;
 }
 el('lesson-plan').onclick=()=>{el('lesson-plan-dialog').showModal();renderPlan();};
 el('close-lesson-plan').onclick=()=>el('lesson-plan-dialog').close();
 function remaining(){return Math.max(0,Math.ceil((state.end?state.end-Date.now():state.remaining||0)/1000));}
 function tick(){if(!room)return;const n=remaining();el('class-timer').textContent=String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
 function panelContent(){
   const content=el('lesson-content');
   const type=panel.dataset.type;
   if(type==='questions'){
     renderQuestions(content);
     return;
   }
   if(type==='stats'){
     renderStats(content);
     return;
   }
   content.replaceChildren();
   if(type==='chat'){if(!state.messages?.length)content.textContent='Hozircha xabar yo‘q.';for(const m of state.messages||[]){const p=document.createElement('p');p.textContent=m.name+' · '+m.text;content.append(p);}content.scrollTop=content.scrollHeight;}
 }
 function renderStats(content){
   const stats=state.activity || {};
   const roster=state.roster||[];
   const sampleCards=[...document.querySelectorAll('#participants-grid [data-student-id]:not([data-guest])')];
   const signature=JSON.stringify([stats,roster,state.reactions,sampleCards.map(card=>card.dataset.studentId)]);
   if(panelSignature===signature)return;
   panelSignature=signature;
   const sampleOpen=content.querySelector('details')?.open;
   content.replaceChildren();
   const metrics=document.createElement('dl');metrics.className='live-metrics';
   for(const [label,value] of [['Hozir sinfda',stats.present??0],['Yozma savollar',stats.questions??0],
     ['Ochiq savollar',stats.openQuestions??0],['Chat xabarlari',stats.chatCount??0]]){
     const card=document.createElement('div'),heading=document.createElement('dt'),count=document.createElement('dd');
     heading.textContent=label;count.textContent=value;card.append(heading,count);metrics.append(card);
   }
   content.append(metrics);
   if(stats.present){
     const reactions=document.createElement('div');reactions.className='live-reactions';
     for(const [name,count] of [['Tushundim',stats.understood],['Qo‘l ko‘tardi',stats.hands]]){
       const ratio=Math.round(100*count/stats.present);
       const label=document.createElement('label'),meter=document.createElement('progress');
       meter.max=stats.present;meter.value=count;
       label.append(name+' · '+count+' / '+stats.present+' ('+ratio+'%)',meter);reactions.append(label);
     }
     content.append(reactions);
   }
   const makeRow=(id,name,detail)=>{
     const row=document.createElement('div');row.className='stats-row';
     const label=document.createElement('span'),person=document.createElement('strong');person.textContent=name;label.append(person);
     if(detail){const note=document.createElement('small');note.textContent=detail;label.append(note);}
     row.append(label);
     if(token){
       const kick=document.createElement('button');kick.type='button';kick.className='stats-kick secondary';kick.textContent='Darsdan chiqarish';
       kick.onclick=()=>removeStudentById(id,name);
       row.append(kick);
     }
     return row;
   };
   if(!roster.length)content.append('Hozircha haqiqiy talaba qo‘shilmagan.');
   for(const {id,name} of roster){
     const detail=stats.byStudent?.[id];
     content.append(makeRow(id,name,detail && (token || id===self) ? detail.chat+' ta chat · '+detail.openQuestions+' ta ochiq savol':''));
   }
   if(token && sampleCards.length){
     const samples=document.createElement('details'),summary=document.createElement('summary');
     samples.className='stats-samples';samples.open=!!sampleOpen;
     summary.textContent='Namuna ishtirokchilari · '+sampleCards.length;
     samples.append(summary,...sampleCards.map(card=>makeRow(card.dataset.studentId,card.dataset.studentName,'')));
     content.append(samples);
   }
 }
 function renderQuestions(content){
   const entries=state.questions||[];
   const myHand=!!state.reactions?.[self]?.hand;
   const signature=JSON.stringify([entries,myHand]);
   if(panelSignature===signature)return;
   panelSignature=signature;
   content.replaceChildren();
   const queue=entries.filter(entry=>entry.status==='pending');
   const history=entries.filter(entry=>entry.status!=='pending').reverse();
   if(selectedQuestion && !queue.some(entry=>entry.id===selectedQuestion)){
     selectedQuestion=null;el('answer-form').hidden=true;
   }
   if(guest && myHand){
     const handBar=document.createElement('div');handBar.className='question-hand-bar';
     const note=document.createElement('span');
     const pos=queue.findIndex(entry=>entry.studentId===self)+1;
     note.textContent=pos?'Qo‘lingiz ko‘tarilgan · navbat: '+pos:'Qo‘lingiz ko‘tarilgan';
     const lower=document.createElement('button');lower.type='button';lower.className='secondary';lower.textContent='Qo‘lni tushirish';
     lower.onclick=()=>sendQuestion({action:'reaction',kind:'hand',value:false},lower);
     handBar.append(note,lower);content.append(handBar);
   }
   if(!entries.length){const empty=document.createElement('p');empty.textContent='Navbatda savol yoki ko‘tarilgan qo‘l yo‘q.';content.append(empty);return;}
   for(const entry of [...queue,...history]){
     const row=document.createElement('article');row.className='question-entry';row.dataset.questionId=entry.id;
     const title=document.createElement('strong');
     const position=queue.indexOf(entry)+1;
     title.textContent=(position?position+'. ':'')+entry.name;
     const time=document.createElement('time');
     time.textContent=' · '+new Date(entry.at).toLocaleTimeString('uz',{hour:'2-digit',minute:'2-digit'});
     const text=document.createElement('p');text.textContent=entry.text||'Qo‘l ko‘tardi';
     row.append(title,time,text);
     if(entry.status!=='pending'){
       const status=document.createElement('p');
       status.textContent=entry.status==='answered'?'Javob: '+entry.answer:'Savol yopildi';
       row.append(status);
     }else if(token){
       const actions=document.createElement('footer');
       const answer=document.createElement('button');answer.type='button';answer.textContent='Javob yozish';
       answer.onclick=()=>{selectedQuestion=entry.id;el('answer-label').textContent=entry.name+' uchun javob';el('answer-text').value='';el('answer-form').hidden=false;el('answer-text').focus();};
       const close=document.createElement('button');close.type='button';close.textContent='Yopish';close.className='secondary';
       close.onclick=()=>sendQuestion({action:'resolve-question',id:entry.id},close);
       actions.append(answer,close);row.append(actions);
     }
     content.append(row);
   }
 }
 async function sendQuestion(data,button){
   if(button?.disabled)return false;
   if(button)button.disabled=true;el('question-notice').textContent='';
   try{const result=await post(data);if(!result?.state)await refreshState();return true;}
   catch(error){el('question-notice').textContent=error.message;return false;}
   finally{if(button)button.disabled=false;}
 }
 el('question-form').onsubmit=async e=>{
   e.preventDefault();const input=el('question-text');
   const btn=e.submitter||e.target.querySelector('button[type="submit"], button:not([type])');
   if(sendingQuestion)return;
   const text=input.value.trim();
   if(!text){el('question-notice').textContent='Savolingizni yozing.';input.focus();return;}
   if(questionDraft?.text!==text)questionDraft={text,requestId:crypto.randomUUID()};
   sendingQuestion=true;
   const sent=await sendQuestion({action:'question',...questionDraft},btn);
   sendingQuestion=false;
   if(sent){questionDraft=null;if(input.value.trim()===text)input.value='';}
 };
 el('answer-form').onsubmit=async e=>{
   e.preventDefault();const input=el('answer-text');
   const btn=e.submitter||e.target.querySelector('button[type="submit"], button:not([type])');
   if(selectedQuestion && input.value.trim() && await sendQuestion({action:'resolve-question',id:selectedQuestion,answer:input.value},btn)){
     selectedQuestion=null;input.value='';el('answer-form').hidden=true;
   }
 };
 function exitLesson(reason){
   if(exiting)return;
   exiting=true;
   events?.close();
   clearTimeout(scheduled);clearTimeout(refreshTimer);
   pending=null;boardRetry=null;
   window.stopClassroomAccess?.();
   window.classAI?.close();
   window.classCamera?.stop({notify:false});
   const params=new URLSearchParams({reason});
   if(!guest)params.set('host','1');
   if(reason==='ended' && room && (token || key)){
     params.set('room',room);
     sessionStorage.setItem('lesson-report:'+room+':'+(guest?'student':'teacher'),token||key);
   }
   location.replace('closed.html?'+params);
 }
 async function removeStudentById(studentId,studentName){
   if(!token || removing.has(studentId))return;
   if(!confirm((studentName||'Talaba')+' ushbu darsdan chiqarilsinmi?'))return;
   removing.add(studentId);
   try{
     await post({action:'remove',studentId});
     if(el('student-dialog').open)el('student-dialog').close();
     if(panel.open)panelContent();
     showToast((studentName||'Talaba')+' darsdan chiqarildi');
   }catch(e){showToast(e.message);}
   finally{removing.delete(studentId);}
 }
 el('remove-student').onclick=()=>{
   const dialog=el('student-dialog');
   removeStudentById(dialog.dataset.studentId,el('focus-name').textContent);
 };
 async function finishLesson(){
   if(!token || finishing || !confirm('Dars barcha ishtirokchilar uchun yakunlanadi. Kerakli doskani saqladingizmi?'))return;
   finishing=true;
   try{
     if(boardWrite)await boardWrite;
     while(pending || boardRetry){
       if(!(await flush()))throw Error(boardNotice || 'Doska saqlanmadi. Qayta urinib ko‘ring.');
     }
     window.classCamera?.pauseSignaling();
     await post({action:'finish'});
     exitLesson('ended');
   }
   catch(e){window.classCamera?.resumeSignaling();showToast(e.message);}
   finally{finishing=false;if(pending || boardRetry)scheduleBoard(boardDelay);}
 }
 el('lesson-details').onclick=()=>{
   panel.close();
   el('lesson-title').value=state.title || '';
   el('lesson-topics').value=(state.topics || []).join('\n');
   el('details-status').textContent='';
   el('details-dialog').showModal();
 };
 el('details-close').onclick=()=>el('details-dialog').close();
 el('details-form').onsubmit=async event=>{
   event.preventDefault();
   const button=event.submitter;
   if(button)button.disabled=true;
   try{
     await post({action:'details',title:el('lesson-title').value,
       topics:el('lesson-topics').value.split('\n').map(topic=>topic.trim()).filter(Boolean)});
     el('details-dialog').close();
   }catch(error){el('details-status').textContent=error.message;}
   finally{if(button)button.disabled=false;}
 };
 el('finish-lesson').onclick=finishLesson;
 if(el('btn-end-lesson'))el('btn-end-lesson').onclick=finishLesson;
 function openPanel(type){
   panel.dataset.type=type;
   el('lesson-details').hidden=!token || type!=='stats';
   el('finish-lesson').hidden=!token || type!=='stats';
   el('panel-title').textContent={chat:'Sinf suhbati',stats:'Jonli statistika',timer:'Dars taymeri',questions:'Savol-javob'}[type];
   el('message-form').hidden=type!=='chat';el('timer-actions').hidden=type!=='timer';
   el('question-form').hidden=type!=='questions' || !guest;
   el('answer-form').hidden=true;selectedQuestion=null;panelSignature='';el('question-notice').textContent='';
   panelContent();panel.showModal();
 }
 el('lesson-questions').onclick=()=>openPanel('questions');

 el('panel-close').onclick=()=>panel.close();
 el('message-form').onsubmit=async e=>{e.preventDefault();const t=el('lesson-message');if(t.value.trim()){try{await post({action:'chat',text:t.value});t.value='';}catch(e){showToast(e.message);}}};
 el('btn-return-board').onclick=()=>guest?display('board'):act({action:'view',view:'board'});
 el('back-gallery').onclick=()=>guest?display('gallery'):act({action:'view',view:'gallery'});
 el('save-board').onclick=async()=>{
   try{await frame.contentWindow?.saveBoard?.();}
   catch(error){showToast(error.message || 'Doskani saqlab bo‘lmadi.');}
 };
 el('teacher-screen').onclick=()=>guest?display('teacher'):act({action:'view',view:'teacher'});
 el('teacher-camera-shortcut')?.addEventListener('click',()=>el('camera-toggle').click());
 el('speaker-back').onclick=()=>guest?display('gallery'):act({action:'view',view:'gallery'});
 el('btn-analytics').onclick=()=>openPanel('stats');el('btn-timer-modal').onclick=()=>openPanel('timer');el('lesson-chat').onclick=()=>openPanel('chat');
 for(const b of el('timer-actions').querySelectorAll('button'))b.onclick=()=>act({action:'timer',command:b.dataset.command});
 for(const kind of ['hand','ok'])el('react-'+kind).onclick=async e=>{
   const button=e.currentTarget;
   if(button.disabled)return;
   button.disabled=true;
   try{const result=await post({action:'reaction',kind,value:!state.reactions?.[self]?.[kind]});if(!result?.state)await refreshState();}
   catch(err){showToast(err.message);}
   finally{button.disabled=false;}
 };
 function applyBoard(next,revision){
   if(exiting || busy || pending || boardRetry || revision<=sceneRevision)return;
   scene=next;sceneRevision=revision;frame.contentWindow?.applyBoard?.(scene);
   if(!ready){ready=true;display(openBoardOnLoad?'board':guest && state.view==='gallery'?'teacher':state.view||'gallery');}
 }
 function applyState(next){
   if(exiting)return;
   if(state.epoch && next.epoch===state.epoch && (next.version??0)<(state.version??0))return;
   const changed=state.view!==next.view,previous=state.reactions,prevQuestions=state.questions;
   state=next;
   if(!busy && !pending && !boardRetry)rev=state.revision;
   if((!ready || sceneRevision<state.revision) && !busy && !pending && !boardRetry && !polling && !refreshTimer){
     refreshTimer=setTimeout(()=>{refreshTimer=null;void refreshState();},ready?160:0);
   }
   if(Array.isArray(next.roster))window.renderClassroomRoster?.(next.roster,next.removedStudents);
   if(token && previous){
     const prevMap=new Map((prevQuestions||[]).map(q=>[q.id,q]));
     const notices=[];
     for(const q of next.questions||[]){
       if(q.status!=='pending')continue;
       const prevQ=prevMap.get(q.id);
       const newlyRaised=next.reactions?.[q.studentId]?.hand && !previous[q.studentId]?.hand;
       const newlyTexted=q.text && (!prevQ || !prevQ.text);
       if(newlyRaised || newlyTexted)notices.push(q.name+(q.text?' savol berdi':' qo‘l ko‘tardi'));
     }
     if(notices.length)showToast(notices.join(' · '));
   }
   if(guest && self && prevQuestions){
     const prevMap=new Map(prevQuestions.map(q=>[q.id,q]));
     for(const q of next.questions||[]){
       if(q.studentId!==self || q.status==='pending')continue;
       const prevQ=prevMap.get(q.id);
       if(prevQ && prevQ.status==='pending'){
         if(q.status==='answered')showToast('Ustoz savolingizga javob berdi'+(q.answer?': '+q.answer:''));
         else if(q.status==='closed')showToast('Ustoz qo‘l ko‘tarish / savolni yopdi');
       }
     }
   }
   if(changed)display(guest && state.view==='gallery'?'teacher':state.view);tick();drawState();
 }
 async function refreshState(){
   if(!room || exiting || !navigator.onLine)return;
   clearTimeout(refreshTimer);refreshTimer=null;
   if(polling){needsRefresh=true;return;}
   polling=true;
   try{
     do{
       needsRefresh=false;
       const withBoard=!busy && !pending && !boardRetry && (!ready || sceneRevision<(state.revision??0));
       const response=await fetch('/laboratoriyalar/sinf/api/lesson?room='+encodeURIComponent(room)+(withBoard?'&board=1':''),{headers:{Authorization:'Bearer '+(token||key)},cache:'no-store',signal:AbortSignal.timeout(withBoard?25000:5000)});
       if(response.ok){
         syncNotice('');const {scene:boardScene,...next}=await response.json();applyState(next);
         if(boardScene)applyBoard(boardScene,next.revision);
         needsRefresh ||= !withBoard && !busy && !pending && !boardRetry && (!ready || sceneRevision<state.revision);
       }
       else if(response.status===401)window.checkClassroomAccess?.();
       else if(response.status===410 || (guest&&response.status===403))window.checkClassroomAccess?.();
     }while(needsRefresh && !exiting);
   }catch{/* The scheduled retry handles interruptions. */}
   finally{polling=false;}
 }
 setInterval(()=>{
   if(events && navigator.onLine && (events.readyState!==EventSource.OPEN || !ready ||
     (!busy && !pending && !boardRetry && sceneRevision<state.revision)))void refreshState();
 },1800);
 window.addEventListener('offline',()=>{if(room && !exiting)syncNotice('Internet uzildi. Yozayotgan chizmangiz ushbu oynada qoladi.');});
 window.addEventListener('online',()=>{
   if(!room || exiting)return;
   if(pending || boardRetry)scheduleBoard();
   void refreshState();
 });
 document.addEventListener('visibilitychange',()=>{if(!document.hidden && room && !exiting)void refreshState();});
 setInterval(tick,500);
 return {get eventsConnected(){return events?.readyState===EventSource.OPEN},get teacher(){return !!token},exit:exitLesson,board:()=>scene,change(value){if(finishing || exiting)return;scene=value;pending=value;if(!scheduled && !boardRetry)scheduleBoard(120);},drawState,start(id,teacher,member,student,reader){
   if(events)return;room=id;token=teacher;key=member;self=student;document.body.classList.add(guest?'is-student':'is-teacher');
   el('my-role').textContent=guest?'Talaba':'Ustoz';
   if(!guest)el('teacher-feed').querySelector(':scope > span').textContent='Siz · Ustoz';
   window.classAI?.start(room,token||key,Boolean(token));
   events=new EventSource('/laboratoriyalar/sinf/api/events?room='+encodeURIComponent(room)+'&access='+encodeURIComponent(reader));
   events.addEventListener('dismiss',e=>exitLesson(JSON.parse(e.data)));
   events.addEventListener('lesson',e=>applyState(JSON.parse(e.data)));
   events.onerror=()=>{if(navigator.onLine){syncNotice('Qayta ulanmoqda…');window.checkClassroomAccess?.();}};events.onopen=()=>syncNotice('');
 }};
})();
