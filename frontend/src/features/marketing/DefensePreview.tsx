"use client";

import { useId, useState } from "react";
import { ChevronDown, GraduationCap, Sparkles, UserRound } from "lucide-react";
import styles from "./defense-preview.module.css";

const committee = [
  {
    role: "AI o‘qituvchi",
    Icon: Sparkles,
    question: "Nega tadqiqot uchun so‘rovnomani tanladingiz?",
    answer: "Bir xil savollar orqali turli kursdagi talabalarning o‘qish odatlarini solishtirmoqchi edim. So‘rovnoma bunga yordam berdi. Javoblar talabalarning o‘z kuzatuvlariga asoslanganini ham hisobga oldim.",
  },
  {
    role: "Taklif qilingan ustoz",
    Icon: UserRound,
    question: "Natijalaringizni boshqa universitetlarga ham tatbiq etsa bo‘ladimi?",
    answer: "So‘rovnomada bitta universitet talabalari qatnashgan. Bu natijalarni boshqa universitetlarga tatbiq etishdan oldin u yerda ham xuddi shu savollar bilan tadqiqot o‘tkazgan bo‘lardim.",
  },
] as const;

export function DefensePreview({ className }: { className: string }) {
  const id = useId();
  const [speaker, setSpeaker] = useState(0);
  const [answerOpen, setAnswerOpen] = useState(false);
  const selected = committee[speaker];

  return (
    <article className={styles["defense-preview"] + " " + className} aria-labelledby={`${id}-title`}>
      <header className={styles["defense-preview__header"]}>
        <span className={styles["defense-preview__board-icon"]} aria-hidden="true"><GraduationCap size={22} /></span>
        <div>
          <p className={styles["defense-preview__eyebrow"]}>Himoya namunasi</p>
          <h3 id={`${id}-title`}>Talabalarning mustaqil ta’lim odatlari</h3>
        </div>
      </header>

      <div className={styles["defense-preview__body"]}>
        <p className={styles["defense-preview__student"]}>
          <strong>Talaba</strong>
          <span>Talabalar mustaqil o‘qishga qancha vaqt ajratishini so‘rovnoma orqali o‘rgandim.</span>
        </p>
        <div className={styles["defense-preview__committee"]} role="group" aria-label="Komissiya savolini tanlash">
          {committee.map(({ role, Icon }, index) => (
            <button
              key={role}
              type="button"
              aria-pressed={speaker === index}
              aria-controls={`${id}-question`}
              onClick={() => {
                if (speaker !== index) {
                  setSpeaker(index);
                  setAnswerOpen(false);
                }
              }}
            >
              <Icon size={17} aria-hidden="true" />
              {role}
            </button>
          ))}
        </div>

        <div className={styles["defense-preview__question"]} id={`${id}-question`} aria-live="polite">
          <p key={selected.role}>{selected.question}</p>
        </div>

        <button
          className={styles["defense-preview__answer-button"]}
          type="button"
          aria-expanded={answerOpen}
          aria-controls={`${id}-answer`}
          onClick={() => setAnswerOpen((open) => !open)}
        >
          {answerOpen ? "Namuna javobni yopish" : "Namuna javobni ko‘rish"}
          <ChevronDown size={17} aria-hidden="true" />
        </button>
        <div className={styles["defense-preview__answer"]} id={`${id}-answer`} hidden={!answerOpen}>
          <p>{selected.answer}</p>
        </div>
      </div>
    </article>
  );
}
