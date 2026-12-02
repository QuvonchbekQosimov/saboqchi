// Each feed keeps its own two clips. Only the visible clip is decoded continuously.
window.classStudentVideo=(()=>{
  const feeds=new Map();
  let speaker=null,focus=null;
  const dialog=document.getElementById('student-dialog');

  const observer=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      const feed=feeds.get(target);
      if(feed){feed.onScreen=isIntersecting;paint(feed);}
    }
  });

  function paint(feed) {
    const visible=feed.onScreen && !document.hidden &&
      document.body.dataset.lessonView!=='board' &&
      (dialog.open ? dialog.contains(feed.element) : !dialog.contains(feed.element)) &&
      (feed.element.checkVisibility?.({visibilityProperty:true}) ?? true);
    const talking=feed.id===speaker;
    const now=visible && talking ? feed.talk : feed.idle;
    feed.element.dataset.clip=talking && !feed.talk.paused && feed.talk.readyState>=2 ? 'talking' : 'listening';
    for(const video of [feed.idle,feed.talk]){
      if(video===now && visible){
        if(video.paused)void video.play().catch(()=>{});
      }else if(!video.paused)video.pause();
    }
  }

  function register(element,id,large=false) {
    const idle=element.querySelector('video[data-idle]');
    if(!idle)return null;
    const talk=document.createElement('video');
    const variant=path=>large?path.replace(/-tile\.mp4$/,'.mp4'):path;
    idle.autoplay=false;
    if(large)idle.src=variant(idle.dataset.idle);
    talk.src=variant(idle.dataset.talking);
    talk.muted=true;talk.defaultMuted=true;talk.loop=true;talk.playsInline=true;
    talk.preload=large || id===speaker?'auto':'metadata';
    talk.setAttribute('aria-hidden','true');
    talk.dataset.clipRole='talking';
    element.dataset.aiFeed='';
    element.append(talk);
    const feed={element,id,idle,talk,onScreen:false};
    const isActive=()=>element.isConnected && id===speaker && !talk.paused;
    talk.addEventListener('playing',()=>{if(isActive())element.dataset.clip='talking';});
    talk.addEventListener('pause',()=>{element.dataset.clip='listening';});
    talk.addEventListener('error',()=>{element.dataset.clip='listening';});
    feeds.set(element,feed);
    observer.observe(element);
    return feed;
  }

  const update=()=>{for(const feed of feeds.values())paint(feed);};
  for(const card of document.querySelectorAll('#participants-grid [data-student-id]')){
    const element=card.querySelector('.camera-feed');
    if(element)register(element,card.dataset.studentId);
  }
  new MutationObserver(records=>{
    if(records.some(record=>record.type==='childList')){
      for(const [element,feed] of feeds){
        if(element.isConnected)continue;
        observer.unobserve(element);feed.idle.pause();feed.talk.pause();feeds.delete(element);
      }
    }
    update();
  }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-lesson-view','open']});
  document.addEventListener('visibilitychange',update);

  return {
    prepare(id){
      for(const feed of feeds.values())if(feed.id===id && feed.onScreen)feed.talk.preload='auto';
    },
    speak(id){
      if(speaker===id)return;
      speaker=id;
      for(const card of document.querySelectorAll('#participants-grid [data-student-id]')){
        if(card.hasAttribute('data-guest'))continue;
        card.toggleAttribute('data-ai-speaking',card.dataset.studentId===id);
      }
      update();
    },
    focus(element,id){
      if(focus){
        observer.unobserve(focus.element);focus.idle.pause();focus.talk.pause();
        feeds.delete(focus.element);focus=null;
      }
      if(element){
        element.querySelector('[data-clip-role="talking"]')?.remove();
        focus=register(element,id,true);
      }
      update();
    },
  };
})();
