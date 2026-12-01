import type { BoardState } from "@/shared/board/Board";
import type { Mode } from "@/features/lesson/modes/mode-registry";
import type { LessonRequest, Phase, Reply, VerifiedReply, Observation } from "@/features/lesson/model/lesson.schema";

export type ChatItem = LessonRequest["messages"][number] & {
  actor?: string;
  voice?: boolean;
  board?: LessonRequest["board"];
  stale?: boolean;
};

export type LessonMessageAuthor = {
  kind: "human" | "ai";
  displayName: string;
};

export function lessonMessageAuthor(message: ChatItem): LessonMessageAuthor {
  if (message.role === "assistant") return { kind: "ai", displayName: message.actor ?? "Saboqchi" };
  return { kind: "human", displayName: "Siz" };
}
export type SavedSession = {
  mode: Mode;
  phase: Phase;
  level: LessonRequest["level"];
  messages: ChatItem[];
  goals: string[];
  lastReply: VerifiedReply | null;
  observations?: Observation[];
  ending: boolean;
  handRaised: boolean;
  draft?: string;
  draftBoard?: LessonRequest["board"] | null;
  drawing?: Reply["drawing"];
};

export type SavedWorkspace = { mode: Mode; sessions: Partial<Record<Mode, SavedSession>> };
export type SessionBoard = { current: BoardState; alternate?: BoardState; viewingLesson?: boolean };

export function emptySession(mode: Mode): SavedSession {
  return { mode, phase: "lesson", level: "auto", messages: [], goals: [], lastReply: null, observations: [], ending: false, handRaised: false };
}
