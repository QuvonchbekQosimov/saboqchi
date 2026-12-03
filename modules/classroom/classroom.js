(() => {
  const el = id => document.getElementById(id);
  const guestRoom = new URLSearchParams(location.search).get('join');
  const invite = el('invite-dialog'), join = el('join-dialog');
  let room, link, linkScope, rosterTimer, teacherCredential, identity;
  let rosterVersion = 0, checking = false, joined = false, stopped = false;
  let sessionRequest, teacherReady=false, startupTimer, startupAttempt=0;
  const excludedStudents=new Set();
  let renderedRoster=null;
  const studentsURL = () => '/laboratoriyalar/sinf/api/students?room=' + encodeURIComponent(room);
  function membershipHeaders(admission = false) {
    return {Authorization: 'Bearer ' + (guestRoom ? identity.key : teacherCredential),
      ...(admission ? {'X-Classroom-Check':'admission'} : {})};
  }

  class MissingClassroomAPI extends Error {}
  function login(){
    window.stopClassroomAccess();
    location.assign('/login?'+new URLSearchParams({next:location.pathname+location.search+location.hash}));
  }
  window.classroomLogin=login;

  async function request(url, options) {
    let response;
    try {
      response = await fetch(url, {cache:'no-store',signal:AbortSignal.timeout(7000), ...options});
    } catch {
      throw Object.assign(new Error('Serverga ulanib bo‘lmadi. Ulanishni tekshiring.'),{retryable:true});
    }
    if (!response.headers.get('content-type')?.includes('application/json')) {
      throw new MissingClassroomAPI('Sinf mahalliy serverda ishlaydi.');
    }
    const data = await response.json();
    if(response.status===401 && data.code==='account-required'){login();throw Object.assign(Error(data.error),{status:401,login:true});}
    if (!response.ok) throw Object.assign(new Error(data.error || 'Sinf bilan bog‘lanib bo‘lmadi.'),{status:response.status,retryable:response.status>=500});
    return data;
  }
  function renderRoster(roster) {
    roster=roster.filter(person=>!excludedStudents.has(person.id));
    const signature=JSON.stringify(roster.map(({id,name})=>[id,name]));
    if(signature===renderedRoster)return false;
    renderedRoster=signature;
    const grid = el('participants-grid');
    const template = el('guest-template').content.firstElementChild;
    const known = new Map([...grid.querySelectorAll('[data-guest]')].map(card => [card.dataset.studentId,card]));
    for (const {id,name} of roster) {
      if(excludedStudents.has(id))continue;
      classCamera.restoreStudent(id);
      const card = known.get(id) || template.cloneNode(true);
      known.delete(id);
      card.dataset.guest = '';
      card.dataset.studentId = id;
      card.dataset.studentName = name;
      card.querySelector('.avatar-glass-circle').textContent = Array.from(name)[0].toLocaleUpperCase();
      card.querySelector('.glass-badge-dark span').textContent = name;
      if (!card.isConnected) grid.append(card);
    }
    known.forEach((card,id) => {
      classCamera.dropStudent(id);
      card.remove();
    });
    classCamera.paint();
    grid.classList.toggle('expanded', roster.length > 0);
    grid.classList.toggle('large-class', grid.children.length > 9);
    return true;
  }
  window.renderClassroomRoster = (roster,removed = []) => {
    for(const id of removed)excludedStudents.add(id);
    rosterVersion++;
    renderRoster(roster);
  };
  window.stopClassroomAccess = () => {
    stopped = true;
    clearTimeout(rosterTimer);clearTimeout(startupTimer);
  };
  function terminalError(error) {
    if(error.status !== 410 && !(guestRoom && error.status === 403))return false;
    if(error.status===410 && guestRoom && identity?.name && !joined){
      sessionStorage.setItem('lesson-report:'+guestRoom+':student',identity.key);
      location.replace('closed.html?reason=ended&room='+encodeURIComponent(guestRoom));
    }else window.lesson.exit(error.status === 410 ? 'ended' : 'removed');
    return true;
  }
  async function watchRoster() {
    if(checking || stopped || !navigator.onLine)return;
    clearTimeout(rosterTimer);
    checking=true;
    const version=rosterVersion;
    try {
      const roster=await request(studentsURL(),{headers:membershipHeaders(),signal:AbortSignal.timeout(4500)});
      if(!stopped && version===rosterVersion && renderRoster(roster))window.lesson.drawState();
    } catch(error) {
      if(error.login || terminalError(error))return;
      if(guestRoom && error.status===401 && joined){location.reload();return;}
    } finally {
      checking=false;
      if(!stopped && navigator.onLine)rosterTimer=setTimeout(watchRoster,window.lesson.eventsConnected?8000:2000);
    }
  }
  window.checkClassroomAccess=watchRoster;
  function hostSession(){
    if(!sessionRequest)sessionRequest=request('/laboratoriyalar/sinf/api/invite').then(applyHostSession).catch(error=>{sessionRequest=null;throw error;});
    return sessionRequest;
  }
  function applyHostSession(info){
    room = info.room;
    el('account-room-notice').hidden=info.accountOwned!==false;
    link = info.link;
    linkScope = info.scope;
    el('invite-lan-help').hidden=info.scope!=='lan';
    teacherCredential=info.teacher;
    window.lesson.start(info.room,info.teacher,null,null,info.reader);
    return info;
  }
  async function copyLink(url, scope) {
    const input = el('invite-link');
    input.value = url;
    const prefix = scope === 'global' ? 'Global sinf havolasi' : scope === 'lan' ? 'Wi-Fi sinf havolasi' : scope === 'local' ? 'Lokal sinf havolasi' : 'Havola';
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      input.focus();
      input.select();
      if (!document.execCommand('copy')) {
        el('invite-status').textContent = prefix + ' tanlandi. Ctrl+C bilan nusxalang.';
        return;
      }
    }
    el('invite-status').textContent = prefix + ' nusxalandi. Ctrl+V bilan talabaga yuboring.';
  }

  async function inviteStudent() {
    invite.showModal();
    if(location.protocol==='file:'){
      el('copy-invite').disabled=true;
      el('invite-status').textContent='Taklif yaratish uchun sinfni loyiha serveri orqali oching.';
      return;
    }
    el('invite-link').value = '';
    if (el('lan-invite-box')) el('lan-invite-box').hidden = true;
    el('try-invite').hidden = true;
    el('copy-invite').disabled = true;
    el('invite-status').textContent = 'Taklif havolasi tayyorlanmoqda…';
    try {
      const info = await hostSession();
      el('copy-invite').disabled = false;
      el('try-invite').href = link;
      el('try-invite').hidden = false;
      if (el('lan-invite-box') && el('lan-invite-link')) {
        if (info.lanLink && info.lanLink !== link) {
          el('lan-invite-link').value = info.lanLink;
          el('lan-invite-box').hidden = false;
        } else {
          el('lan-invite-link').value = '';
          el('lan-invite-box').hidden = true;
        }
      }
      await copyLink(link, info.scope);
    } catch (error) {
      el('invite-status').textContent=error instanceof MissingClassroomAPI?'Taklif yaratish uchun sinfni loyiha serveri orqali oching.':error.message;
    }
  }

  el('invite-button').onclick = inviteStudent;
  el('dismiss-invite').onclick = () => invite.close();
  el('copy-invite').onclick = () => copyLink(link, linkScope);
  if (!guestRoom) {
    if (new URLSearchParams(location.search).has('invite')) inviteStudent();
    async function openTeacher(){
      await hostSession();
      if(teacherReady || stopped)return;
      teacherReady=true;clearTimeout(startupTimer);
      classCamera.start(room,undefined,undefined,false,teacherCredential);
      watchRoster();
    }
    function startTeacher(){
      clearTimeout(startupTimer);
      if(teacherReady || stopped || location.protocol==='file:')return;
      void openTeacher().catch(error=>{
        if(error.login)return;
        if(error.status===401){
          if(!el('teacher-login').open)el('teacher-login').showModal();
          return;
        }
        el('connection-state').textContent=error.status===403?'Talaba sifatida kirish uchun ustoz yuborgan taklif havolasini oching.':error.message;
        if(error.retryable && navigator.onLine)startupTimer=setTimeout(startTeacher,Math.min(8000,650*2**Math.min(startupAttempt++,4)));
      });
    }
    addEventListener('online',()=>{if(teacherReady)void watchRoster();else startTeacher();});
    startTeacher();
    el('teacher-login-form').onsubmit=async e=>{
      e.preventDefault();
      try{
        await request('/laboratoriyalar/sinf/api/teacher-login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:el('teacher-password').value})});
        await openTeacher();el('teacher-password').value='';el('teacher-login').close();
      }catch(err){el('login-message').textContent=err.message;}
    };
    return;
  }

  room = guestRoom;
  addEventListener('online',()=>{if(joined)void watchRoster();});
  el('invite-button').hidden = true;
  async function openGuest(){
    let account;
    try{
      const session=await request('/api/auth/session');
      account=session.account?.id;
      if(!account){login();return;}
    }catch(error){
      if(!(error instanceof MissingClassroomAPI)){
        el('connection-state').textContent=error.message;
        if(navigator.onLine && error.retryable){
          startupTimer=setTimeout(openGuest,Math.min(8000,650*2**Math.min(startupAttempt++,4)));
        }else if(!navigator.onLine)addEventListener('online',openGuest,{once:true});
        return;
      }
    }
    el('connection-state').textContent='';
    const storageKey = 'saboqchi-join-' + room + (account ? ':'+account : '');
    try { identity = JSON.parse(localStorage.getItem(storageKey)); } catch {}
    if (!identity || typeof identity.key!=='string' || !/^[a-f0-9]{32}$/.test(identity.key)) {
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      identity = {key:Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join(''), name:''};
    }
    const remember = () => { try {localStorage.setItem(storageKey, JSON.stringify(identity));} catch {} };
    remember();
    join.addEventListener('cancel',e=>e.preventDefault());
    join.showModal();
    async function enter(name) {
      if(joined || stopped || el('join-submit').disabled)return;
      el('join-submit').disabled = true;
      try {
        const student=await request(studentsURL(),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,key:identity.key})});
        if(student.key)identity.key=student.key;
        joined=true;
        identity.name = name;
        identity.camera=el('join-camera').checked;
        remember();
        join.close();
        window.lesson.start(room,null,identity.key,student.id,student.reader);
        classCamera.start(room,identity.key,student.id,identity.camera);
        watchRoster();
      } catch (error) {
        if(!terminalError(error))el('join-status').textContent = error.message;
      }
      finally { el('join-submit').disabled = joined || stopped; }
    }
    el('join-form').onsubmit = e => {
      e.preventDefault();
      const name = el('guest-name').value.trim();
      if (name) enter(name);
      else {el('join-status').textContent='Ismingizni kiriting.';el('guest-name').focus();}
    };
    request(studentsURL(),{headers:membershipHeaders(true)}).then(() => {
      if (identity.name) {el('guest-name').value=identity.name;el('join-camera').checked=identity.camera===true;enter(identity.name);}
    }).catch(error=>{if(!terminalError(error))el('join-status').textContent=error.message;});
  }
  void openGuest();
})();
