"use client";

import { useRef, useState, type FormEvent } from "react";
import { ArrowRight, UploadCloud } from "lucide-react";
import type { Mode } from "@/features/lesson/modes/mode-registry";
import { openLesson } from "@/features/lesson/services/material-handoff";

export function ModeStartForm({ mode, example, actionLabel }: { mode: Mode; example: string; actionLabel: string }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [material, setMaterial] = useState("");
  const [filename, setFilename] = useState("");
  const [notice, setNotice] = useState("");
  const [reading, setReading] = useState(false);

  async function openFile(file: File) {
    setMaterial("");
    setFilename("");
    setReading(true);
    setNotice("PDF o‘qilmoqda…");
    try {
      if (!file.name.toLowerCase().endsWith(".pdf")) throw new Error("PDF faylni tanlang.");
      const { readPdf } = await import("@/shared/media/read-pdf");
      setMaterial(await readPdf(file));
      setFilename(file.name);
      setNotice("Matn tayyor. PDFning dastlabki 25 sahifasidan 23 000 belgigacha olinadi.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "PDFni o‘qib bo‘lmadi.");
    } finally {
      setReading(false);
    }
  }

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (reading) return;
    const data = new FormData(event.currentTarget);
    const topic = String(data.get("mavzu") ?? "").trim();
    try {
      openLesson(mode, topic, material);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Darsni ochib bo‘lmadi.");
    }
  }

  return (
    <form className="mode-start" action="/ish-xonasi" onSubmit={start}>
      <input type="hidden" name="rejim" value={mode} />
      {mode === "defend" && (
        <>
          <input ref={fileInput} hidden type="file" accept="application/pdf,.pdf" onChange={event => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void openFile(file);
          }} />
          <button type="button" className="mode-drop" disabled={reading} onClick={() => fileInput.current?.click()}
            onDragOver={event => event.preventDefault()} onDrop={event => {
              event.preventDefault();
              const file = event.dataTransfer.files[0];
              if (!reading && file) void openFile(file);
            }}>
            <UploadCloud size={30} aria-hidden="true" />
            <strong>{filename || "PDF konspektni bu yerga tashlang"}</strong>
            <span>{filename ? "Boshqa fayl tanlash" : "Yoki fayl tanlang"}</span>
          </button>

        </>
      )}
      {notice && <p className="mode-notice" role="status">{notice}</p>}
      <label htmlFor="mode-topic">{mode === "general" ? "Savolingiz" : "Mavzu nomi"}</label>
      <div className="mode-start-actions">
        <input id="mode-topic" name="mavzu" placeholder={example} maxLength={500} required={!material} />
        <button type="submit" disabled={reading}>{actionLabel} <ArrowRight size={18} aria-hidden="true" /></button>
      </div>
    </form>
  );
}
