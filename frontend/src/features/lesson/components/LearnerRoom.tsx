import { useEffect, useRef } from "react";
import { Hand, Volume2, X } from "lucide-react";
import { learnerCounts, learnerRoles, type LearnerCount, type LearnerId, type LearnerVideos } from "@/features/lesson/model/learner-roles";


const classmates = {
  curious: "Nodira",
  skeptic: "Aziz",
  examiner: "Malika",
  summarizer: "Sherbek",
  visualizer: "Zilola",
};

export function LearnerSpotlight({ learner, clip, poster, sampleQuestion, onDismiss }: {
  learner: LearnerId;
  clip: string;
  poster?: string;
  sampleQuestion?: string;
  onDismiss: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog className="learner-spotlight" ref={dialog} aria-labelledby="learner-spotlight-title"
      onCancel={event => {
        event.preventDefault();
        onDismiss();
      }}>
      <header>
        <div>
          <h2 id="learner-spotlight-title">{classmates[learner]}</h2>
          <p>{sampleQuestion ?? "Savol beryapti"}</p>
        </div>
        <button type="button" onClick={onDismiss} aria-label="Doskaga qaytish" autoFocus>
          <X size={22} aria-hidden="true" />
        </button>
      </header>
      <video src={clip} poster={poster} autoPlay loop muted playsInline aria-hidden="true" onError={onDismiss} />
    </dialog>
  );
}

export function LearnerRoom({ count, raised, preparing, speaking, practice, autoRead, blocked, sampleBlocked, videos, onCountChange, onVoiceToggle, onGiveFloor, onSample }: {
  count: LearnerCount;
  raised: LearnerId | null;
  preparing: LearnerId | null;
  speaking: LearnerId | null;
  practice: boolean;
  autoRead: boolean;
  blocked: boolean;
  sampleBlocked: boolean;
  videos: LearnerVideos;
  onCountChange: (count: LearnerCount) => void;
  onVoiceToggle: () => void;
  onGiveFloor: () => void;
  onSample: () => void;
}) {
  return (
    <section className="learner-room" aria-label="AI o‘quvchilar">
      <div className="learner-room-header">
        <strong>AI o‘quvchilar</strong>
        <label className="learner-count">O‘quvchilar soni
          <select value={count} disabled={blocked || Boolean(raised || preparing || speaking)}
            onChange={event => {
              const next = learnerCounts.find(value => String(value) === event.target.value);
              if (next) onCountChange(next);
            }}>
            {learnerCounts.map(value => <option key={value} value={value}>{value} nafar</option>)}
          </select>
        </label>
        <button type="button" className="learner-voice" aria-pressed={autoRead} onClick={onVoiceToggle}>
          <Volume2 size={15} aria-hidden="true" /> Savollarni ovozda o‘qish
        </button>
      </div>
      <ul className="learner-list" data-count={count}>
        {learnerRoles.slice(0, count).map(({ id, label }) => {
          const name = classmates[id];
          const state = speaking === id ? "speaking" : preparing === id ? "preparing" : raised === id ? "raised" : "idle";
          const status = state === "speaking" ? "Gapiryapti" : state === "preparing" ? "Savol tayyorlayapti" :
            state === "raised" ? "Qo‘l ko‘tardi" : practice ? "Tinglayapti" : "Mashqni kutyapti";
          const clip = videos[id]?.[state === "speaking" ? "speaking" : "idle"];
          return <li key={id} data-learner={id} data-state={state} title={label}>
            <span className="learner-avatar">
              <img src={videos[id]?.poster ?? `/oquvchilar/${id}.webp`} alt="" width={64} height={64} />
              {clip && <video key={clip} src={clip} autoPlay loop muted playsInline preload="metadata" aria-hidden="true"
                onPlaying={event => { event.currentTarget.dataset.playing = "true"; }}
                onError={event => { delete event.currentTarget.dataset.playing; }} />}
              {state === "raised" && <Hand size={15} className="learner-activity" aria-hidden="true" />}
              {state === "speaking" && <span className="learner-activity learner-wave" aria-hidden="true"><i /><i /><i /></span>}
            </span>
            <div><strong>{name}</strong><span>{status}</span></div>
          </li>;
        })}
      </ul>
      <div className="learner-turn" aria-live="polite">
        <span>{speaking ? `${classmates[speaking]} savol beryapti.` :
          preparing ? `${classmates[preparing]} savolini tayyorlayapti.` :
          raised ? `${classmates[raised]} so‘z berishingizni kutyapti.` :
          practice ? "Navbat sizga. Doskadagi fikringizni tushuntiring." : "O‘quvchilar mustaqil mashqda savol beradi."}</span>
        {raised && !preparing && <button type="button" disabled={blocked} onClick={onGiveFloor}>So‘z berish</button>}
        {!raised && !preparing && !speaking && videos.curious?.speaking && (
          <button type="button" disabled={blocked || sampleBlocked} onClick={onSample}>Namuna savolni tinglash</button>
        )}
      </div>
    </section>
  );
}
