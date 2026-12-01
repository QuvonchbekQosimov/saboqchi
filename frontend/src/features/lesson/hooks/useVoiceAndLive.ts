import { useEffect, useRef, useState, type RefObject } from "react";
import { ApiError, report } from "@/shared/api/http-client";
import { startRecording } from "@/shared/media/microphone";
import type { LearnerId } from "../model/learner-roles";
import type { LessonRequest } from "../model/lesson.schema";
import type { Mode } from "../modes/mode-registry";
import { requestSpeechAudio, transcribeRecording } from "../services/lesson-api";

type CapturedBoard = LessonRequest["board"];
type PendingVoice = { blob: Blob; board?: CapturedBoard };

type VoiceOptions = {
  mode: Mode;
  canRecord: boolean;
  active: RefObject<AbortController | null>;
  requireAccess: () => boolean;
  setBusy: (busy: boolean) => void;
  setError: (message: string) => void;
  reportRequestFailure: (failure: unknown) => void;
  showChat: () => void;
  snapshot: () => Promise<CapturedBoard>;
  liveInput: (board: CapturedBoard) => LessonRequest;
  receiveLiveReply: (result: { input: string; output: string }, board: CapturedBoard) => void;
  receiveTranscript: (text: string, board: CapturedBoard) => void;
};

export function useVoiceAndLive({
  mode, canRecord, active, requireAccess, setBusy, setError, reportRequestFailure,
  showChat, snapshot, liveInput, receiveLiveReply, receiveTranscript,
}: VoiceOptions) {
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [pendingVoice, setPendingVoice] = useState<PendingVoice | null>(null);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [audioUrl, setAudioUrl] = useState("");
  const [audioLearner, setAudioLearner] = useState<LearnerId | null>(null);
  const [speakingLearner, setSpeakingLearner] = useState<LearnerId | null>(null);
  const samplePlayback = useRef<HTMLAudioElement>(null);
  const recorder = useRef<Awaited<ReturnType<typeof startRecording>> | null>(null);
  const context = useRef<AudioContext | null>(null);

  useEffect(() => () => {
    recorder.current?.cancel();
    void context.current?.close();
  }, []);
  useEffect(() => () => { if (audioUrl.startsWith("blob:")) URL.revokeObjectURL(audioUrl); }, [audioUrl]);

  async function handleVoice(blob: Blob, savedSnapshot?: CapturedBoard, transcribeOnly = false) {
    recorder.current = null;
    setListening(false);
    if (!blob.size) {
      setError("Ovoz yozilmadi. Qayta urinib ko‘ring.");
      return;
    }
    setBusy(true);
    setError("");
    showChat();
    let currentBoard = savedSnapshot;
    const controller = new AbortController();
    active.current = controller;
    try {
      currentBoard ??= await snapshot();
      if (mode === "general" && context.current && !transcribeOnly) {
        const { generalLiveTurn } = await import("../services/live-client");
        const result = await generalLiveTurn(liveInput(currentBoard), blob, context.current, controller.signal);
        receiveLiveReply(result, currentBoard);
      } else {
        receiveTranscript(await transcribeRecording(blob, controller.signal), currentBoard);
      }
      setPendingVoice(null);
    } catch (failure) {
      setPendingVoice({ blob, board: currentBoard });
      reportRequestFailure(failure);
    } finally {
      if (active.current === controller) {
        active.current = null;
        setBusy(false);
      }
    }
  }

  async function toggleRecording() {
    if (recorder.current) {
      recorder.current.stop();
      return;
    }
    if (!canRecord || pendingVoice || !requireAccess()) return;
    setBusy(true);
    setError("");
    try {
      if (mode === "general") {
        context.current ??= new AudioContext();
        await context.current.resume();
      }
      recorder.current = await startRecording((blob) => void handleVoice(blob));
      setListening(true);
    } catch {
      setError("Mikrofon ochilmadi. Brauzer ruxsatini tekshiring yoki savolingizni yozing.");
      showChat();
    } finally {
      setBusy(false);
    }
  }

  async function speak(text: string, actor: LearnerId | null = null) {
    if (voiceBusy || !requireAccess()) return;
    setVoiceBusy(true);
    setVoiceError("");
    try {
      const audio = await requestSpeechAudio(text);
      setSpeakingLearner(null);
      setAudioLearner(actor);
      setAudioUrl(URL.createObjectURL(audio));
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) reportRequestFailure(failure);
      else setVoiceError(report(failure));
    } finally {
      setVoiceBusy(false);
    }
  }

  function retryVoice(transcribeOnly = false) {
    if (pendingVoice && requireAccess()) void handleVoice(pendingVoice.blob, pendingVoice.board, transcribeOnly);
  }

  function clearVoice() {
    setPendingVoice(null);
    setVoiceError("");
    setAudioUrl("");
    setSpeakingLearner(null);
  }

  return {
    listening, voiceBusy, voiceError, setVoiceError, pendingVoice, setPendingVoice,
    audioUrl, setAudioUrl, audioLearner, setAudioLearner, speakingLearner, setSpeakingLearner,
    samplePlayback, toggleRecording, retryVoice, speak, clearVoice,
  };
}
