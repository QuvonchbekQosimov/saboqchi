"use client";

import { useEffect, useState, type FormEvent } from "react";

type Lesson = {id:string; title:string; description:string; author:string; votes:number; rating:number|null; mine:boolean};

async function request(path:string, body?:unknown, method=body?"POST":"GET") {
  const res=await fetch("/api/elonlar"+path,{method,cache:"no-store",
    headers:{"Content-Type":"application/json","X-Saboqchi-Account":"1"},
    body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(10000)});
  const data=await res.json();
  if(!res.ok)throw Error(data.error||"So‘rovni bajarib bo‘lmadi.");
  return data;
}
export function LessonBoard() {
  const [lessons,setLessons]=useState<Lesson[]>([]);
  const [notice,setNotice]=useState(""),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false);
  const [page,setPage]=useState(0),[more,setMore]=useState(false);
  async function reload(index=page){
    const data=await request("?page="+index);
    setLessons(data.lessons);setMore(data.more);setPage(index);setLoaded(true);
  }
  async function changePage(index:number){
    setBusy(true);
    try{await reload(index);}catch{setNotice("E’lonlarni yuklab bo‘lmadi.");}
    finally{setBusy(false);}
  }
  async function editLesson(event:FormEvent<HTMLFormElement>,id:string){
    event.preventDefault();setBusy(true);
    try{await request("/"+id,Object.fromEntries(new FormData(event.currentTarget)),"PATCH");await reload();setNotice("E’lon yangilandi.");}
    catch(err){setNotice(err instanceof Error?err.message:"Qayta urinib ko‘ring.");}
    finally{setBusy(false);}
  }
  async function archive(id:string){
    if(!window.confirm("E’lonni arxivlaysizmi? Havola talabalar uchun yopiladi."))return;
    setBusy(true);
    try{await request("/"+id,undefined,"DELETE");await reload();setNotice("E’lon arxivlandi.");}
    catch(err){setNotice(err instanceof Error?err.message:"Qayta urinib ko‘ring.");}
    finally{setBusy(false);}
  }
  useEffect(()=>{reload().catch(()=>setNotice("E’lonlarni yuklab bo‘lmadi."));},[]);
  async function submit(e:FormEvent<HTMLFormElement>,id?:string){
    e.preventDefault();if(busy)return;
    const form=e.currentTarget,data=new FormData(form);setBusy(true);setNotice("");
    try{
      if(id)await request("/"+id+"/baho",{stars:Number(data.get("stars"))});
      else await request("",Object.fromEntries(data));
      await reload(id?page:0);form.reset();setNotice(id?"Bahoyingiz saqlandi.":"Dars bosh sahifaga joylandi.");
    }catch(err){setNotice(err instanceof Error?err.message:"Qayta urinib ko‘ring.");}
    finally{setBusy(false);}
  }
  return <section className="landing-width lab-section lesson-board" id="elonlar" aria-labelledby="board-heading">
    <h2 id="board-heading">Ustozlarning darslari</h2>
    <details><summary>Dars joylash</summary><p>Darsni joylash va baholash uchun <a href="/kirish">hisobingizga kiring</a>.</p>
      <form onSubmit={e=>void submit(e)}><label>Dars nomi<input name="title" required maxLength={160}/></label>
      <label>E’lon matni<textarea name="description" required maxLength={600}/></label>
      <label>Dars materiali<textarea name="source" required minLength={10} maxLength={24000} rows={5}/></label>
      <button className="landing-button landing-button-light" disabled={busy}>Darsni e’lon qilish</button></form>
    </details>
    <p role="status">{notice}</p>
    {loaded && !lessons.length && <p>Hali dars e’lon qilinmagan.</p>}
    <div className="lab-cards">{lessons.map(l=><article key={l.id}><h3>{l.title}</h3><p>{l.author}</p><p>{l.description}</p>
      <p>{l.votes?`Reyting ${l.rating} / 5 · ${l.votes} ta baho`:"Hali baholanmagan"}</p>
      <a className="landing-button landing-button-light" href={"/ozlashtirish?manba="+encodeURIComponent(l.id)}>Darsni ochish</a>
      {l.mine ? <details><summary>E’lonni tahrirlash</summary>
        <form onSubmit={e=>void editLesson(e,l.id)}>
          <label>Dars nomi<input name="title" required maxLength={160} defaultValue={l.title}/></label>
          <label>E’lon matni<textarea name="description" required maxLength={600} defaultValue={l.description}/></label>
          <label>Yangi material (ixtiyoriy)<textarea name="source" minLength={10} maxLength={24000}/></label>
          <button disabled={busy}>Saqlash</button>
        </form>
        <button type="button" disabled={busy} onClick={()=>void archive(l.id)}>Arxivlash</button>
      </details> : <form onSubmit={e=>void submit(e,l.id)}><label>Baho<select required name="stars" defaultValue=""><option value="">Tanlang</option>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label><button disabled={busy}>Baholash</button></form>}
    </article>)}</div>
    {(page>0 || more) && <nav className="lab-actions" aria-label="E’lon sahifalari">
      <button disabled={busy || page===0} onClick={()=>void changePage(page-1)}>Oldingi sahifa</button>
      <span>{page+1}-sahifa</span>
      <button disabled={busy || !more} onClick={()=>void changePage(page+1)}>Keyingi sahifa</button>
    </nav>}
  </section>;
}
