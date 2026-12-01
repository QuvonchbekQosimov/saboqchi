"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Check, RotateCcw, Sparkles, UserRound } from "lucide-react";
import styles from "./lesson-walkthrough.module.css";

const stages = ["O‘rganish", "Savol-javob", "Xulosa"] as const;
const questions = [
  {
    role: "AI o‘quvchi",
    title: "«Taqdimotim yaxshimi?» desam bo‘ladimi?",
    context: "Tinglovchidan taqdimotingizning kirish qismi haqida fikr olmoqchisiz.",
    answers: [
      { label: "Taqdimotim sizga yoqdimi?", correct: false, feedback: "Bu savolga «ha» yoki «yo‘q» deb javob berish mumkin. Qaysi qism haqida fikr kerakligini ayting." },
      { label: "Kirishda mavzuning qaysi joyi tushunarsiz qoldi?", correct: true, feedback: "Kirish qismini aniq ko‘rsatdingiz. Tinglovchi qayerda chalg‘iganini ayta oladi." },
      { label: "Yaxshiroq gapirish uchun nima qilish kerak?", correct: false, feedback: "Bu savol umumiy maslahat beradi. Taqdimotingizning aynan kirish qismi haqida so‘rab ko‘ring." },
    ],
  },
  {
    role: "Madina · Taklif qilingan do‘st",
    title: "Taqdimotim besh daqiqaga sig‘masa, qanday so‘rayman?",
    context: "Do‘stingiz taqdimot rejasini qisqartirmoqchi. Unga mos savolni tanlang.",
    answers: [
      { label: "Besh daqiqaga sig‘dirish uchun qaysi fikrlarni qoldirganim ma’qul?", correct: true, feedback: "Vaqt chegarasini va kerakli yordamni aytdingiz. Tinglovchi qaysi fikrlar muhimligini tushuntira oladi." },
      { label: "Taqdimotim sizga uzun tuyuldimi?", correct: false, feedback: "Savol taassurotni aniqlaydi. Qaysi fikrlarni qoldirish kerakligini so‘rasangiz, javob asosida rejangizni o‘zgartira olasiz." },
      { label: "Boshqa mavzu tanlaganim yaxshimi?", correct: false, feedback: "Mavzuni almashtirish haqida so‘rashdan oldin, vaqt chegarasini aytib, qaysi fikrlarni qoldirishni so‘rab ko‘ring." },
    ],
  },
] as const;

const introTitle = "Yaxshi savol qanday beriladi?";
const resultTitle = "Savolingiz aniq bo‘ldi.";

export function LessonWalkthrough({ className }: { className: string }) {
  const [stage, setStage] = useState(0);
  const [selection, setSelection] = useState<number | null>(null);
  const [feedback, setFeedback] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);
  const finished = stage > questions.length;
  const question = questions[stage - 1];
  const answer = selection === null ? undefined : question?.answers[selection];
  const correct = Boolean(feedback && answer?.correct);
  const currentStep = finished ? 2 : question ? 1 : 0;

  useEffect(() => {
    if (moveFocus.current) heading.current?.focus();
  }, [stage]);

  function goTo(nextStage: number) {
    moveFocus.current = true;
    setStage(nextStage);
    setSelection(null);
    setFeedback("");
  }

  function checkAnswer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (correct) {
      goTo(stage + 1);
      return;
    }
    setFeedback(answer?.feedback ?? "Davom etish uchun javobni tanlang.");
  }

  const ActorIcon = finished ? Check : stage === 2 ? UserRound : Sparkles;

  return (
    <article className={styles["lesson-tour"] + " " + className} aria-labelledby="tour-title">
      <ol className={styles["tour-steps"]} aria-label="Mashq bosqichlari">
        {stages.map((label, index) => (
          <li key={label} aria-current={index === currentStep ? "step" : undefined} data-complete={index < currentStep}>
            <span aria-hidden="true">{index < currentStep ? <Check size={13} /> : index + 1}</span>
            {label}
          </li>
        ))}
      </ol>

      <div className={styles["tour-body"]} key={stage}>
        <div className={styles["tour-meta"]}>
          <p className={styles["tour-role"]} data-guest={stage === 2} data-finished={finished}>
            <ActorIcon size={16} aria-hidden="true" />
            {question?.role ?? (finished ? "Mashq yakuni" : "AI ustoz")}
          </p>
          {question && <span className={styles["tour-count"]}>{questions.length} savoldan {stage}-si</span>}
        </div>

        <h3 id="tour-title" ref={heading} tabIndex={-1}>
          {question?.title ?? (finished ? resultTitle : introTitle)}
        </h3>

        {stage === 0 && <>
          <p className={styles["tour-copy"]}>Aniq savol tinglovchiga nimaga e’tibor berishni ko‘rsatadi. Taqdimot haqida fikr so‘raganda, qaysi qism va qanday yordam kerakligini ayting.</p>
          <blockquote className={styles["tour-example"]}>«Kirishda mavzuni tezroq tushunish uchun qaysi misolni keltirsam bo‘ladi?»</blockquote>
          <button className={styles["tour-primary"]} type="button" onClick={() => goTo(1)}>
            Endi men tushuntiraman <ArrowRight size={18} aria-hidden="true" />
          </button>
        </>}

        {question && (
          <form onSubmit={checkAnswer}>
            <p className={styles["tour-copy"]}>{question.context}</p>
            <fieldset className={styles["tour-answers"]} aria-describedby="tour-feedback" disabled={correct}>
              <legend>Qaysi savol yordam beradi?</legend>
              {question.answers.map(({ label }, index) => (
                <label key={label} data-correct={correct && index === selection}>
                  <input type="radio" name="tour-answer" checked={index === selection}
                    onChange={() => { setSelection(index); setFeedback(""); }} />
                  <span>{label}</span>
                  {correct && index === selection && <Check size={17} aria-hidden="true" />}
                </label>
              ))}
            </fieldset>
            <p id="tour-feedback" className={styles["tour-feedback"]} data-correct={correct} role="status">{feedback}</p>
            <div className={styles["tour-actions"]}>
              <button className={styles["tour-primary"]} type="submit">
                {correct ? (stage === questions.length ? "Mashqni yakunlash" : "Keyingi savol") : "Javobni tekshirish"}
                <ArrowRight size={18} aria-hidden="true" />
              </button>
              <button className={styles["tour-secondary"]} type="button" onClick={() => goTo(0)}>Izohga qaytish</button>
            </div>
          </form>
        )}

        {finished && <>
          <p className={styles["tour-copy"]}>Ikkala vaziyatda ham tinglovchiga qaysi fikrga e’tibor berish va qanday yordam kerakligini ko‘rsata oldingiz.</p>
          <div className={styles["tour-example"]}>
            <strong>O‘zingiz sinab ko‘ring</strong>
            <p>Keyingi taqdimotingiz uchun bir savol yozing. Unda tinglovchi qaysi qismga e’tibor berishi kerakligini ayting.</p>
          </div>
          <button className={styles["tour-secondary"]} type="button" onClick={() => goTo(0)}>
            <RotateCcw size={17} aria-hidden="true" /> Qayta boshlash
          </button>
        </>}
      </div>
    </article>
  );
}
