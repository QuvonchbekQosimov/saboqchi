(() => {
  const el = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const host = params.has('host'), room = params.get('room');
  const token = sessionStorage.getItem('lesson-report:'+room+':'+(host?'teacher':'student'));
  el('start').hidden = !host && !params.has('history');
  el('past').hidden = !host;
  if(params.has('history')){
    el('title').textContent='O‘tgan darslar';
    el('history').hidden=false;
    fetch('api/history',{cache:'no-store'}).then(async response=>{
      const data=await response.json();
      if(!response.ok)throw Error(data.error);
      if(!data.reports.length)el('status').textContent='Hisobingizda yakunlangan darslar yo‘q.';
      for(const report of data.reports){
        const a=document.createElement('a'), li=document.createElement('li');
        a.href='closed.html?host=1&room='+encodeURIComponent(report.room);
        a.textContent=(report.title || 'Jonli dars')+' · '+new Date(report.ended).toLocaleDateString('uz');
        li.append(a);el('history-list').append(li);
      }
    }).catch(error=>el('status').textContent=error.message);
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
    const res=await fetch('api/report?room='+encodeURIComponent(room),{headers,method:feedback?'POST':'GET',
      body:feedback?JSON.stringify(feedback):undefined,cache:'no-store'});
    if(!res.headers.get('content-type')?.includes('application/json'))throw Error('Hisobot xizmatiga ulanib bo‘lmadi.');
    const data=await res.json();
    if(!res.ok)throw Error(data.error||'So‘rov bajarilmadi.');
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
      caption.textContent=label+' · '+count+' ta ('+Math.round(100*count/total)+'%)';
      const track=document.createElement('div'),fill=document.createElement('i');
      track.className='bar-track';fill.className='bar-fill';
      fill.style.setProperty('--size',(100*count/total)+'%');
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
  let previousReport;
  function render(data) {
    const signature=JSON.stringify(data);
    if(signature===previousReport)return;
    previousReport=signature;
    drawFeedback(data);
    const {activity,eligible,received,average,counts,notes,topics=[]}=data;
    if(activity.title)el('title').textContent=activity.title;
    const questionTotal=activity.answered+activity.dismissed+activity.pending.length;
    const minutes=Math.max(0,Math.round((activity.ended-activity.started)/60000));
    const metrics=[['Dars davomiyligi',minutes===0?'1 daq.dan kam':minutes+' daq.'],
      activity.participants==null?['Fikr bildira olgan talabalar',eligible]:['Qo‘shilgan talabalar',activity.participants],['Yozma savollar',questionTotal],
      ['Tushunish bahosi',received?average.toLocaleString('uz',{maximumFractionDigits:1})+' / 5':'Hali baho yo‘q']];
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
