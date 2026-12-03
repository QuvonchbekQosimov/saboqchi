"use client";

import { readAccount } from "@/features/account/account-api";
import { requireBrowserLogin } from "@/shared/account-return";
import { FileText, Upload, Send, BookOpen } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

type Reply = { message: string; quotes?: string[]; item?: number; correct?: boolean; mode?: "gemini" | "local" | "fallback"; notice?: string };
type Turn = Reply & { role: "assistant" | "user" };

export function PracticeLab() {
  const [source, setSource] = useState("");
  const [active, setActive] = useState("");
  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [fileNotice,setFileNotice]=useState("");
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  const [quiz, setQuiz] = useState<number>();
  const [sharedLink, setSharedLink] = useState("");
  const [copied, setCopied] = useState(false);
  const nextQuiz = useRef(0);
  const [storageKey,setStorageKey]=useState("");
  const [score,setScore]=useState({correct:0,incorrect:0});
  const [fileName,setFileName]=useState("");
  const [task,setTask]=useState("");
  const [useAi,setUseAi]=useState(false);
  const retry = useRef<(() => Promise<void>) | null>(null);
  const inFlight = useRef(false);

  const history = useRef<HTMLDivElement>(null);
  useEffect(() => { if (history.current) history.current.scrollTop = history.current.scrollHeight; }, [turns]);

  useEffect(() => {
    const id = new URLSearchParams(location.search).get("manba");
    const controller = new AbortController();
    async function open() {
      let key = "";
      let saved: {source:string;active:string;input:string;turns:Turn[];quiz?:number;next?:number;score?:typeof score;sharedLink?:string;fileName?:string} | undefined;
      const restore = () => {
        if (!saved) return;
        setSource(saved.source || "");setActive(saved.active || "");setInput(saved.input || "");
        setTurns(Array.isArray(saved.turns) ? saved.turns : []);setQuiz(saved.quiz);
        setScore(saved.score || {correct:0,incorrect:0});setSharedLink(saved.sharedLink || "");setFileName(saved.fileName || "");
        nextQuiz.current=saved.next || 0;
      };
      setWorking(true);
      setTask(id?"Manba ochilmoqda…":"Mashg‘ulot yuklanmoqda…");
      try {
        const account = await readAccount(AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]));
        if (!account) { requireBrowserLogin();return; }
        key = "saboqchi-practice-v2:" + account.id + ":" + (id || "local");
        try { saved=JSON.parse(localStorage.getItem(key) || "null") || undefined; } catch { /* storage unavailable */ }
        if (!id) { restore();return; }
        const response = await fetch("/api/laboratoriya/manba/" + encodeURIComponent(id),
          {cache:"no-store",signal:AbortSignal.any([controller.signal,AbortSignal.timeout(8000)])});
        if(response.status===401){requireBrowserLogin();return;}
        if(response.status===404){
          setError("Bu manba olib tashlangan yoki uning havolasi eskirgan.");
          return;
        }
        const data = await response.json();
        if (!response.ok) throw Error(data.error || "Manbani ochib bo‘lmadi.");
        if(saved?.active===data.source){restore();return;}
        setSource(data.source);
        setActive(data.source);
        setTurns([{role:"assistant",message:"Ustoz yuborgan manba ochildi. Savol bering yoki mashq tuzing."}]);
      } catch {
        if(!controller.signal.aborted){
          restore();
          setError("Mashg‘ulotni ochib bo‘lmadi. Aloqani tekshirib, qayta urining.");
          retry.current=async()=>{location.reload();};
        }
      } finally {
        if(!controller.signal.aborted){setStorageKey(key);setWorking(false);setTask("");}
      }
    }
    void open();
    return () => controller.abort();
  }, []);

  useEffect(()=>{
    if(!storageKey)return;
    try {localStorage.setItem(storageKey,JSON.stringify({source,active,input,turns,quiz,next:nextQuiz.current,score,sharedLink,fileName}));}
    catch { /* The current session can continue without persistent storage. */ }
  },[storageKey,source,active,input,turns,quiz,score,sharedLink,fileName]);

  function start(event: FormEvent) {
    event.preventDefault();
    retry.current=null;
    if (source.trim().length < 10) {
      setError("Kamida 10 belgili manba kiriting.");
      return;
    }
    setActive(source.trim());
    setSharedLink("");
    setCopied(false);
    setQuiz(undefined);
    setScore({correct:0,incorrect:0});
    setTurns([{ role: "assistant", message: "Manba saqlandi. U haqda savol bering yoki mashq tuzing." }]);
    setInput("");
    setError("");
    nextQuiz.current = 0;
  }

  async function share() {
    if(inFlight.current)return;
    inFlight.current=true;retry.current=null;
    setWorking(true);
    setTask("Ulashish havolasi tayyorlanmoqda…");
    setError("");
    setCopied(false);
    try {
      const response = await fetch("/api/laboratoriya/manba", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({source:active}),signal:AbortSignal.timeout(8000),
      });
      if(response.status===401){requireBrowserLogin();return;}
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Havolani yaratib bo‘lmadi.");
      const url = new URL("/ozlashtirish", location.origin);
      url.searchParams.set("manba",data.id);
      setSharedLink(url.href);
    } catch(error) { setError(error instanceof Error ? error.message : "Havolani yaratib bo‘lmadi."); }
    finally { inFlight.current=false;setWorking(false);setTask(""); }
  }

  async function send(kind: "question" | "quiz" | "check") {
    const value = kind === "quiz" ? "Mashq tuzish" : input.trim();
    if (!active || !value || working || inFlight.current) return;
    inFlight.current=true;retry.current=null;
    const askGemini=kind==="question" && useAi;
    setWorking(true);
    setTask(kind==="quiz"?"Mashq tuzilmoqda…":kind==="check"?"Javob tekshirilmoqda…":askGemini?"Gemini manbani tahlil qilmoqda…":"Manba tekshirilmoqda…");
    setError("");
    try {
      const response = await fetch("/api/laboratoriya/ozlashtirish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: active, message: value, kind, use_ai: askGemini, item: kind === "quiz" ? nextQuiz.current : quiz,
          history: kind === "question" ? turns.slice(-8).map(({role,message})=>({role,message:message.slice(0,1000)})) : [] }),
        signal: AbortSignal.timeout(askGemini?47000:8000),
      });
      if(response.status===401){requireBrowserLogin();return;}
      const answer = await response.json().catch(()=>({}));
      if (!response.ok) throw Error(answer.error || "Mashqni bajarib bo‘lmadi.");
      setTurns(current => [...current.slice(-38), { role: "user", message: value }, { role: "assistant", ...answer }]);
      if (kind === "quiz") {
        setQuiz(answer.item);
        nextQuiz.current++;
      } else if (kind === "check") {
        setScore(current=>({correct:current.correct+(answer.correct===true?1:0),incorrect:current.incorrect+(answer.correct===false?1:0)}));
        if(answer.correct===true)setQuiz(undefined);
      }
      setInput("");
    } catch (error) {
      retry.current=()=>send(kind);
      setError(error instanceof TypeError || error instanceof DOMException ? "Aloqa uzildi yoki javob kechikdi. Savolingiz saqlandi." : error instanceof Error ? error.message : "Mahalliy serverga ulanib bo‘lmadi.");
    } finally {
      inFlight.current=false;setWorking(false);setTask("");
    }
  }

  async function upload(file: File) {
    if(inFlight.current || working)return;
    inFlight.current=true;retry.current=null;setWorking(true);setError("");setFileNotice("");setTask("Fayl o‘qilmoqda…");
    try {
      const extension=file.name.split('.').at(-1)?.toLowerCase();
      if(!file.size)throw Error("Tanlangan fayl bo‘sh.");
      if(file.size>10_000_000)throw Error("Fayl hajmi 10 MB dan oshmasligi kerak.");
      let truncated=false;
      let value:string;
      if(extension==='pdf')value=await (await import("@/shared/media/read-pdf")).readPdf(file,()=>{truncated=true;});
      else if(extension==='docx'){
        const response=await fetch('/api/laboratoriya/ozlashtirish/fayl',{method:'POST',body:file,signal:AbortSignal.timeout(16000),
          headers:{'Content-Type':'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}});
        if(response.status===401){requireBrowserLogin();return;}
        const data=await response.json().catch(()=>({}));
        if(!response.ok)throw Error(data.error||'DOCX faylini o‘qib bo‘lmadi.');
        value=data.source;truncated=Boolean(data.truncated);
      }else if(extension==='txt'){
        const bytes=await file.arrayBuffer();
        try{value=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{throw Error('TXT faylini UTF-8 formatida saqlang.');}
        if(value.includes('\0'))throw Error('TXT faylida o‘qib bo‘lmaydigan belgilar bor.');
      }else throw Error('PDF, DOCX yoki TXT faylini tanlang.');
      if(typeof value!=='string' || value.trim().length<10)throw Error('Faylda o‘qiladigan matn yetarli emas.');
      setSource(value.slice(0,24000));setFileName(file.name);
      setFileNotice(truncated || value.length>24000?"Manbaning birinchi qismi yuklandi. Keyingi bo‘limni alohida yuklashingiz mumkin.":"Fayl matni yuklandi.");
    }catch(error){
      if(error instanceof TypeError || error instanceof DOMException){retry.current=()=>upload(file);setError('Fayl yuklanmadi. Aloqani tekshirib, qayta urining.');}
      else setError(error instanceof Error?error.message:'Faylni o‘qib bo‘lmadi.');
    }finally{inFlight.current=false;setWorking(false);setTask('');}
  }

  return (
    <div className="lab-practice">
      <form noValidate onSubmit={start} className="lab-source">
        <label className="lab-source-title" htmlFor="practice-source"><FileText size={22} aria-hidden="true" /> O‘zlashtirish manbasi</label>
        <textarea id="practice-source" value={source} onChange={event => setSource(event.target.value)} disabled={working} maxLength={24000} rows={6} placeholder="O‘rganiladigan matnni kiriting" />
        <label className="lab-upload" onDragOver={event=>event.preventDefault()} onDrop={event=>{
          event.preventDefault();const file=event.dataTransfer.files[0];if(file)void upload(file);
        }}><Upload size={21} aria-hidden="true" /><span>Faylni tanlash</span><small>{fileName || "PDF, DOCX, TXT · 10 MB gacha"}</small>
          <input type="file" aria-label="Manba faylini yuklash" accept=".pdf,.docx,.txt" disabled={working} onChange={event=>{
            const file=event.currentTarget.files?.[0];event.currentTarget.value="";if(file)void upload(file);
          }} />
        </label>
        <p role="status">{fileNotice}</p>
        <button className="landing-button landing-button-light" type="submit" disabled={working}>{active ? "Yangi manbani ishlatish" : "Mashqni boshlash"}</button>
        {active && <button type="button" className="landing-button" disabled={working} onClick={() => void share()}>Manba havolasini yaratish</button>}
        {sharedLink && <div className="lab-share">
          <label htmlFor="practice-share">Talabaga yuboriladigan havola</label>
          <input id="practice-share" readOnly value={sharedLink} onFocus={event=>event.currentTarget.select()}/>
          <button type="button" className="landing-button" onClick={async()=>{
            try{await navigator.clipboard.writeText(sharedLink);setCopied(true);}
            catch{document.querySelector<HTMLInputElement>("#practice-share")?.select();}
          }}>{copied ? "Nusxalandi" : "Nusxalash"}</button>
        </div>}
      </form>
      <div className="lab-conversation">
        <h2><BookOpen size={22} aria-hidden="true" /> Manba bilan suhbat</h2>
        <p className="lab-score" aria-live="polite">To‘g‘ri: {score.correct} · Xato urinish: {score.incorrect}</p>
        <div className="lab-messages" ref={history} role="log" aria-label="O‘zlashtirish suhbati">
          {!turns.length && <p>Manbani kiriting, keyin shu material bo‘yicha savol bering yoki mashq bajaring.</p>}
          {turns.map((turn, index) => <article key={index} data-role={turn.role}><strong>{turn.role === "user" ? "Siz" : turn.mode === "gemini" ? "Saboqchi · Gemini" : "Saboqchi"}</strong>
            <p>{turn.message}</p>{turn.notice && <small>{turn.notice}</small>}{turn.quotes?.map((quote, i) => <blockquote key={i}>{quote}</blockquote>)}</article>)}
        </div>
        {task && <p className="lab-loading" role="status">{task}</p>}
        <form onSubmit={event => { event.preventDefault(); void send(quiz === undefined ? "question" : "check"); }}>
          <label htmlFor="practice-message">{quiz === undefined ? "Savolingiz" : "Mashq javobi"}</label>
          <input id="practice-message" value={input} maxLength={1000} onChange={event => setInput(event.target.value)} disabled={!active || working} />
          {quiz===undefined && <div className="lab-consent">
            <label><input type="checkbox" checked={useAi} onChange={event=>setUseAi(event.target.checked)} disabled={working} /> Gemini bilan javob olish</label>
            {useAi && <small>Javob uchun savol va manba matni Google Gemini xizmatiga yuboriladi.</small>}
          </div>}
          <div className="lab-actions">
            <button className="landing-button landing-button-light" disabled={!active || !input.trim() || working}><Send size={16} aria-hidden="true" />{quiz === undefined ? "Yuborish" : "Tekshirish"}</button>
            <button className="landing-button" type="button" disabled={!active || working || quiz!==undefined} onClick={() => void send("quiz")}>Mashq tuzish</button>
            {quiz!==undefined && <button type="button" disabled={working} onClick={()=>{setQuiz(undefined);setInput("");}}>Mashqni o‘tkazish</button>}
          </div>
        </form>
      </div>
      {error && <div className="lab-error" role="alert"><p>{error}</p>{retry.current && <button type="button" disabled={working} onClick={()=>void retry.current?.()}>Qayta urinish</button>}</div>}
    </div>
  );
}
