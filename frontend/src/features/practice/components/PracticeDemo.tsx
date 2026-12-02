"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, Download, Pencil, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { downloadLessonReport, observationLabels, reportText } from "@/features/lesson/services/lesson-report";
import type { Observation } from "@/features/lesson/model/lesson.schema";
import { assess, nextStep, solution, steps, speed, time, distance } from "../data/sample-lesson";

const Board = dynamic(() => import("@/shared/board/Board"), {
  ssr: false,
  loading: () => <div className="board-loading" role="status">Doska yuklanmoqda…</div>,
});

export function PracticeDemo() {
  const [step, setStep] = useState(0);
  const [visitedPractice, setVisitedPractice] = useState(false);
  const [attempted,setAttempted]=useState(false);
  const [answer, setAnswer] = useState("");
  const [explanation, setExplanation] = useState("");
  const [observations, setObservations] = useState<Observation[]>([]);
  const title = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    if (moved.current) title.current?.focus();
  }, [step]);

  function goTo(index: number) {
    moved.current = true;
    if (index === 1) setVisitedPractice(true);
    setStep(index);
  }

  function finish() {
    setAttempted(true);
    if (assess(answer).status==="unchecked") {document.getElementById("practice-answer")?.focus();return;}
    const result: Observation = {
      concept: "Hisoblangan masofa",
      quote: answer.trim(),
      sourceQuote: solution,
      ...assess(answer),
    };
    const open: Observation = {
      concept: "Doskadagi chizma va izoh",
      status: "unchecked",
      reason: "Ushbu namunada avtomatik tekshiruv faqat sonli natijaga qo‘llanadi.",
      quote: explanation.trim(),
      sourceQuote: "",
    };
    setObservations([result, open]);
    goTo(2);
  }

  return <section className="practice-demo" aria-labelledby="practice-title">
    <header className="practice-header">
      <p className="practice-label">Tayyor namuna · Fizika</p>
      <h1 id="practice-title">Tezlikdan masofani topish</h1>
      <p>Misolni o‘qing, doskada ishlab ko‘ring va natijangizni tekshiring. Namuna AI ulanishisiz ishlaydi.</p>
    </header>
    <ol className="practice-steps" aria-label="Mashq bosqichlari">
      {steps.map((label, index) => <li key={label} aria-current={step === index ? "step" : undefined}>{label}</li>)}
    </ol>
    <div className="practice-grid">
      <div className="practice-visual" hidden={step === 0}>
        <div className="practice-board-heading"><Pencil size={18} aria-hidden="true" /><h2>Mashq doskasi</h2></div>
        <div className="board-surface">
          {visitedPractice && <Board saved={null} onReady={() => {}} onChange={() => {}} />}
        </div>
      </div>
      {step === 0 && <figure className="practice-example" aria-label="Tezlik grafigi namunasi">
        <figcaption>Doimiy tezlik grafigi</figcaption>
        <div className="practice-graph" role="img" aria-label="Tezlik 0 dan 3 soniyagacha 2 metr taqsim soniya. Bo‘yalgan yuza 6 metrga teng.">
          <span className="practice-speed-unit">Tezlik (m/s)</span>
          <span className="practice-time-unit">Vaqt (s)</span>
          <span className="practice-graph-speed">2</span><span className="practice-graph-time">3</span><span className="practice-graph-origin">0</span>
          <div className="practice-graph-area">6 m</div>
        </div>
      </figure>}
      <div className="practice-content">
        <h2 ref={title} tabIndex={-1}>{step === 0 ? "Misolni ko‘rib chiqamiz" : step === 1 ? "Endi siz hisoblang" : "Mashq xulosasi"}</h2>
        {step === 0 && <>
          <p>Tezlik o‘zgarmasa, masofa tezlik bilan vaqtning ko‘paytmasiga teng. Tezlik grafigida bu chiziq ostidagi to‘rtburchak yuzidir.</p>
          <p className="practice-formula">2 m/s × 3 s = 6 m</p>
          <button className="button primary" type="button" onClick={() => goTo(1)}>Mashqni boshlash <ArrowRight size={18} aria-hidden="true" /></button>
        </>}
        {step === 1 && <>
          <p>Velosipedchi {time} soniya davomida {speed} m/s tezlikda harakatlandi. U qancha masofa bosib o‘tdi?</p>
          <form className="practice-form" onSubmit={event => { event.preventDefault(); finish(); }}>
            <label htmlFor="practice-answer">Masofa (metr)</label>
            <input id="practice-answer" aria-invalid={attempted && assess(answer).status==="unchecked"} aria-describedby={attempted && assess(answer).status==="unchecked"?"practice-answer-error":undefined} type="text" inputMode="decimal" maxLength={48} value={answer} onChange={event => setAnswer(event.target.value)} />
            {attempted && assess(answer).status==="unchecked" && <p id="practice-answer-error" role="alert">Masofani son bilan kiriting. Masalan, 12.</p>}
            <label htmlFor="practice-explanation">Qanday topdingiz? <small>(ixtiyoriy)</small></label>
            <textarea id="practice-explanation" rows={3} maxLength={1500} value={explanation} onChange={event => setExplanation(event.target.value)} />
            <button className="button primary" type="submit">Xulosani ko‘rish <ArrowRight size={18} aria-hidden="true" /></button>
            <button className="button secondary" type="button" onClick={() => goTo(0)}>Misolga qaytish</button>
          </form>
        </>}
        {step === 2 && <>
          <ul className="practice-observations">
            {observations.map(item => <li key={item.concept} data-status={item.status}>
              <strong>{item.concept} · {observationLabels[item.status]}</strong>
              <span>{item.reason}</span>
            </li>)}
          </ul>
          <p>{nextStep}</p>
          <div className="practice-actions">
            <button className="button primary" type="button" onClick={() => goTo(1)}><RotateCcw size={16} aria-hidden="true" /> Javobni tahrirlash</button>
            <button className="button secondary" type="button" onClick={() => downloadLessonReport(reportText("Tayyor namuna · Fizika", "Tezlikdan masofani topish", observations, nextStep))}><Download size={16} aria-hidden="true" /> Xulosani yuklash</button>
            <Link className="button text-button" href="/#laboratoriyalar">Rejimlarni ko‘rish <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
        </>}
      </div>
    </div>
  </section>;
}
