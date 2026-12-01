"use client";

import { useRef, useState, type FormEvent } from "react";
import { openLesson } from "@/features/lesson/services/material-handoff";
import { ArrowRight } from "lucide-react";

const suggestions = [
  "Fasllar nega almashadi?",
  "Ingliz tilida ot va sifatning farqi",
  "Yaxshi savol qanday beriladi?",
];

export function TopicLauncher() {
  const [notice, setNotice] = useState("");
  const [topic, setTopic] = useState("");
  const input = useRef<HTMLInputElement>(null);

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!topic.trim()) {
      setNotice("Darsni boshlash uchun mavzuni yozing yoki takliflardan birini tanlang.");
      input.current?.focus();
      return;
    }
    try {
      openLesson("teach", topic, "", true);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Darsni ochib bo‘lmadi.");
    }
  }

  function changeTopic(value: string) {
    setTopic(value);
    setNotice("");
  }

  return (
    <form className="conversation-form" onSubmit={start} noValidate>
      <label htmlFor="topic">Bugun nimani o‘rganamiz?</label>
      <input
        ref={input}
        id="topic"
        name="topic"
        value={topic}
        onChange={(event) => changeTopic(event.target.value)}
        placeholder="Mavzuni yozing"
        maxLength={500}
        required
        aria-describedby="lesson-access topic-notice"
        aria-invalid={!!notice && !topic.trim()}
      />
      <p className="topic-notice" id="topic-notice" role="alert" hidden={!notice}>{notice}</p>
      <button type="submit" className="home-button">Birinchi darsimni boshlash <ArrowRight size={18} aria-hidden="true" /></button>
      <div className="topic-suggestions" role="group" aria-label="Mavzu takliflari">
        {suggestions.map((suggestion) => (
          <button type="button" key={suggestion} aria-pressed={topic === suggestion} onClick={() => {
            changeTopic(suggestion);
            input.current?.focus();
          }}>{suggestion}</button>
        ))}
      </div>
      <p className="lesson-access" id="lesson-access">Jonli dars uchun AI ulanishi kerak.</p>
    </form>
  );
}
