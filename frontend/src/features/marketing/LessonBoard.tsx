"use client";

import { useEffect, useState, type FormEvent } from "react";

type Lesson = {id:string; title:string; description:string; author:string; votes:number; rating:number|null; mine:boolean;category:string;level:string};
type Notice = {text:string;error?:boolean};
const categories = {math:"Matematika",science:"Tabiiy fanlar",languages:"Tillar",technology:"Texnologiya",humanities:"Ijtimoiy va gumanitar fanlar",other:"Boshqa"};
const levels = {general:"Umumiy",beginner:"Boshlang‘ich",intermediate:"O‘rta",advanced:"Ilg‘or"};
type Filters = {q:string;category:string;level:string;sort:string};
const defaults:Filters={q:"",category:"",level:"",sort:"new"};

function categoryOptions() {
  return Object.entries(categories).map(([value,label])=><option key={value} value={value}>{label}</option>);
}
function levelOptions() {
  return Object.entries(levels).map(([value,label])=><option key={value} value={value}>{label}</option>);
}

async function request(path:string, body?:unknown, method=body?"POST":"GET",signal:AbortSignal=AbortSignal.timeout(10000)) {
  const res=await fetch("/api/elonlar"+path,{method,cache:"no-store",
    headers:{"Content-Type":"application/json","X-Saboqchi-Account":"1"},
    body:body?JSON.stringify(body):undefined,signal});
  const data=await res.json();
  if(!res.ok)throw Error(data.error||"So‘rovni bajarib bo‘lmadi.");
  return data;
}
export function LessonBoard() {
  const [signedIn,setSignedIn]=useState<boolean|null>(null);
  const [lessons,setLessons]=useState<Lesson[]>([]);
  const [notice,setNotice]=useState<Notice>(),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false);
  const [page,setPage]=useState(0),[more,setMore]=useState(false);
  const [filters,setFilters]=useState<Filters>(defaults);
  async function reload(index=page,signal?:AbortSignal,selected=filters){
    const params=new URLSearchParams({...selected,page:String(index)});
    const data=await request("?"+params,undefined,"GET",signal);
    setSignedIn(data.signedIn);
    setLessons(data.lessons);setMore(data.more);setPage(index);setLoaded(true);
  }
  async function find(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(busy)return;
    const fields=new FormData(event.currentTarget);
    const selected={q:String(fields.get("q")??"").trim(),category:String(fields.get("category")??""),level:String(fields.get("level")??""),sort:String(fields.get("sort")??"new")};
    setBusy(true);setNotice(undefined);
    try{await reload(0,undefined,selected);setFilters(selected);}
    catch(error){showError(error);}
    finally{setBusy(false);}
  }
  function showError(error:unknown){
    setNotice({text:error instanceof Error?error.message:"Qayta urinib ko‘ring.",error:true});
  }
  function validate(form:HTMLFormElement,editing=false){
    const fields=new FormData(form);
    const rules=[
      ["title",1,"Dars nomini kiriting."],
      ["description",1,"E’lon matnini kiriting."],
      ["source",10,"Dars materiali kamida 10 belgidan iborat bo‘lishi kerak."],
    ] as const;
    for(const [name,min,message] of rules){
      const value=String(fields.get(name)??"").trim();
      if(name==="source" && editing && !value){fields.delete(name);continue;}
      if(value.length<min){
        showError(Error(message));
        (form.elements.namedItem(name) as HTMLElement|null)?.focus();
        return null;
      }
      fields.set(name,value);
    }
    return Object.fromEntries(fields);
  }
  async function changePage(index:number){
    setBusy(true);
    try{await reload(index);}catch{showError(Error("E’lonlarni yuklab bo‘lmadi."));}
    finally{setBusy(false);}
  }
  async function editLesson(event:FormEvent<HTMLFormElement>,id:string){
    event.preventDefault();if(busy)return;
    const fields=validate(event.currentTarget,true);if(!fields)return;
    setBusy(true);setNotice(undefined);
    try{await request("/"+id,fields,"PATCH");await reload();setNotice({text:"E’lon yangilandi."});}
    catch(err){showError(err);}
    finally{setBusy(false);}
  }
  async function archive(id:string){
    if(!window.confirm("E’lonni arxivlaysizmi? Havola talabalar uchun yopiladi."))return;
    setBusy(true);
    try{await request("/"+id,undefined,"DELETE");await reload();setNotice({text:"E’lon arxivlandi."});}
    catch(err){showError(err);}
    finally{setBusy(false);}
  }
  useEffect(()=>{
    const controller=new AbortController();
    reload(0,AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])).catch(()=>{
      if(!controller.signal.aborted)showError(Error("E’lonlarni yuklab bo‘lmadi."));
    });
    return ()=>controller.abort();
  },[]);
  async function submit(e:FormEvent<HTMLFormElement>,id?:string){
    e.preventDefault();if(busy || !signedIn)return;
    const form=e.currentTarget;
    const fields=id?null:validate(form);
    const stars=Number(new FormData(form).get("stars"));
    if(id && (!Number.isInteger(stars)||stars<1||stars>5)){
      showError(Error("1 dan 5 gacha baho tanlang."));
      (form.elements.namedItem("stars") as HTMLElement|null)?.focus();
      return;
    }
    if(!id&&!fields)return;
    setBusy(true);setNotice(undefined);
    try{
      if(id)await request("/"+id+"/baho",{stars});
      else await request("",fields);
      await reload(id?page:0);form.reset();setNotice({text:id?"Bahoyingiz saqlandi.":"Dars e’lon qilindi."});
    }catch(err){showError(err);}
    finally{setBusy(false);}
  }
  return <section className="landing-width lab-section lesson-board" id="elonlar" aria-labelledby="board-heading">
    <h1 id="board-heading">Ustozlarning darslari</h1>
    {signedIn===false && <p>Dars joylash va baholash uchun <a href="/kirish?keyingi=/darslar">hisobingizga kiring</a>.</p>}
    {signedIn && <details><summary>Dars joylash</summary>
      <form noValidate onSubmit={e=>void submit(e)}><label>Dars nomi<input name="title" required maxLength={160}/></label>
      <label>Yo‘nalish<select name="category" defaultValue="other">{categoryOptions()}</select></label>
      <label>Dars darajasi<select name="level" defaultValue="general">{levelOptions()}</select></label>
      <label>E’lon matni<textarea name="description" required maxLength={600}/></label>
      <label>Dars materiali<textarea name="source" required minLength={10} maxLength={24000} rows={5}/></label>
      <button className="landing-button landing-button-light" disabled={busy}>Darsni e’lon qilish</button></form>
    </details>}
    <form className="lesson-filters" role="search" onSubmit={e=>void find(e)}>
      <label>Dars qidirish<input name="q" type="search" maxLength={120} placeholder="Dars nomi, mavzu yoki ustoz" /></label>
      <label>Fan yoki yo‘nalish<select name="category"><option value="">Barcha yo‘nalishlar</option>{categoryOptions()}</select></label>
      <label>Daraja<select name="level"><option value="">Barcha darajalar</option>{levelOptions()}</select></label>
      <label>Saralash<select name="sort"><option value="new">Eng yangi</option><option value="top">Yuqori baholangan</option></select></label>
      <button type="submit" disabled={busy}>Qidirish</button>
    </form>
    {notice && <p className="lesson-notice" data-error={notice.error} role={notice.error?"alert":"status"}>{notice.text}</p>}
    {loaded && !lessons.length && <p>{filters.q || filters.category || filters.level ? "Qidiruvga mos dars topilmadi." : "Hali dars e’lon qilinmagan."}</p>}
    <div className="lab-cards">{lessons.map(l=><article key={l.id}><h2>{l.title}</h2><p className="lesson-author">{l.author}</p><p>{l.description}</p>
      <p className="lesson-rating">{l.votes?`Reyting ${l.rating} / 5 · ${l.votes} ta baho`:"Hali baholanmagan"}</p>
      <p className="lesson-author">{categories[l.category as keyof typeof categories]} · {levels[l.level as keyof typeof levels]}</p>
      <div className="lab-actions"><a className="landing-button landing-button-light" href={"/ozlashtirish?manba="+encodeURIComponent(l.id)}>Darsni ochish</a></div>
      {l.mine ? <details><summary>E’lonni tahrirlash</summary>
        <form noValidate onSubmit={e=>void editLesson(e,l.id)}>
          <label>Dars nomi<input name="title" required maxLength={160} defaultValue={l.title}/></label>
          <label>Yo‘nalish<select name="category" defaultValue={l.category}>{categoryOptions()}</select></label>
          <label>Dars darajasi<select name="level" defaultValue={l.level}>{levelOptions()}</select></label>
          <label>E’lon matni<textarea name="description" required maxLength={600} defaultValue={l.description}/></label>
          <label>Yangi material (ixtiyoriy)<textarea name="source" minLength={10} maxLength={24000}/></label>
          <button disabled={busy}>Saqlash</button>
        </form>
        <button type="button" disabled={busy} onClick={()=>void archive(l.id)}>Arxivlash</button>
      </details> : signedIn && <form noValidate onSubmit={e=>void submit(e,l.id)}><label>Baho<select required name="stars" defaultValue=""><option value="">Tanlang</option>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label><button disabled={busy}>Baholash</button></form>}
    </article>)}</div>
    {(page>0 || more) && <nav className="lab-actions" aria-label="E’lon sahifalari">
      <button disabled={busy || page===0} onClick={()=>void changePage(page-1)}>Oldingi sahifa</button>
      <span>{page+1}-sahifa</span>
      <button disabled={busy || !more} onClick={()=>void changePage(page+1)}>Keyingi sahifa</button>
    </nav>}
  </section>;
}
