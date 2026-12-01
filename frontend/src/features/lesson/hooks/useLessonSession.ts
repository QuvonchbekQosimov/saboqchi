import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, report } from "@/shared/api/http-client";
import { emptySession, type ChatItem, type SavedSession, type SavedWorkspace } from "../model/session.types";
import { learnerCounts, learnerRoles, type LearnerCount, type LearnerId } from "../model/learner-roles";
import { invalidateFromTurn, mergeObservations, type LessonRequest, type Observation, type Phase, type Reply, type VerifiedReply } from "../model/lesson.schema";
import { modes, type Mode } from "../modes/mode-registry";
import { materialHandoffKey, topicHandoffKey } from "../services/material-handoff";
import { readStoredLesson, saveConversations, writeLocal } from "../services/lesson-storage";
import { closeAccess, openAccess, readAccess, requestLessonReply } from "../services/lesson-api";
import { useLessonBoard } from "./useLessonBoard";
import { useVoiceAndLive } from "./useVoiceAndLive";

const learnerSampleAudio = "/oquvchilar/namuna-savol.mp3";
const learnerSampleQuestion = "Yorug‘lik suvga kirganda nega yo‘nalishini o‘zgartiradi?";

type Action = LessonRequest["action"];
export type LessonSessionOptions = {
  lessonId?: string;
  requestedMode?: Mode;
  initialTopic: string;
  receiveMaterial: boolean;
};

export function useLessonSession(
  { requestedMode, initialTopic, receiveMaterial, lessonId }: LessonSessionOptions,
  showPanel: (panel: "board" | "chat") => void,
) {
  const storageKey = useCallback((key: string) => lessonId ? `lesson:${lessonId}:${key}` : key, [lessonId]);
  const [restored, setRestored] = useState(false);
  const [mode, setMode] = useState<Mode>(requestedMode ?? "general");
  const [phase, setPhase] = useState<Phase>("lesson");
  const [level, setLevel] = useState<LessonRequest["level"]>("auto");
  const [input, setInput] = useState("");
  const [material, setMaterial] = useState("");
  const [materialDraft, setMaterialDraft] = useState("");
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [lastReply, setLastReply] = useState<VerifiedReply | null>(null);
  const [observations, setObservations] = useState<Observation[]>([]);
  const [goals, setGoals] = useState<string[]>([]);
  const [drawing, setDrawing] = useState<Reply["drawing"]>([]);
  const [busy, setBusy] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [accessStatus, setAccessStatus] = useState<"checking" | "configured" | "unconfigured" | "unavailable">("checking");
  const configured = accessStatus === "configured";
  const [showAccess, setShowAccess] = useState(false);
  const [showMaterial, setShowMaterial] = useState(false);
  const [materialNotice, setMaterialNotice] = useState("");
  const [readingPdf, setReadingPdf] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [ending, setEnding] = useState(false);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [evidenceTurn, setEvidenceTurn] = useState<ChatItem | null>(null);
  const [saveWarning, setSaveWarning] = useState("");
  const [error, setError] = useState("");
  const [readLearnerQuestions, setReadLearnerQuestions] = useState(false);
  const [learnerCount, setLearnerCount] = useState<LearnerCount>(4);
  const [preparingLearner, setPreparingLearner] = useState<LearnerId | null>(null);
  const [dismissedSpotlight, setDismissedSpotlight] = useState("");
  const sessions = useRef<SavedWorkspace["sessions"]>({});
  const voiceDraft = useRef<LessonRequest["board"] | null>(null);
  const active = useRef<AbortController | null>(null);
  const transcript = useRef<HTMLDivElement | null>(null);
  const composer = useRef<HTMLTextAreaElement | null>(null);
  const chosen = modes.find((item) => item.id === mode)!;
  const learner = learnerRoles[messages.filter((item) => item.role === "assistant" && learnerRoles.some((role) => role.label === item.actor)).length % learnerCount];


  const lessonBoard = useLessonBoard(mode, storageKey, setSaveWarning);
  const { board, boards, loadBoard, persistBoard, startOnBlankBoard } = lessonBoard;
  const voice = useVoiceAndLive({
    mode,
    canRecord: restored && !busy && editIndex === null,
    active,
    requireAccess,
    setBusy,
    setError,
    reportRequestFailure,
    showChat: () => showPanel("chat"),
    snapshot: lessonBoard.snapshot,
    liveInput: (capturedBoard) => payload("reply", messages, capturedBoard),
    receiveLiveReply: (result, capturedBoard) => setMessages((current) => [
      ...current,
      ...(result.input ? [{
        role: "user" as const, text: result.input, id: crypto.randomUUID(), voice: true, board: capturedBoard,
      }] : []),
      { role: "assistant", text: result.output },
    ]),
    receiveTranscript: (text, capturedBoard) => {
      voiceDraft.current = capturedBoard;
      setInput(text);
      composer.current?.focus();
    },
  });
  const { listening } = voice;

  useEffect(() => { transcript.current?.scrollTo(0, transcript.current.scrollHeight); }, [messages, busy, handRaised]);

  const checkAccess = useCallback(async (signal?: AbortSignal) => {
    setAccessStatus("checking");
    try {
      const result = await readAccess(signal);
      if (signal?.aborted) return;
      setEnabled(result.enabled);
      setAccessStatus(result.configured ? "configured" : "unconfigured");
    } catch {
      if (!signal?.aborted) setAccessStatus("unavailable");
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void checkAccess(controller.signal);
    return () => {
      controller.abort();
      active.current?.abort();
    };
  }, [checkAccess]);

  useEffect(() => {
    let mounted = true;
    void readStoredLesson(storageKey).then(([saved, legacyBoard, savedCount, savedBoards]) => {
      if (!mounted) return;
      const count = learnerCounts.find(value => value === savedCount);
      if (count) setLearnerCount(count);
      const legacyMode = saved?.mode ?? "general";
      const initialMode = requestedMode ?? legacyMode;
      for (const [id, scene] of savedBoards) if (scene) boards.current[id] = scene;
      if (legacyBoard && !Object.keys(boards.current).length) {
        const scene = { current: legacyBoard };
        boards.current[legacyMode] = scene;
        const preserve = legacyMode === "defend" ? Promise.resolve() : writeLocal(storageKey(`board-${legacyMode}`), scene);
        void preserve.then(() => writeLocal(storageKey("board"), null)).catch(() => {});
      }
      if (saved) {
        sessions.current = saved.sessions;
        restoreSession(saved.sessions[initialMode] ?? emptySession(initialMode));
      }
      const url = new URL(window.location.href);
      let topic = initialTopic;
      if (url.searchParams.get("topic") === "1") {
        try {
          topic = sessionStorage.getItem(topicHandoffKey) || initialTopic;
          sessionStorage.removeItem(topicHandoffKey);
        } catch { setError("Mavzuni suhbat maydoniga yozing."); }
      }
      if (topic) {
        setInput(topic);
        voiceDraft.current = null;
        showPanel("chat");
      }
      if (receiveMaterial) {
        try {
          const incoming = window.sessionStorage.getItem(materialHandoffKey);
          window.sessionStorage.removeItem(materialHandoffKey);
          if (incoming) {
            setMaterial(incoming.slice(0, 24000));
            showPanel("chat");
          }
        } catch {
          setShowMaterial(true);
        }
      }
      if (topic || receiveMaterial || url.searchParams.has("topic")) {
        url.searchParams.delete("topic");
        url.searchParams.delete("mavzu");
        url.searchParams.delete("material");
        window.history.replaceState(window.history.state, "", url);
      }
      loadBoard(initialMode);
    }).catch(() => {}).finally(() => { if (mounted) setRestored(true); });
    return () => { mounted = false; };
  }, [requestedMode, initialTopic, receiveMaterial, showPanel, storageKey]);

  useEffect(() => {
    if (!restored) return;
    sessions.current[mode] = {
      mode, phase, level, messages, goals, lastReply, observations, ending, handRaised,
      draft: editIndex === null ? input : "",
      draftBoard: editIndex === null ? voiceDraft.current : null,
      drawing,
    };
    void saveConversations(storageKey, { mode, sessions: sessions.current }).catch(() => setSaveWarning("Suhbat bu qurilmada saqlanmadi. Sahifani yopishdan avval kerakli matnni nusxalang."));
  }, [restored, mode, phase, level, messages, goals, lastReply, observations, ending, handRaised, editIndex, input, drawing, storageKey]);

  function restoreSession(session: SavedSession) {
    setMode(session.mode);
    setPhase(session.phase);
    setLevel(session.level);
    setEnding(session.ending);
    setHandRaised(session.handRaised);
    setLastReply(session.lastReply);
    setObservations(session.observations ?? []);
    setMessages(session.messages);
    setGoals(session.goals);
    setDrawing(session.drawing ?? []);
    setInput(session.draft ?? "");
    voiceDraft.current = session.draftBoard ?? null;
  }

  function selectMode(selected: Mode) {
    if (!restored || selected === mode || busy || listening) return;
    persistBoard(mode);
    loadBoard(selected);
    restoreSession(sessions.current[selected] ?? emptySession(selected));
    setEditIndex(null);
    setError("");
    voice.clearVoice();
  }

  function requireAccess() {
    if (enabled) return true;
    showPanel("chat");
    setError(configured ? "" : accessStatus === "checking" ? "AI ulanishi tekshirilmoqda." : "Hozir AI bilan suhbatni boshlash imkoni yo‘q.");
    if (configured) setShowAccess(true);
    return false;
  }

  function reportRequestFailure(failure: unknown) {
    if (failure instanceof DOMException && failure.name === "AbortError") {
      setError("So‘rov bekor qilindi.");
      return;
    }
    if (failure instanceof ApiError && failure.status === 401) {
      setEnabled(false);
      setError("AI ulanishi tugadi. Qayta ulaning.");
      setShowAccess(true);
      return;
    }
    setError(report(failure));
  }

  function payload(action: Action, items: ChatItem[], currentBoard: LessonRequest["board"], targetMode = mode): LessonRequest {
    const persona = phase === "practice" && targetMode === "teach" && action === "reply" ? learner.id : undefined;
    return { action, mode: targetMode, phase, level, persona, material: targetMode === "defend" ? material : "",
      messages: items.filter((item) => !item.stale).slice(-16)
        .map(({ id, role, text, practiceAnswer }) => ({ id, role, text, practiceAnswer })),
      board: currentBoard };
  }

  function addReply(reply: VerifiedReply, action: Action, priorObservations: Observation[]) {
    const actor = phase === "practice" && action === "reply"
      ? mode === "teach" ? learner.label : chosen.actor
      : "Saboqchi";
    if (action !== "finish") setMessages((current) => [...current, { role: "assistant", text: reply.message, actor }]);
    if (reply.goals.length && (action === "practice" || !goals.length)) setGoals(reply.goals);
    if (reply.drawing.length) setDrawing(reply.drawing);
    if (action === "practice") {
      setPhase("practice");
      setEnding(false);
      setLastReply(null);
      setObservations([]);
      setMessages((items) => items.map((item) => item.practiceAnswer ? { ...item, practiceAnswer: false } : item));
    } else if (phase === "practice" && (action === "reply" || action === "review" || action === "finish")) {
      setObservations(mergeObservations(priorObservations, reply.observations));
    }
    if (action === "finish") {
      setLastReply(reply);
      setEnding(true);
    }
  }

  async function requestLesson(action: Action, text = "", options: { blankBoard?: boolean; focus?: string } = {}) {
    if (!restored || busy || listening || (editIndex !== null && action !== "review") || !requireAccess()) return;
    const questionLearner = mode === "teach" && phase === "practice" && handRaised && action === "reply" && !text ? learner.id : null;
    setPreparingLearner(questionLearner);
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    showPanel("chat");

    try {
      const targetMode = action === "practice" && mode === "general" ? "learn" : mode;
      const { boardSnapshot, readBoard } = await import("@/shared/board/Board");
      const activeScene = board.current ? readBoard(board.current) : boards.current[mode]?.current;
      const targetBoard = targetMode !== mode ? boards.current[targetMode] : undefined;
      const keepTargetBoard = Boolean(targetBoard?.current.elements.length || targetBoard?.alternate);
      const practiceScene = keepTargetBoard ? targetBoard?.current : activeScene;
      const previousBoard = action === "review" && editIndex !== null
        ? messages[editIndex].board : text ? voiceDraft.current : handRaised && action === "reply" ? messages.at(-1)?.board : null;
      const currentBoard = previousBoard ?? await boardSnapshot(practiceScene ?? null);
      const edited = editIndex === null ? null : messages[editIndex];
      const isPracticeAnswer = phase === "practice" && action === "reply" && !ending;
      const newItem: ChatItem = {
        role: "user", text, id: edited?.id ?? crypto.randomUUID(), voice: Boolean(edited?.voice || (text && voiceDraft.current)),
        board: currentBoard, practiceAnswer: edited ? edited.practiceAnswer === true : isPracticeAnswer,
      };
      const items = !text ? messages : editIndex === null ? [...messages, newItem] :
        messages.map((item, index) => {
          if (index === editIndex) return newItem;
          if (index < editIndex) return item;
          return item.role === "assistant" ? { ...item, stale: true } : { ...item, practiceAnswer: false };
        });
      const keptObservations = editIndex === null ? observations : invalidateFromTurn(observations,
        messages.slice(editIndex).flatMap((item) => item.id ? [item.id] : []));
      const submitText = () => {
        if (!text) return;
        setMessages(items);
        setInput("");
        voiceDraft.current = null;
        voice.setPendingVoice(null);
        if (editIndex !== null) {
          setLastReply(null);
          setEnding(false);
          setDrawing([]);
          setEditIndex(null);
        }
      };
      if (mode === "teach" && phase === "practice" && action === "reply" && text && editIndex === null) {
        submitText();
        setHandRaised(true);
        return;
      }

      const contextItems = editIndex === null ? items : items.slice(0, editIndex + 1);
      const request = { ...payload(action, contextItems, currentBoard, targetMode), practiceFocus: options.focus };
      const reply = await requestLessonReply(request, controller.signal);
      submitText();
      if (targetMode !== mode) {
        const target = sessions.current[targetMode] ?? emptySession(targetMode);
        const inherited = items.filter((item) => !item.stale).slice(-2);
        setMessages([
          ...target.messages.map((item) => item.practiceAnswer ? { ...item, practiceAnswer: false } : item),
          ...inherited.map((item) => ({ ...item, id: item.id ? crypto.randomUUID() : undefined, practiceAnswer: false })),
        ]);
        persistBoard(mode);
        if (practiceScene && !keepTargetBoard) {
          boards.current[targetMode] = { current: practiceScene };
          persistBoard(targetMode);
        }
        loadBoard(targetMode);
        setMode(targetMode);
        setGoals([]);
        setLastReply(null);
        setEnding(false);
        setDrawing([]);
        voiceDraft.current = null;
        setInput("");
      }
      if (action === "practice" && options.blankBoard && board.current) {
        startOnBlankBoard(readBoard(board.current));
      }
      addReply(reply, action, keptObservations);
      if (action !== "explain" && action !== "draw") setHandRaised(false);
      if (questionLearner && readLearnerQuestions) void voice.speak(reply.message, questionLearner);
    } catch (failure) {
      reportRequestFailure(failure);
    } finally {
      if (active.current === controller) {
        active.current = null;
        setBusy(false);
        setPreparingLearner(null);
      }
    }
  }

  async function insertDrawing(shapes: Reply["drawing"]) {
    if (!board.current) return;
    (await import("@/shared/board/Board")).applyDrawing(board.current, shapes);
    setDrawing([]);
    showPanel("board");
  }

  async function unlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setError("");
    try {
      await openAccess(fields.get("code"));
      setEnabled(true);
      setShowAccess(false);
      composer.current?.focus();
    } catch (failure) {
      setError(report(failure));
    }
  }

  const visibleObservations = observations.map((item) =>
    item.turnId && !messages.some((message) => message.id === item.turnId) ? { ...item, turnId: undefined } : item);
  const progressActions = {
    onEvidence: showEvidence,
    onExplain: (concept: string) => void requestLesson("explain", "", { focus: concept }),
    canAct: !busy && !listening && editIndex === null,
  };

  function showEvidence(turnId: string) {
    setEvidenceTurn(messages.find((item) => item.id === turnId) ?? null);
  }

  const matchingExample = (value: string) => {
    voiceDraft.current = null;
    setEditIndex(null);
    setInput(value);
    showPanel("chat");
    requestAnimationFrame(() => composer.current?.focus());
  };


  function editTranscript(message: ChatItem, index: number) {
    voiceDraft.current = null;
    setInput(message.text);
    setEditIndex(index);
    composer.current?.focus();
  }

  function cancelEdit() {
    voiceDraft.current = null;
    setEditIndex(null);
    setInput("");
  }

  function openMaterial() {
    setMaterialDraft(material);
    setMaterialNotice("");
    setShowMaterial(true);
  }

  function disableAccess() {
    void closeAccess().then(() => {
      setEnabled(false);
      setShowAccess(false);
    }).catch((failure) => setError(report(failure)));
  }

  function playLearnerSample() {
    voice.setVoiceError("");
    setDismissedSpotlight("");
    voice.setAudioLearner("curious");
    if (voice.audioUrl !== learnerSampleAudio) {
      voice.setAudioUrl(learnerSampleAudio);
      return;
    }
    const audio = voice.samplePlayback.current;
    if (audio) {
      audio.currentTime = 0;
      void audio.play().catch(() => voice.setVoiceError("Namuna ovozini ijro etib bo‘lmadi."));
    }
  }

  const blocked = busy || listening;
  const giveFloor = () => void requestLesson("reply");
  return {
    mode, level, setLevel, selectMode, restored, blocked, material, openMaterial,
    configured, enabled,
    openAccessDialog: () => { setError(""); setShowAccess(true); },
    spotlight: {
      learner: mode === "teach" && dismissedSpotlight !== voice.audioUrl ? voice.speakingLearner : null,
      sampleQuestion: voice.audioUrl === learnerSampleAudio ? learnerSampleQuestion : undefined,
      dismiss: () => setDismissedSpotlight(voice.audioUrl),
    },
    boardPanel: {
      mode, restored, blocked, enabled, insertDrawing,
      alternateAvailable: lessonBoard.alternateAvailable,
      showingLessonBoard: lessonBoard.showingLessonBoard,
      savedBoard: lessonBoard.savedBoard,
      blankBoard: lessonBoard.blankBoard,
      boardReady: lessonBoard.boardReady,
      markBoardReady: lessonBoard.markBoardReady,
      boardChanged: lessonBoard.boardChanged,
      switchBoard: lessonBoard.switchBoard,
      room: {
        count: learnerCount,
        onCountChange: (count: LearnerCount) => {
          setLearnerCount(count);
          void writeLocal("learner-count", count).catch(() => {});
        },
        raised: handRaised ? learner.id : null,
        preparing: preparingLearner,
        speaking: voice.speakingLearner,
        practice: phase === "practice" && !ending,
        autoRead: readLearnerQuestions,
        blocked: !restored || blocked || editIndex !== null,
        sampleBlocked: voice.voiceBusy,
        onVoiceToggle: () => setReadLearnerQuestions(current => !current),
        onGiveFloor: giveFloor,
        onSample: playLearnerSample,
      },
    },
    chatPanel: {
      mode, modeLabel: chosen.label, phase, material, ending, lastReply, messages, goals, drawing,
      saveWarning, accessStatus, busy, blocked, transcript,
      retryAccess: () => { setError(""); void checkAccess(); },
      active, learner, handRaised, preparingLearner, editIndex, visibleObservations, progressActions,
      requestLesson, matchingExample, editTranscript, insertDrawing, speak: voice.speak, voiceBusy: voice.voiceBusy,
      clearDrawing: () => setDrawing([]),
      composerState: {
        mode, phase, hasMessages: messages.length > 0, editIndex, busy, listening, composer, input, setInput,
        error, showAccess, requestLesson, cancelEdit, voice,
        clearRecording: () => { voice.setPendingVoice(null); setError(""); },
      },
    },
    dialogs: {
      showAccess, setShowAccess, error, enabled, unlock, disableAccess, evidenceTurn, setEvidenceTurn,
      showMaterial, setShowMaterial, materialDraft, setMaterialDraft, materialNotice, setMaterialNotice,
      readingPdf, setReadingPdf, setMaterial,
    },
  };
}
