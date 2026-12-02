const lesson=window.lesson=(()=>{
 const el=id=>document.getElementById(id);
 const frame=el('whiteboard'), panel=el('lesson-panel'), board=el('board-view');
 let room,token,key,self,events,state={},scene={elements:[],files:{},background:'#ffffff'},pending,busy=false,rev=0,scheduled,ready=false, exiting=false, finishing=false;
 const removing=new Set();
 let boardWrite=null;
 let selectedQuestion=null, panelSignature='', polling=false, needsRefresh=false, sceneRevision=-1;
 const openBoardOnLoad=new URLSearchParams(location.search).get('doska')==='1';
 const guest=!!new URLSearchParams(location.search).get('join');
 async function post(data){
   const res=await fetch('/laboratoriyalar/sinf/api/lesson?room='+encodeURIComponent(room),{method:'POST',headers:{'Content-Type':'application/json','Authorization':token?'Bearer '+token:''},body:JSON.stringify({...data,key})});
   if(!res.ok){const err=await res.json();if(res.status===409 && err.scene){pending=null;scene=err.scene;rev=err.revision;frame.contentWindow?.applyBoard?.(scene);}throw Error(err.error||'Ulanishni tekshiring.');}
   const result=await res.json();
   if(result?.state && data.action!=='board')applyState(result.state);
   return result;
 }
 async function act(data){try{await post(data)}catch(e){showToast(e.message)}}
 function flush(){
   if(boardWrite || !pending)return boardWrite;
   busy=true;
   const sending=pending;
   pending=null;
   boardWrite=(async()=>{
     try{
       const result=await post({action:'board',scene:sending,revision:rev});
       rev=result.revision;
       el('sync-state').textContent='';
       return true;
     }catch(error){
       el('sync-state').textContent=error.message;
       if(error instanceof TypeError)pending??=sending;
       return false;
     }finally{
       busy=false;
       boardWrite=null;
       if(pending && !finishing)setTimeout(flush,350);
     }
   })();
   return boardWrite;
 }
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
   for(const card of document.querySelectorAll('[data-guest]')){
     const s=state.reactions?.[card.dataset.studentId]||{};let label=card.querySelector('.actual-reaction');
     if(!s.hand&&!s.ok){label?.remove();continue;}
     if(!label){label=document.createElement('span');label.className='actual-reaction reaction-chip';card.append(label);}
     const position=queue.findIndex(q=>q.studentId===card.dataset.studentId)+1;
     label.textContent=[s.hand?'Qo‘l ko‘tardi'+(position?' · '+position:''):'',s.ok?'Tushundim':''].filter(Boolean).join(' · ');
   }
   if(panel.open)panelContent();
 }
 function remaining(){return Math.max(0,Math.ceil((state.end?state.end-Date.now():state.remaining||0)/1000));}
 function tick(){if(!room)return;const n=remaining();el('class-timer').textContent=String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
 function panelContent(){
   const content=el('lesson-content');
   const type=panel.dataset.type;
   if(type==='questions'){
     renderQuestions(content);
     return;
   }
   content.replaceChildren();
   if(type==='chat'){for(const m of state.messages||[]){const p=document.createElement('p');p.textContent=m.name+' · '+m.text;content.append(p);}content.scrollTop=content.scrollHeight;}
   if(type==='stats'){for(const card of document.querySelectorAll('#participants-grid [data-student-id]')){
     const row=document.createElement('div');row.className='stats-row';
     const p=document.createElement('span'), reaction=card.querySelector('.reaction-chip');
     p.textContent=card.dataset.studentName+(reaction?' · '+(reaction.textContent.trim()||reaction.querySelector('img')?.alt):'');
     row.append(p);
     if(token){
       const kick=document.createElement('button');kick.type='button';kick.className='stats-kick';kick.textContent='Chiqarish';
       kick.onclick=()=>removeStudentById(card.dataset.studentId,card.dataset.studentName);
       row.append(kick);
     }
     content.append(row);}}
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
   if(button)button.disabled=true;el('question-notice').textContent='';
   try{const result=await post(data);if(!result?.state)await refreshState();return true;}
   catch(error){el('question-notice').textContent=error.message;return false;}
   finally{if(button)button.disabled=false;}
 }
 el('question-form').onsubmit=async e=>{
   e.preventDefault();const input=el('question-text');
   const btn=e.submitter||e.target.querySelector('button[type="submit"], button:not([type])');
   if(input.value.trim() && await sendQuestion({action:'question',text:input.value},btn))input.value='';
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
   clearTimeout(scheduled);
   pending=null;
   window.stopClassroomAccess?.();
   window.classCamera?.stop();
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
     const transfer=boardWrite;
     if(transfer && !(await transfer))throw Error('Doska saqlanmadi. Qayta urinib ko‘ring.');
     if(pending && !(await flush()))throw Error('Doska saqlanmadi. Qayta urinib ko‘ring.');
     await post({action:'finish'});
     exitLesson('ended');
   }
   catch(e){showToast(e.message);}
   finally{finishing=false;if(pending && !exiting)setTimeout(flush,350);}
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
   el('panel-title').textContent={chat:'Sinf suhbati',stats:'Talabalar faolligi',timer:'Dars taymeri',questions:'Savol-javob'}[type];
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
 el('save-board').onclick=()=>frame.contentWindow?.saveBoard?.();
 el('teacher-screen').onclick=()=>guest?display('teacher'):act({action:'view',view:'teacher'});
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
   if(exiting || busy || pending || revision<sceneRevision)return;
   scene=next;sceneRevision=revision;frame.contentWindow?.applyBoard?.(scene);
   if(!ready){ready=true;display(openBoardOnLoad?'board':guest && state.view==='gallery'?'teacher':state.view||'gallery');}
 }
 function applyState(next){
   if(exiting)return;
   if(state.epoch && next.epoch===state.epoch && (next.version??0)<(state.version??0))return;
   const changed=state.view!==next.view,previous=state.reactions,prevQuestions=state.questions;
   state=next;if(!busy&&!pending)rev=state.revision;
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
   if(!room || exiting)return;
   if(polling){needsRefresh=true;return;}
   polling=true;
   try{
     do{
       needsRefresh=false;
       const withBoard=!ready || sceneRevision<(state.revision??0);
       const response=await fetch('/laboratoriyalar/sinf/api/lesson?room='+encodeURIComponent(room)+(withBoard?'&board=1':''),{headers:{Authorization:'Bearer '+(token||key)},cache:'no-store',signal:AbortSignal.timeout(3000)});
       if(response.ok){el('sync-state').textContent='';const {scene:boardScene,...next}=await response.json();applyState(next);if(boardScene)applyBoard(boardScene,next.revision);}
       else if(response.status===410 || (guest&&response.status===403))window.checkClassroomAccess?.();
     }while(needsRefresh && !exiting);
   }catch{/* The scheduled retry handles interruptions. */}
   finally{polling=false;}
 }
 setInterval(()=>{if(events && events.readyState!==EventSource.OPEN)void refreshState();},1500);
 window.addEventListener('online',()=>{if(room && !exiting)void refreshState();});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden && room && !exiting)void refreshState();});
 setInterval(tick,500);
 return {get eventsConnected(){return events?.readyState===EventSource.OPEN},get teacher(){return !!token},exit:exitLesson,board:()=>scene,change(value){if(finishing || exiting)return;scene=value;pending=value;if(!scheduled)scheduled=setTimeout(()=>{scheduled=null;flush()},100);},drawState,start(id,teacher,member,student,reader){
   if(events)return;room=id;token=teacher;key=member;self=student;document.body.classList.add(guest?'is-student':'is-teacher');
   el('my-role').textContent=guest?'Talaba':'Ustoz';
   if(!guest)el('teacher-feed').querySelector(':scope > span').textContent='Siz · Ustoz';
   events=new EventSource('/laboratoriyalar/sinf/api/events?room='+encodeURIComponent(room)+'&access='+encodeURIComponent(reader));
   events.addEventListener('dismiss',e=>exitLesson(JSON.parse(e.data)));
   events.addEventListener('lesson',e=>applyState(JSON.parse(e.data)));
   events.addEventListener('board',e=>applyBoard(JSON.parse(e.data),state.revision??0));
   events.onerror=()=>{el('sync-state').textContent='Qayta ulanmoqda…';window.checkClassroomAccess?.();};events.onopen=()=>el('sync-state').textContent='';
 }};
})();
