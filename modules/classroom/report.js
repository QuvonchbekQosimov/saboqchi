(() => {
  const el = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const host = params.has('host'), room = params.get('room');
  const token = sessionStorage.getItem('lesson-report:'+room+':'+(host?'teacher':'student'));
  const dateFormat = new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'numeric',year:'numeric',timeZone:'Asia/Tashkent'});
  const months = ['yanvar','fevral','mart','aprel','may','iyun','iyul','avgust','sentabr','oktabr','noyabr','dekabr'];
  function formatHistoryDate(date){
    const parts=Object.fromEntries(dateFormat.formatToParts(date).map(({type,value})=>[type,value]));
    return Number(parts.day)+'-'+months[Number(parts.month)-1]+', '+parts.year+'-yil';
  }
  el('start').hidden = !host && !params.has('history');
  el('past').hidden = !host || params.has('history');
  const session=()=>fetch('/api/auth/session',{cache:'no-store'}).then(response=>{
    if(!response.ok)throw Error('Hisobni tekshirib bo‘lmadi.');
    return response.json();
  });
  if(host && !params.has('history'))void session().then(data=>{el('account-link').hidden=!data.account;}).catch(()=>{});
  if(params.has('history')){
    el('title').textContent='O‘tgan darslar';
    function signIn(){
      el('status').textContent='';
      el('history-sign-in').hidden=false;
      el('account-link').hidden=true;
      el('start').hidden=true;
    }
    async function loadHistory(){
      el('status').textContent='Darslar yuklanmoqda…';
      const {account}=await session();
      if(!account){signIn();return;}
      const response=await fetch('api/history',{cache:'no-store'});
      if(response.status===401){signIn();return;}
      const data=await response.json();
      if(!response.ok)throw Error(data.error);
      el('account-link').hidden=false;
      el('status').textContent=data.reports.length?'':'Hisobingizda yakunlangan darslar yo‘q.';
      el('history').hidden=!data.reports.length;
      for(const report of data.reports){
        const a=document.createElement('a'), li=document.createElement('li');
        a.href='closed.html?host=1&room='+encodeURIComponent(report.room);
        const title=document.createElement('strong'),time=document.createElement('time'),ended=new Date(report.ended);
        title.textContent=report.title || 'Jonli dars';time.dateTime=ended.toISOString();
        time.textContent=formatHistoryDate(ended);
        a.append(title,time);
        li.append(a);el('history-list').append(li);
      }
    }
    loadHistory().catch(error=>el('status').textContent=error.message);
    return;
  }
  if (params.get('reason')==='removed') {
    el('title').textContent='Ustoz sizni darsdan chiqardi';
    return;
  }
  if (!room || (!token && !host)) {
    el('status').textContent='Yangi dars uchun ustozdan yangi taklif havolasini oling.';
    return;
  }

  async function request(feedback) {
    const headers=token?{Authorization:'Bearer '+token}:{};
    if(feedback) headers['Content-Type']='application/json';
    const query=new URLSearchParams({room,view:host?'teacher':'student'});
    const res=await fetch('api/report?'+query,{headers,method:feedback?'POST':'GET',
      body:feedback?JSON.stringify(feedback):undefined,cache:'no-store'});
    if(!res.headers.get('content-type')?.includes('application/json'))throw Error('Hisobot xizmatiga ulanib bo‘lmadi.');
    const data=await res.json();
    if(res.status===401 && data.code==='account-required')location.assign('/login?'+new URLSearchParams({next:location.pathname+location.search+location.hash}));
    if(!res.ok)throw Error(data.error||'So‘rov bajarilmadi.');
    if(!feedback && data.role!==(host?'teacher':'student'))throw Error('Bu dars oynasiga mos hisobot topilmadi.');
    return data;
  }

  function list(id,lines) {
    el(id).replaceChildren(...lines.map(line=>{
      const item=document.createElement('li');item.textContent=line;return item;
    }));
  }
  function bars(id, rows, total) {
    el(id).replaceChildren(...rows.map(([label,count])=>{
      const row=document.createElement('div');
      row.className='bar-row';
      const caption=document.createElement('span');
      const percent=total?Math.round(100*count/total):0;
      caption.textContent=label+' · '+count+' ta ('+percent+'%)';
      const track=document.createElement('div'),fill=document.createElement('i');
      track.className='bar-track';fill.className='bar-fill';
      fill.style.setProperty('--size',(total?100*count/total:0)+'%');
      track.setAttribute('aria-hidden','true');track.append(fill);
      row.append(caption,track);
      return row;
    }));
  }
  function drawFeedback(data) {
    const {eligible,received,ratings}=data;
    const percent=eligible?Math.round(100*received/eligible):0;
    const ring=el('response-ring');
    el('response-percent').textContent=eligible?percent+'%':'—';
    el('response-caption').textContent=eligible
      ? eligible+' talabadan '+received+' nafari dars haqida fikr bildirdi.'
      : 'Bu darsda fikr bildirishi mumkin bo‘lgan talaba yo‘q.';
    requestAnimationFrame(()=>requestAnimationFrame(()=>ring.style.setProperty('--sweep',percent+'%')));
    const chart=el('rating-chart');
    chart.replaceChildren();
    el('rating-caption').textContent=!received?'Birinchi baho kelganda taqsimot ko‘rinadi.':
      Array.isArray(ratings)?received+' talabaning o‘z bahosi · ulush va son':'Baholar taqsimoti mavjud emas.';
    if(!received || !Array.isArray(ratings))return;
    ratings.forEach((count,index)=>{
      const column=document.createElement('div'),percentage=document.createElement('b');
      const track=document.createElement('div'),fill=document.createElement('i');
      const score=document.createElement('div'),quantity=document.createElement('small');
      column.className='hist-column';track.className='hist-track';fill.className='hist-fill';
      const share=count*100/received;
      percentage.textContent=Math.round(share)+'%';
      fill.style.setProperty('--size',share+'%');track.append(fill);track.setAttribute('aria-hidden','true');
      score.textContent=(index+1)+' ball';quantity.textContent=count+' ta';
      column.append(percentage,track,score,quantity);chart.append(column);
    });
  }
  const pupilNames={malika:'Malika',nodira:'Nodira',sherbek:'Sherbek',aziz:'Aziz'};
  const serviceLabels={transcription:'Ovozni matnga aylantirish',voice:'Gemini ovozi',text:'Gemini matni'};
  const timelineLabels={teacher:'Ustoz',reply:'AI javobi',service:'Xizmat holati',lesson:'Dars hodisasi'};
  const durationLabel=ms=>{
    const total=Math.max(0,Math.floor(ms/1000));
    return Math.floor(total/60)+':'+String(total%60).padStart(2,'0');
  };
  let latestAnalytics;
  function timeline(activity,events) {
    const start=activity.started;
    if(!Number.isFinite(start))return;
    const toRow=item=>{
      if(!Number.isFinite(item.at) || item.at<start)return;
      if(item.source==='teacher')return {at:item.at,kind:'teacher',text:item.text};
      if(item.source==='ai')return {at:item.at,kind:'reply',text:[pupilNames[item.student],item.text].filter(Boolean).join(' · ')};
      if(item.source==='ai-service')return {at:item.at,kind:'service',text:(serviceLabels[item.issue]||'Gemini')+' · vaqtincha cheklangan'};
      if(item.source==='ai-delivery-issue')return {at:item.at,kind:'service',text:(pupilNames[item.student]||'AI talaba')+' ovozi javob paytida uzildi'};
      if(item.source==='lesson')return {at:item.at,kind:'lesson',text:item.text};
    };
    const rows=[...(activity.timeline||[]),...events].map(toRow).filter(Boolean).sort((a,b)=>a.at-b.at);
    if(!rows.length)return;
    const elapsed=Math.max(1000,(activity.ended||0)-start,rows.at(-1).at-start+1);
    const slots=Math.min(10,Math.max(3,Math.ceil(elapsed/45000)));
    const width=Math.ceil(elapsed/slots);
    const groups=Array.from({length:slots},()=>[]);
    for(const row of rows)groups[Math.min(slots-1,Math.floor((row.at-start)/width))].push(row);
    const peak=Math.max(1,...groups.map(group=>group.length));
    const chart=el('timeline-chart');
    chart.style.setProperty('--slots',String(slots));
    el('timeline-caption').textContent=(events.length>=180?'Oxirgi qaydlar · ':'')+rows.length+' ta hodisa. Tafsilotlar uchun ustunni tanlang.';
    const timeRange=index=>durationLabel(index*width)+' – '+durationLabel(Math.min((index+1)*width,elapsed));
    function select(index){
      for(const [i,button] of [...chart.children].entries())button.setAttribute('aria-pressed',String(i===index));
      el('timeline-detail-title').textContent=timeRange(index)+' · '+groups[index].length+' ta hodisa';
      list('timeline-detail-list',groups[index].length?groups[index].slice(0,10).map(row=>
        durationLabel(row.at-start)+' · '+timelineLabels[row.kind]+' · '+row.text):
        ['Bu vaqt oralig‘ida hodisa qayd etilmagan.']);
      if(groups[index].length>10){
        const item=document.createElement('li');item.textContent='Yana '+(groups[index].length-10)+' ta hodisa.';
        el('timeline-detail-list').append(item);
      }
    }
    chart.replaceChildren(...groups.map((group,index)=>{
      const button=document.createElement('button'),stack=document.createElement('div'),label=document.createElement('span');
      button.type='button';button.className='timeline-cell';
      button.setAttribute('aria-label',timeRange(index)+', '+group.length+' ta hodisa');
      stack.className='timeline-stack';stack.setAttribute('aria-hidden','true');
      for(const kind of ['teacher','reply','service']){
        const count=group.filter(row=>row.kind===kind || kind==='teacher' && row.kind==='lesson').length;
        if(!count)continue;
        const fill=document.createElement('span');fill.className='series-'+kind;
        fill.style.setProperty('--size',(100*count/peak)+'%');stack.append(fill);
      }
      label.className='timeline-label';label.textContent=durationLabel(index*width);
      button.append(stack,label);button.onclick=()=>select(index);
      button.onkeydown=event=>{
        const move=event.key==='ArrowRight'?1:event.key==='ArrowLeft'?-1:0;
        if(!move)return;
        event.preventDefault();const next=(index+move+slots)%slots;
        chart.children[next].focus();select(next);
      };
      return button;
    }));
    select(groups.findIndex(group=>group.length));
    el('lesson-timeline').hidden=false;
  }

  function topicBars(totals,played){
    const heard=new Map(played);
    const peak=Math.max(1,...totals.map(([,total])=>total));
    el('ai-review-bars').replaceChildren(...totals.map(([topic,total])=>{
      const row=document.createElement('div'),label=document.createElement('strong'),caption=document.createElement('small'),track=document.createElement('div');
      const done=heard.get(topic)||0;
      row.className='topic-chart-row';label.textContent=topic||'Mavzu kiritilmagan';
      caption.textContent=total+' ta tayyorlangan · '+done+' ta oxirigacha ijro etilgan';
      track.className='topic-track';track.setAttribute('aria-hidden','true');
      for(const [name,value] of [['reply',total],['heard',done]]){
        const segment=document.createElement('span');segment.className='series-'+name;
        segment.style.setProperty('--size',(100*value/peak)+'%');track.append(segment);
      }
      row.append(label,track,caption);return row;
    }));
  }

  function voiceService(events,performance) {
    const replies=events.filter(event=>event.source==='ai');
    const timed=replies.filter(event=>Number.isFinite(event.firstAudioMs)&&event.firstAudioMs>=0);
    const voice=performance?.firstAudio || timed.map(event=>[event.firstAudioMs,1]);
    const microphone=performance?.transcription || timed.filter(event=>event.transcriptionMs>0).map(event=>[event.transcriptionMs,1]);
    const notices=new Map(performance?.serviceIssues);
    if(!performance)for(const item of events)if(item.source==='ai-service')notices.set(item.issue,(notices.get(item.issue)||0)+1);
    const count=histogram=>[...histogram].reduce((sum,[,quantity])=>sum+quantity,0);
    const voiced=count(voice),limited=count(notices);
    const text=performance?.textReplies ?? replies.filter(event=>event.textOnly).length;
    const interrupted=performance?.interruptedReplies ?? events.filter(event=>event.source==='ai-delivery-issue').length;
    if(!voiced && !limited && !text && !interrupted)return;
    const median=histogram=>{
      const sorted=histogram.slice().sort(([a],[b])=>a-b);
      const size=count(sorted);
      const left=Math.floor((size-1)/2),right=Math.floor(size/2);
      let total=0,low;
      for(const [ms,quantity] of sorted){
        total+=quantity;
        if(total>left)low ??= ms;
        if(total>right)return (low+ms)/2;
      }
      return 0;
    };
    const seconds=ms=>(ms/1000).toLocaleString('uz-UZ',{minimumFractionDigits:1,maximumFractionDigits:performance?1:2})+' son.';
    const stats=[];
    if(microphone.length)stats.push(['Transkripsiya medianasi',seconds(median(microphone))]);
    if(voiced)stats.push(['Birinchi audio medianasi',seconds(median(voice))]);
    stats.push(['Matnli javoblar',text],['Limit holatlari',limited],['Uzilgan ovozli javoblar',interrupted]);
    el('ai-latency-stats').replaceChildren(...stats.map(([label,value])=>{
      const card=document.createElement('div'),term=document.createElement('dt'),number=document.createElement('dd');
      term.textContent=label;number.textContent=value;
      card.append(term,number);return card;
    }));
    el('ai-service-caption').textContent=voiced?voiced+' ta ovozli javob o‘lchandi. Vaqtlar serverdagi bosqichlardan olingan.':'Ovoz vaqti bo‘yicha o‘lchov mavjud emas.';
    el('ai-service-counts').textContent=[...notices].map(([scope,quantity])=>(serviceLabels[scope]||'Gemini')+' · '+quantity+' ta').join(' / ');
    const fast=count(voice.filter(([ms])=>ms<1500));
    const delayed=count(voice.filter(([ms])=>ms>=3000));
    bars('voice-speed-bars',[['1,5 soniyadan kam',fast],['1,5–3 soniya',voiced-fast-delayed],['3 soniya va undan ko‘p',delayed]],voiced);
    el('voice-speed').hidden=!voiced;
    el('ai-service-report').hidden=false;
  }

  let previousReport;
  function render(data) {
    const signature=JSON.stringify(data);
    if(signature===previousReport)return;
    previousReport=signature;
    drawFeedback(data);
    const {activity,eligible,received,average,counts,notes,topics=[]}=data;
    if(activity.title)el('title').textContent=activity.title;
    const events=Array.isArray(activity.aiEvents)?activity.aiEvents:[];
    const analyticsSignature=JSON.stringify([activity.started,activity.ended,activity.timeline,activity.aiAnswersByTopic,activity.aiHeardByTopic,activity.aiPerformance,events]);
    const analyticsChanged=latestAnalytics!==analyticsSignature;
    if(analyticsChanged){
      latestAnalytics=analyticsSignature;
      timeline(activity,events);voiceService(events,activity.aiPerformance);
    }
    if(Number.isFinite(activity.started)&&Number.isFinite(activity.ended)){
      el('report-window').textContent='Sessiya davomiyligi · '+durationLabel(activity.ended-activity.started);
      el('report-window').hidden=false;
    }
    if(analyticsChanged && events.some(item=>item.source==='ai' || item.source==='analysis')){
      el('ai-review').hidden=false;
      const answers=events.filter(item=>item.source==='ai');
      const topics=new Map();
      for(const item of answers){const topic=item.topic||'Mavzu kiritilmagan';topics.set(topic,(topics.get(topic)||0)+1);}
      const totals=Array.isArray(activity.aiAnswersByTopic)?activity.aiAnswersByTopic:[...topics];
      topicBars(totals,activity.aiHeardByTopic||[]);
      const heard=new Set(events.filter(item=>item.source==='ai-delivered').map(item=>item.replyTo));
      const heardCount=(activity.aiHeardByTopic||[]).reduce((sum,[,count])=>sum+count,0);
      el('ai-heard-count').textContent=heardCount+' ta javobning ovozi ustoz brauzerida oxirigacha ijro etildi.';
      const evidence=new Map(events.map(item=>[item.id,item]));
      list('ai-review-events',events.filter(item=>item.source==='ai'||item.source==='analysis').slice(-20).flatMap(item=>{
        const source=evidence.get(item.replyTo||item.evidenceId);
        if(!source)return [];
        const offset=Math.max(0,Math.floor((source.at-activity.started)/1000));
        const time=Math.floor(offset/60)+':'+String(offset%60).padStart(2,'0');
        return [time+' · '+source.text+' — '+(item.source==='ai' ? (pupilNames[item.student]||'AI talaba')+': '+(item.text||'Ovozli javob')+' · '+(heard.has(item.id)?'Eshitildi':item.textOnly?'Matnli javob':'Ovoz tasdiqlanmagan') : item.advice||item.question)];
      }));
      el('ai-evidence-panel').hidden=!el('ai-review-events').children.length;
      const teaching=events.filter(item=>item.source==='analysis' && item.advice && evidence.has(item.evidenceId)).slice(-5).reverse();
      el('ai-teaching-list').replaceChildren(...teaching.map(item=>{
        const source=evidence.get(item.evidenceId);
        const row=document.createElement('li'),tag=document.createElement('small'),advice=document.createElement('strong'),quote=document.createElement('blockquote');
        tag.textContent=[Number.isFinite(source.at)&&Number.isFinite(activity.started)?durationLabel(source.at-activity.started):'',item.topic].filter(Boolean).join(' · ');
        advice.textContent=item.advice;quote.textContent=source.text;
        row.append(tag,advice,quote);return row;
      }));
      el('ai-teaching-panel').hidden=!teaching.length;
    }
    const questionTotal=activity.answered+activity.dismissed+activity.pending.length;
    const seconds=Number.isFinite(activity.durationMs)?Math.floor(Math.max(0,activity.durationMs)/1000):null;
    const duration=seconds===null?'Vaqt yozilmagan':seconds===0 && activity.durationMs>0?'1 soniyadan kam':
      Math.floor(seconds/60)+' daq. '+seconds%60+' son.';
    const metrics=[['Taymer bo‘yicha vaqt',duration],
      activity.participants==null?['Fikr bildira olgan talabalar',eligible]:['Qo‘shilgan talabalar',activity.participants],['Yozma savollar',questionTotal],
      ['Tushunish bahosi',received?average.toLocaleString('uz',{maximumFractionDigits:1})+' / 5':'Baholanmagan']];
    if(Number.isFinite(activity.chatCount))metrics.push(['Chat xabarlari',activity.chatCount]);
    el('metrics').replaceChildren(...metrics.map(([label,value])=>{
      const card=document.createElement('div'),number=document.createElement('strong');
      card.className='metric';number.textContent=value;card.append(number,label);return card;
    }));
    const ranked=topics.filter(row=>row.count>0).sort((a,b)=>b.count-a.count);
    list('topic-counts',ranked.length?ranked.map(row=>row.topic+' — '+row.count+' ta qiyinchilik bildirildi'):
      ['Hozircha muayyan mavzu bo‘yicha qiyinchilik bildirilmagan.']);
    const difficulties=counts.filter(row=>row.issue!=='Qiyinchilik bo‘lmadi' && row.count>0).sort((a,b)=>b.count-a.count);
    const leading=difficulties.filter(row=>row.count===difficulties[0]?.count).map(row=>row.issue).join(', ');
    el('summary').textContent=received
      ? 'Talabalarning mavzuni tushunish bo‘yicha o‘z bahosi o‘rtacha '+average.toLocaleString('uz-UZ',{maximumFractionDigits:1})+' / 5. '+
        (leading?'Eng ko‘p qiyinchilik bildirgan yo‘nalishlar: '+leading+'.':'Fikr bildirgan talabalar qiyinchilik bo‘lmaganini aytdi.')
      : 'Hozircha talabalar fikri kelmagan. Javoblar kelishi bilan xulosa yangilanadi.';
    el('activity').textContent=questionTotal?'Jami '+questionTotal+' ta yozma savol.':'Darsda yozma savol kelmadi.';
    bars('question-bars',questionTotal?[['Yozma javob berildi',activity.answered],
      ['Javob yozilmay yopildi',activity.dismissed],['Ochiq qoldi',activity.pending.length]]:[],questionTotal);
    if(activity.pending.length) {
      el('summary').textContent+=' Dars yakunida '+activity.pending.length+' ta yozma savol ochiq qoldi.';
    } else if(questionTotal && activity.answered===questionTotal) {
      el('summary').textContent+=' Barcha yozma savollarga javob berdingiz.';
    }
    el('coverage').textContent='Fikr bildirdi: '+received+' / '+eligible+' talaba.'+
      (eligible?' Qamrov: '+Math.round(100*received/eligible)+'%.':'');
    bars('counts',counts.filter(row=>row.count).sort((a,b)=>b.count-a.count).map(row=>[row.issue,row.count]),received);
    const advice={'Tushuntirish':'Murakkab tushunchani kichik bosqichlarga ajratib, har bosqichdan so‘ng tushunganlikni tekshiring.',
      'Dars sur’ati':'Mavzular orasida to‘xtab, talabalar davom etishga tayyorligini so‘rang.',
      'Misollar':'Qiyin mavzu uchun bitta misolni talabalar bilan bosqichma-bosqich yeching.',
      'Savol-javob':'Savollarga alohida vaqt ajrating va javob tushunarli bo‘lganini tekshiring.',
      'Boshqa':'Qo‘shimcha izohlardagi takliflarni talabalar bilan aniqlashtiring.'};
    el('next').textContent=[...difficulties.filter(r=>r.count===difficulties[0]?.count).map(r=>advice[r.issue]),
      activity.pending.length?'Quyidagi ochiq savollarga qayting.':''].filter(Boolean).join(' ') || (received?'Talabalar alohida qiyinchilik ko‘rsatmadi.':'Tavsiya uchun talabalar fikri kutilmoqda.');
    list('questions',activity.pending);
    list('notes',notes.length?notes.map(r=>[r.topic,r.issue,r.note].filter(Boolean).join(' — ')):['Hozircha yozma izoh yo‘q.']);
    el('report').hidden=false;
  }
  async function load() {
    try {
      const data=await request();
      el('status').textContent='';
      if(data.role==='teacher')render(data);
      else {
        for(const issue of data.issues)el('issue').add(new Option(issue,issue));
        if(data.title)el('title').textContent=data.title;
        el('topic-field').hidden=!data.topics?.length;
        for(const topic of data.topics || [])el('topic').add(new Option(topic,topic));
        if(data.feedback) {
          for(const field of ['rating','issue','note','topic'])el(field).value=data.feedback[field] ?? '';
          el('status').textContent='Fikringiz saqlangan. Javobingizni yangilashingiz mumkin.';
        }
        el('survey').hidden=false;
      }
    } catch(e){el('status').textContent=e.message+' Qayta urinish uchun sahifani yangilang.';}
    finally {if(host)setTimeout(load,5000);}
  }
  el('survey').onsubmit=async event=>{
    event.preventDefault();
    if(!el('rating').value || !el('issue').value){
      el('status').textContent='Tushunish bahosini va darsdagi qiyinchilikni tanlang.';
      (el('rating').value?el('issue'):el('rating')).focus();
      return;
    }
    const button=el('survey').querySelector('button');
    button.disabled=true;
    try {
      await request({rating:Number(el('rating').value),issue:el('issue').value,note:el('note').value,topic:el('topic').value});
      el('status').textContent='Rahmat! Fikringiz dars statistikasiga qo‘shildi.';
      button.textContent='Fikrni yangilash';
    } catch(e){el('status').textContent=e.message;}
    finally{button.disabled=false;}
  };
  load();
})();
