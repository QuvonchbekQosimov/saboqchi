import { ApiError, callApi, post } from "@/shared/api/http-client";
import { parseLessonReply, type LessonRequest } from "../model/lesson.schema";

export function readAccess(signal?: AbortSignal) {
  return callApi<{ enabled: boolean; configured: boolean }>("/api/access", { signal });
}

export function openAccess(code: FormDataEntryValue | null) {
  return callApi("/api/access", post({ code }));
}

export function closeAccess() {
  return callApi("/api/access", { method: "DELETE" });
}

export async function requestLessonReply(request: LessonRequest, signal: AbortSignal) {
  return parseLessonReply(await callApi<unknown>("/api/lesson", { ...post(request), signal }));
}

export async function transcribeRecording(blob: Blob, signal: AbortSignal) {
  const form = new FormData();
  form.set("audio", new File([blob], "speech", { type: blob.type }));
  return (await callApi<{ text: string }>("/api/transcribe", { method: "POST", body: form, signal })).text;
}

export async function requestSpeechAudio(text: string) {
  const response = await fetch("/api/speech", post({ text: text.slice(0, 4500) }));
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new ApiError(detail.error || "Ovoz ochilmadi.", response.status);
  }
  return response.blob();
}
