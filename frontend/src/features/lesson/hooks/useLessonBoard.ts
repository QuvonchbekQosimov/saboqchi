import { useCallback, useRef, useState } from "react";
import type { BoardApi, BoardState } from "@/shared/board/Board";
import type { Mode } from "../modes/mode-registry";
import type { SessionBoard } from "../model/session.types";
import { writeLocal } from "../services/lesson-storage";

export function useLessonBoard(mode: Mode, storageKey: (key: string) => string, warn: (message: string) => void) {
  const [savedBoard, setSavedBoard] = useState<BoardState | null>(null);
  const [alternateAvailable, setAlternateAvailable] = useState(false);
  const [blankBoard, setBlankBoard] = useState(true);
  const [boardReady, setBoardReady] = useState(false);
  const [showingLessonBoard, setShowingLessonBoard] = useState(false);
  const board = useRef<BoardApi | null>(null);
  const boards = useRef<Partial<Record<Mode, SessionBoard>>>({});
  const boardWrites = useRef<Partial<Record<Mode, ReturnType<typeof setTimeout>>>>({});
  const priorBoard = useRef<BoardState | null>(null);

  function persistBoard(id: Mode) {
    clearTimeout(boardWrites.current[id]);
    const scene = boards.current[id];
    if (id !== "defend" && scene) void writeLocal(storageKey(`board-${id}`), scene).catch(() => warn("Doska bu qurilmada saqlanmadi."));
  }

  function loadBoard(id: Mode) {
    board.current = null;
    priorBoard.current = null;
    const scene = boards.current[id];
    setSavedBoard(scene?.current ?? null);
    setBlankBoard(!scene?.current.elements.length);
    setAlternateAvailable(Boolean(scene?.alternate));
    setShowingLessonBoard(Boolean(scene?.viewingLesson));
    setBoardReady(false);
  }

  function markBoardReady(api: BoardApi) {
    board.current = api;
    setBoardReady(true);
  }

  const boardChanged = useCallback((elements: BoardState["elements"], _appState: unknown, files: BoardState["files"]) => {
    if (priorBoard.current?.elements === elements && priorBoard.current.files === files) return;
    priorBoard.current = { elements, files };
    const current = elements.filter((element) => !element.isDeleted);
    setBlankBoard(current.length === 0);
    boards.current[mode] = { ...boards.current[mode], current: { elements: current, files } };
    clearTimeout(boardWrites.current[mode]);
    if (mode === "defend") return;
    boardWrites.current[mode] = setTimeout(() => {
      void writeLocal(storageKey(`board-${mode}`), boards.current[mode]).catch(() => warn("Doska bu qurilmada saqlanmadi."));
    }, 280);
  }, [mode, storageKey, warn]);

  async function snapshot() {
    const { boardSnapshot, readBoard } = await import("@/shared/board/Board");
    return boardSnapshot(board.current ? readBoard(board.current) : boards.current[mode]?.current ?? null);
  }

  function startOnBlankBoard(previous: BoardState) {
    if (!board.current) return;
    boards.current[mode] = {
      current: { elements: [], files: {} },
      alternate: previous,
      viewingLesson: false,
    };
    board.current.updateScene({ elements: [] });
    persistBoard(mode);
    setAlternateAvailable(true);
    setShowingLessonBoard(false);
  }

  function switchBoard() {
    const api = board.current;
    const nextBoard = boards.current[mode]?.alternate;
    if (!api || !nextBoard) return;
    boards.current[mode] = {
      current: nextBoard,
      alternate: { elements: api.getSceneElements(), files: api.getFiles() },
      viewingLesson: !showingLessonBoard,
    };
    api.addFiles(Object.values(nextBoard.files));
    api.updateScene({ elements: nextBoard.elements });
    if (nextBoard.elements.length) api.scrollToContent(nextBoard.elements, { fitToViewport: true, animate: false, maxZoom: 1 });
    persistBoard(mode);
    setShowingLessonBoard(!showingLessonBoard);
  }

  return {
    board, boards, savedBoard, alternateAvailable, blankBoard, boardReady, showingLessonBoard,
    persistBoard, loadBoard, markBoardReady, boardChanged, snapshot, startOnBlankBoard, switchBoard,
  };
}
