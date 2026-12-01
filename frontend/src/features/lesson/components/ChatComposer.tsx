import { AudioLines, Mic, Send, Square, X } from "lucide-react";
import type { useLessonSession } from "../hooks/useLessonSession";

type ChatComposerProps = ReturnType<typeof useLessonSession>["chatPanel"]["composerState"];

export function ChatComposer({
  mode, phase, hasMessages, editIndex, busy, listening, composer, input, setInput,
  error, showAccess, requestLesson, cancelEdit, voice, clearRecording,
}: ChatComposerProps) {
  const { audioUrl, samplePlayback, setSpeakingLearner, audioLearner, voiceError, pendingVoice, retryVoice, toggleRecording } = voice;
  return <div className="composer-area">
    {audioUrl && <audio key={audioUrl} ref={samplePlayback} controls autoPlay src={audioUrl} className="voice-player"
      onPlaying={() => setSpeakingLearner(audioLearner)}
      onPause={() => setSpeakingLearner(null)}
      onEnded={() => setSpeakingLearner(null)}
      onError={() => setSpeakingLearner(null)} />}
    {voiceError && <p className="error" role="alert">{voiceError}</p>}
    {error && !showAccess && <p className="error" role="alert">{error}</p>}
    {pendingVoice && <div className="voice-retry">
      <button className="button secondary" disabled={busy || listening} onClick={() => {
        retryVoice();
      }}>Qayta yuborish</button>
      {mode === "general" && <button className="button secondary" disabled={busy || listening} onClick={() => {
        retryVoice(true);
      }}>Matnga aylantirish</button>}
      <button className="icon-button" aria-label="Ovozli yozuvni bekor qilish" disabled={busy} onClick={clearRecording}><X size={16} /></button>
    </div>}
    {hasMessages && <div className="actions">
      {phase === "lesson" ? <button className="button secondary" disabled={busy || listening} onClick={() => void requestLesson("practice")}>{mode === "teach" ? "Endi men tushuntiraman" : "Mashqni boshlash"}</button> :
        <button className="button secondary" disabled={busy || listening} onClick={() => void requestLesson("explain")}>Shu joyni tushuntir</button>}
      <button className="button secondary" disabled={busy || listening} onClick={() => void requestLesson("draw")}>Chizma so‘rash</button>
      {phase === "lesson" && <>
        {mode === "teach" && <button className="button secondary" disabled={busy || listening} onClick={() => void requestLesson("practice", "", { blankBoard: true })}>Bo‘sh doskadan boshlash</button>}
        <button className="button text-button" disabled={busy || listening} onClick={() => void requestLesson("reply", "Oxirgi izohni soddaroq tushuntiring.")}>Soddaroq</button>
        <button className="button text-button" disabled={busy || listening} onClick={() => void requestLesson("reply", "Oxirgi izohni chuqurroq tushuntiring.")}>Chuqurroq</button>
        <button className="button text-button" disabled={busy || listening} onClick={() => composer.current?.focus()}>Yana savolim bor</button>
      </>}
    </div>}
    {editIndex !== null && <div className="edit-banner">Transkript tahriri <button className="icon-button" aria-label="Tahrirni bekor qilish" onClick={cancelEdit}><X size={16} /></button></div>}
    <form className="composer" onSubmit={(event) => {
      event.preventDefault();
      const value = input.trim();
      if (value) void requestLesson(editIndex === null ? "reply" : "review", value);
    }}>
      <textarea ref={composer} aria-label="Xabar matni" value={input} maxLength={5000} placeholder="Savolingizni yozing…"
        onChange={(event) => setInput(event.target.value)} rows={2} onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }} />
      <div className="composer-controls">
        <button className="icon-button microphone" data-recording={listening} type="button" onClick={() => void toggleRecording()} disabled={busy || !!pendingVoice || editIndex !== null}
          aria-label={listening ? "Ovozni yuborish" : "Ovozli xabar"} title={listening ? "Ovozni yuborish" : "Ovozli xabar"}>
          {listening ? <Square size={16} fill="currentColor" /> : <Mic size={18} />}
        </button>
        {listening && <span className="recording"><AudioLines size={16} /> Yozilmoqda. Tugmani qayta bossangiz, ovoz AI xizmatiga yuboriladi.</span>}
        <button className="send icon-button" type="submit" aria-label="Xabar yuborish" title="Xabar yuborish"
          disabled={busy || listening || !input.trim()}><Send size={18} /></button>
      </div>
    </form>
  </div>;
}
