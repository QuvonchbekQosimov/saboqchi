import { ChevronRight, CircleCheck, Download, Volume2 } from "lucide-react";
import type { Observation } from "@/features/lesson/model/lesson.schema";
import { downloadLessonReport, reportText } from "@/features/lesson/services/lesson-report";
import { LessonProgress } from "./LessonProgress";

export function LessonSummary({ summary, observations, nextStep, modeLabel, audioBusy, canAct, onNext, onListen, onEvidence, onExplain }: {
  summary: string;
  observations: Observation[];
  nextStep: string;
  modeLabel: string;
  audioBusy: boolean;
  canAct: boolean;
  onNext: (text: string) => void;
  onListen: (text: string) => void;
  onEvidence: (turnId: string) => void;
  onExplain: (concept: string) => void;
}) {
  return <section className="lesson-summary" aria-label="Mashq xulosasi">
    <div className="summary-heading"><CircleCheck size={20} /><h3>Mashq xulosasi</h3></div>
    <p className="summary-text">{summary}</p>
    {observations.length > 0 && <LessonProgress observations={observations} onEvidence={onEvidence} onExplain={onExplain} canAct={canAct} />}
    {nextStep && <p className="summary-next">{nextStep}</p>}
    <div className="summary-actions">
      {nextStep && <button className="button primary" disabled={!canAct} onClick={() => onNext(nextStep)}>Keyingi mashq <ChevronRight size={15} /></button>}
      <button className="button text-button" disabled={audioBusy} onClick={() => onListen(summary)}><Volume2 size={15} /> Tinglash</button>
      <button className="button text-button" onClick={() => downloadLessonReport(reportText(modeLabel, summary, observations, nextStep))}><Download size={15} /> Xulosani yuklash</button>
    </div>
  </section>;
}
