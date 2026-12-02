"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

type Reply = { message: string; quotes?: string[]; item?: number };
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
  const history = useRef<HTMLDivElement>(null);
  useEffect(() => { if (history.current) history.current.scrollTop = history.current.scrollHeight; }, [turns]);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("manba");
    if (!id) return;
    const controller = new AbortController();
    setWorking(true);
    fetch("/api/laboratoriya/manba/" + encodeURIComponent(id), {signal: controller.signal})
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw Error(data.error || "Manbani ochib bo‘lmadi.");
        setSource(data.source);
        setActive(data.source);
        setTurns([{role:"assistant",message:"Ustoz yuborgan manba ochildi. Savol bering yoki mashq tuzing."}]);
      }).catch(error => { if (!controller.signal.aborted) setError(error.message); })
      .finally(() => { if (!controller.signal.aborted) setWorking(false); });
    return () => controller.abort();
  }, []);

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
    setTurns([{ role: "assistant", message: "Manba saqlandi. U haqda savol bering yoki mashq tuzing." }]);
    setInput("");
    setError("");
    nextQuiz.current = 0;
  }

  async function share() {
    setWorking(true);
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
    finally { setWorking(false); }
  }

  async function send(kind: "question" | "quiz" | "check") {
    const value = kind === "quiz" ? "Mashq tuzish" : input.trim();
    if (!active || !value || working) return;
    setWorking(true);
    setError("");
    try {
      const response = await fetch("/api/laboratoriya/ozlashtirish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: active, message: value, kind, item: kind === "quiz" ? nextQuiz.current : quiz }),
        signal: AbortSignal.timeout(8000),
      });
      const answer = await response.json();
      if (!response.ok) throw Error(answer.error || "Mashqni bajarib bo‘lmadi.");
      setTurns(current => [...current.slice(-38), { role: "user", message: value }, { role: "assistant", ...answer }]);
      if (kind === "quiz") {
        setQuiz(answer.item);
        nextQuiz.current++;
      } else if (kind === "check") setQuiz(undefined);
      setInput("");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Mahalliy serverga ulanib bo‘lmadi.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="lab-practice">
      <form onSubmit={start} className="lab-source">
        <label htmlFor="practice-source">O‘zlashtirish manbasi</label>
        <textarea id="practice-source" value={source} onChange={event => setSource(event.target.value)} maxLength={24000} rows={6} placeholder="O‘rganiladigan matnni kiriting" />
        <label className="lab-upload">PDF yoki TXT yuklash
          <input type="file" accept=".pdf,application/pdf,.txt,text/plain" disabled={working} onChange={async event => {
            const file = event.target.files?.[0];
            if (!file) return;
            setWorking(true);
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
        {sharedLink && <div className="lab-source">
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
        <div className="lab-messages" ref={history} role="log" aria-label="O‘zlashtirish suhbati">
          {!turns.length && <p>Manbani kiriting, keyin shu material bo‘yicha savol bering yoki mashq bajaring.</p>}
          {turns.map((turn, index) => <article key={index} data-role={turn.role}><strong>{turn.role === "user" ? "Siz" : "Saboqchi"}</strong><p>{turn.message}</p>{turn.quotes?.map((quote, i) => <blockquote key={i}>{quote}</blockquote>)}</article>)}
        </div>
        <form onSubmit={event => { event.preventDefault(); void send(quiz === undefined ? "question" : "check"); }}>
          <label htmlFor="practice-message">{quiz === undefined ? "Savolingiz" : "Mashq javobi"}</label>
          <input id="practice-message" value={input} maxLength={1000} onChange={event => setInput(event.target.value)} disabled={!active || working} />
          <div className="lab-actions">
            <button className="landing-button landing-button-light" disabled={!active || !input.trim() || working}>{quiz === undefined ? "Yuborish" : "Tekshirish"}</button>
            <button className="landing-button" type="button" disabled={!active || working} onClick={() => void send("quiz")}>Mashq tuzish</button>
          </div>
        </form>
      </div>
      {error && <p className="lab-error" role="alert">{error}</p>}
    </div>
  );
}
