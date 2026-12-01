import { BookOpen, Eye } from "lucide-react";
import type { Observation } from "@/features/lesson/model/lesson.schema";
import { observationLabels } from "@/features/lesson/services/lesson-report";

export function LessonProgress({ observations, onEvidence, onExplain, canAct }: {
  observations: Observation[];
  onEvidence: (turnId: string) => void;
  onExplain: (concept: string) => void;
  canAct: boolean;
}) {
  return <details className="evidence">
    <summary>Tushunchalar va dalillar</summary>
    {observations.map((entry) => {
      const turnId = entry.turnId;
      return <div className="summary-observation" key={entry.concept}>
        <strong>{entry.concept}</strong>
        <span className="evidence-status" data-status={entry.status}>{observationLabels[entry.status]}</span>
        {entry.reason && <p>{entry.reason}</p>}
        {entry.quote && <blockquote>{entry.quote}</blockquote>}
        {entry.sourceQuote && <blockquote>Manbadan “{entry.sourceQuote}”</blockquote>}
        <div className="observation-actions">
          {turnId && <button className="button text-button" onClick={() => onEvidence(turnId)}><Eye size={14} /> Javobni ko‘rish</button>}
          {entry.status !== "supported" && <button className="button text-button" disabled={!canAct}
            onClick={() => onExplain(entry.concept)}><BookOpen size={14} /> Qayta tushuntirish</button>}
        </div>
      </div>;
    })}
  </details>;
}
