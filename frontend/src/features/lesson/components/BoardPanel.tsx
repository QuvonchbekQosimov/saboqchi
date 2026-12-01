import dynamic from "next/dynamic";
import { ArrowUpRight, Pencil } from "lucide-react";
import type { ReactNode } from "react";
import type { LearnerVideos } from "../model/learner-roles";
import type { Reply } from "../model/lesson.schema";
import type { useLessonSession } from "../hooks/useLessonSession";
import { LearnerRoom } from "./LearnerRoom";
import { PrivacyBanner } from "./PrivacyBanner";

const Board = dynamic(() => import("@/shared/board/Board"), {
  ssr: false,
  loading: () => <div className="board-loading">Doska yuklanmoqda…</div>,
});

const sampleDrawing: Reply["drawing"] = [
  { kind: "rectangle", x: 0, y: 0, width: 150, height: 65, label: "Savol" },
  { kind: "arrow", x: 160, y: 22, width: 65, height: 20, label: "" },
  { kind: "rectangle", x: 235, y: 0, width: 150, height: 65, label: "Misol" },
  { kind: "arrow", x: 395, y: 22, width: 65, height: 20, label: "" },
  { kind: "rectangle", x: 470, y: 0, width: 170, height: 65, label: "Xulosa" },
];

type BoardPanelProps = ReturnType<typeof useLessonSession>["boardPanel"] & {
  closeButton: ReactNode;
  learnerVideos: LearnerVideos;
};

export function BoardPanel({
  mode, restored, enabled, blocked, alternateAvailable, showingLessonBoard, savedBoard, blankBoard,
  boardReady, markBoardReady, boardChanged, switchBoard, insertDrawing, room, closeButton, learnerVideos,
}: BoardPanelProps) {
  return <section className="board-panel" id="workspace-board" aria-label="Raqamli doska">
    <div className="panel-header">
      <div className="panel-title"><span className="panel-icon"><Pencil size={17} /></span><h1>Doska</h1></div>
      <div className="workspace-panel-actions">{alternateAvailable && <button className="button secondary" onClick={switchBoard} disabled={blocked}>
        {showingLessonBoard ? "Mashq doskasi" : "Oldingi doska"}
      </button>}
      {closeButton}</div>
    </div>
    <div className="board-surface">
      {restored && <Board key={mode} saved={savedBoard} onReady={markBoardReady} onChange={boardChanged} />}
      {blankBoard && <div className="board-empty">
        <div className="board-illustration" aria-hidden="true"><i /><b /><span /><em /></div>
        <strong>Fikringizga shakl bering</strong>
        <span>Chizing, yozing yoki misoldan boshlang.</span>
        <button className="button example-board" disabled={!boardReady} onClick={() => void insertDrawing(sampleDrawing)}>Misolni ochish <ArrowUpRight size={15} /></button>
      </div>}
    </div>
    {mode === "teach" && <LearnerRoom {...room} videos={learnerVideos} />}
    {mode !== "teach" && <PrivacyBanner enabled={enabled} />}
  </section>;
}
