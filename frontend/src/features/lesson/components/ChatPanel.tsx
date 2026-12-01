import Link from "next/link";
import { ArrowUpRight, BookOpen, Hand, MessageCircle, MessageCircleQuestion, Pencil, Sparkles, Volume2, X } from "lucide-react";
import type { ReactNode } from "react";
import type { useLessonSession } from "../hooks/useLessonSession";
import { learnerRoles } from "../model/learner-roles";
import { lessonMessageAuthor } from "../model/session.types";
import type { Mode } from "../modes/mode-registry";
import { ChatComposer } from "./ChatComposer";
import { LessonProgress } from "./LessonProgress";
import { LessonSummary } from "./LessonSummary";

const examples: Record<Mode, string[]> = {
  general: ["Quyosh panellari qanday ishlaydi?", "Murakkab foizni tushuntiring", "Birga sxema chizamiz"],
  learn: ["Ehtimollik nazariyasi", "Elektr zanjiri", "Funksiyaning hosilasi"],
  defend: ["Tajriba natijalarini himoya qilish", "Loyiha usulini asoslash", "Xulosani tekshirish"],
  teach: ["Algoritmni tushuntirish", "Talab va taklif", "Fotosintez qanday ishlaydi?"],
};

const prompts: Record<Mode, string> = {
  general: "Qaysi mavzuni ko‘rib chiqamiz?",
  learn: "Nimani chuqurroq tushunmoqchisiz?",
  defend: "Qaysi ishni himoya qilasiz?",
  teach: "Qaysi mavzuda dars o‘tasiz?",
};

type ChatPanelProps = ReturnType<typeof useLessonSession>["chatPanel"] & { closeButton: ReactNode };

export function ChatPanel({
  mode, modeLabel, phase, material, ending, lastReply, messages, goals, drawing, saveWarning,
  accessStatus, busy, blocked, transcript, retryAccess, active, learner, handRaised,
  preparingLearner, editIndex, visibleObservations, progressActions, requestLesson, matchingExample,
  editTranscript, insertDrawing, speak, voiceBusy, clearDrawing, composerState, closeButton,
}: ChatPanelProps) {
  return <section className="chat-panel" id="workspace-chat" aria-label="Saboqchi bilan suhbat">
    <div className="panel-header">
      <div className="panel-title"><span className="panel-icon ai"><MessageCircle size={19} aria-hidden="true" /></span><div><h2>Suhbat</h2><small>{modeLabel}{mode !== "general" && (ending ? " · Xulosa" : phase === "practice" ? " · Mashq" : " · Dars")}</small></div></div>
      <div className="workspace-panel-actions">{messages.length > 0 && !ending && <button className="button text-button" disabled={blocked} onClick={() => void requestLesson("finish")}>Yakunlash</button>}
      {closeButton}</div>
    </div>

    {saveWarning && <p role="status">{saveWarning}</p>}
    {(accessStatus === "unconfigured" || accessStatus === "unavailable") && <aside className="workspace-availability">
      <p role="status">{accessStatus === "unconfigured" ? "AI ulanishi hali sozlanmagan." : "Suhbat xizmatiga ulanib bo‘lmadi."}</p>
      <div>
        <Link href="/namuna">Namuna mashqni ochish <ArrowUpRight aria-hidden="true" size={14} /></Link>
        {accessStatus === "unavailable" && <button type="button" onClick={retryAccess}>Qayta tekshirish</button>}
      </div>
    </aside>}
    {phase === "practice" && !ending && visibleObservations.length > 0 && <div className="live-progress">
      <LessonProgress observations={visibleObservations} {...progressActions} />
    </div>}
    <div className="transcript" ref={transcript} role="log" aria-live="polite">
      {messages.length === 0 && <div className="empty-chat">
        <span className="empty-chat-icon"><MessageCircleQuestion size={25} strokeWidth={1.8} aria-hidden="true" /></span>
        <h3>{prompts[mode]}</h3>
        <p>{mode === "defend" && material ? "Material tayyor. AI undan maqsad, usul va asosiy natijani ajratadi." : "Biror savol yozing yoki quyidagilardan boshlang."}</p>
        {mode === "defend" && material && <button className="button primary material-review" disabled={blocked}
          onClick={() => void requestLesson("reply", "Himoya materialimning maqsadi, usuli va asosiy natijalarini tushuntiring.")}>
          <BookOpen size={16} /> Materialni tahlil qilish
        </button>}
        <div className="examples">{examples[mode].map((example) => <button key={example} onClick={() => matchingExample(example)}>{example}<ArrowUpRight size={15} /></button>)}</div>
      </div>}
      {goals.length > 0 && <div className="goals"><strong>Mashq maqsadlari</strong><ul>{goals.map((goal) => <li key={goal}>{goal}</li>)}</ul></div>}
      {messages.map((message, index) => {
        const author = lessonMessageAuthor(message);
        return <article className={"message " + message.role} key={message.id ?? index}
        data-stale={message.stale || undefined} data-author-kind={author.kind}>
        <div className="message-label">{author.displayName}</div>
        <p>{message.text}</p>
        {message.stale && <small className="stale-label">Oldingi transkript asosidagi javob</small>}
        {message.role === "assistant" && !message.stale && <button className="button text-button playback" disabled={voiceBusy}
          onClick={() => void speak(message.text, learnerRoles.find(role => role.label === message.actor)?.id)}>
          <Volume2 size={15} /> Tinglash
        </button>}
        {message.voice && <button className="button text-button playback" disabled={blocked} onClick={() => editTranscript(message, index)}>Transkriptni tuzatish</button>}
      </article>;
      })}
      {busy && <div className="working"><Sparkles size={15} /> {preparingLearner ? `${learner.label} savol tayyorlayapti…` : "Saboqchi javob tayyorlayapti…"}
        {active.current && <button className="button text-button" onClick={() => active.current?.abort()}>Bekor qilish</button>}
      </div>}
      {handRaised && <div className="in-chat-action learner-mobile-action"><Hand size={18} /><span>{learner.label}da savol bor.</span><button onClick={() => void requestLesson("reply")} disabled={blocked || editIndex !== null}>So‘z berish</button></div>}
      {drawing.length > 0 && <div className="in-chat-action"><Pencil size={17} /><span>Yordamchi chizma tayyor.</span><button onClick={() => void insertDrawing(drawing)}>Qo‘shish</button><button title="Taklifni yopish" aria-label="Taklifni yopish" onClick={clearDrawing}><X size={16} /></button></div>}
      {ending && lastReply && <LessonSummary summary={lastReply.message} nextStep={lastReply.nextStep} modeLabel={modeLabel}
        observations={visibleObservations} audioBusy={voiceBusy} {...progressActions}
        onListen={(text) => void speak(text)}
        onNext={(focus) => void requestLesson("practice", "", { focus })}
      />}
    </div>
    <ChatComposer {...composerState} />
  </section>;
}
