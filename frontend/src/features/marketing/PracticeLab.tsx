"use client";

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

  const history = useRef<HTMLDivElement>(null);
  useEffect(() => { if (history.current) history.current.scrollTop = history.current.scrollHeight; }, [turns]);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("manba");
    const key = "saboqchi-practice-v1:" + (id || "local");
    let saved: {source:string;active:string;input:string;turns:Turn[];quiz?:number;next?:number;score?:typeof score;sharedLink?:string} | undefined;
    try { saved=JSON.parse(localStorage.getItem(key) || "null") || undefined; } catch { /* storage unavailable */ }
    const restore = () => {
      if (!saved) return;
      setSource(saved.source || "");setActive(saved.active || "");setInput(saved.input || "");
      setTurns(Array.isArray(saved.turns) ? saved.turns : []);setQuiz(saved.quiz);
      setScore(saved.score || {correct:0,incorrect:0});setSharedLink(saved.sharedLink || "");
      nextQuiz.current=saved.next || 0;
    };
    if (!id) { restore();setStorageKey(key);return; }
    const controller = new AbortController();
    setWorking(true);
    setTask("Manba ochilmoqda…");
    fetch("/api/laboratoriya/manba/" + encodeURIComponent(id), {signal: controller.signal})
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw Error(data.error || "Manbani ochib bo‘lmadi.");
        if(saved?.active===data.source){restore();return;}
        setSource(data.source);
        setActive(data.source);
        setTurns([{role:"assistant",message:"Ustoz yuborgan manba ochildi. Savol bering yoki mashq tuzing."}]);
      }).catch(error => {
        if (!controller.signal.aborted) {
          restore();
          setError(error.message);
        }
      })
      .finally(() => { if (!controller.signal.aborted) {setStorageKey(key);setWorking(false);setTask("");} });
    return () => controller.abort();
  }, []);

  useEffect(()=>{
    if(!storageKey)return;
    try {localStorage.setItem(storageKey,JSON.stringify({source,active,input,turns,quiz,next:nextQuiz.current,score,sharedLink}));}
    catch { /* The current session can continue without persistent storage. */ }
  },[storageKey,source,active,input,turns,quiz,score,sharedLink]);

  function start(event: FormEvent) {
    event.preventDefault();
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
    setWorking(true);
    setTask("Ulashish havolasi tayyorlanmoqda…");
    setError("");
    setCopied(false);
    try {
      const response = await fetch("/api/laboratoriya/manba", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({source:active}),signal:AbortSignal.timeout(8000),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Havolani yaratib bo‘lmadi.");
      const url = new URL("/ozlashtirish", location.origin);
      url.searchParams.set("manba",data.id);
      setSharedLink(url.href);
    } catch(error) { setError(error instanceof Error ? error.message : "Havolani yaratib bo‘lmadi."); }
    finally { setWorking(false);setTask(""); }
  }

  async function send(kind: "question" | "quiz" | "check") {
    const value = kind === "quiz" ? "Mashq tuzish" : input.trim();
    if (!active || !value || working) return;
    const askGemini=kind==="question" && useAi;
    setWorking(true);
    setTask(kind==="quiz"?"Mashq tuzilmoqda…":kind==="check"?"Javob tekshirilmoqda…":askGemini?"Gemini manbani tahlil qilmoqda…":"Manba tekshirilmoqda…");
    setError("");
    try {
      const response = await fetch("/api/laboratoriya/ozlashtirish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: active, message: value, kind, use_ai: askGemini, item: kind === "quiz" ? nextQuiz.current : quiz }),
        signal: AbortSignal.timeout(askGemini?47000:8000),
      });
      const answer = await response.json();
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
      setError(error instanceof Error ? error.message : "Mahalliy serverga ulanib bo‘lmadi.");
    } finally {
      setWorking(false);setTask("");
    }
  }

  return (
    <div className="lab-practice">
      <form noValidate onSubmit={start} className="lab-source">
        <label htmlFor="practice-source">O‘zlashtirish manbasi</label>
        <textarea id="practice-source" value={source} onChange={event => setSource(event.target.value)} maxLength={24000} rows={6} placeholder="O‘rganiladigan matnni kiriting" />
        <label className="lab-upload"><span>Faylni tanlash</span><small>{fileName || "PDF yoki TXT · Fayl tanlanmagan"}</small>
          <input type="file" aria-label="PDF yoki TXT yuklash" accept=".pdf,application/pdf,.txt,text/plain" disabled={working} onChange={async event => {
            const file = event.target.files?.[0];
            if (!file) return;
            setFileName(file.name);setWorking(true);
            setError("");
            setFileNotice("");
            try {
              if (file.size > 10_000_000) throw Error("10 MB dan kichik fayl tanlang.");
              let truncated=false;
              const value = file.name.toLowerCase().endsWith(".pdf") ? await (await import("@/shared/media/read-pdf")).readPdf(file,()=>{truncated=true;}) : await file.text();
              setSource(value.slice(0,24000));
              setFileNotice(truncated || value.length>24000
                ? "Material qisqartirildi. Mashq faqat maydonda ko‘rsatilgan matnga asoslanadi. Keyingi bo‘limni alohida yuklashingiz mumkin."
                : "Fayl matni yuklandi.");
            } catch (error) {
              setError(error instanceof Error ? error.message : "Faylni o‘qib bo‘lmadi.");
            } finally { setWorking(false); }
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
        <h2>Manba bilan suhbat</h2>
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
            <button className="landing-button landing-button-light" disabled={!active || !input.trim() || working}>{quiz === undefined ? "Yuborish" : "Tekshirish"}</button>
            <button className="landing-button" type="button" disabled={!active || working || quiz!==undefined} onClick={() => void send("quiz")}>Mashq tuzish</button>
            {quiz!==undefined && <button type="button" disabled={working} onClick={()=>{setQuiz(undefined);setInput("");}}>Mashqni o‘tkazish</button>}
          </div>
        </form>
      </div>
      {error && <p className="lab-error" role="alert">{error}</p>}
    </div>
  );
}
