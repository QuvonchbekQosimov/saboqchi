import { GoogleGenAI, Modality } from "@google/genai";
import type { LessonRequest } from "../model/lesson.schema";
import { callApi } from "@/shared/api/http-client";

async function rawAudio(blob: Blob, context: AudioContext) {
  const audio = await context.decodeAudioData(await blob.arrayBuffer());
  const offline = new OfflineAudioContext(1, Math.ceil(audio.duration * 16000), 16000);
  const source = offline.createBufferSource();
  source.buffer = audio;
  source.connect(offline.destination);
  source.start();
  const samples = (await offline.startRendering()).getChannelData(0);
  const pcm = new DataView(new ArrayBuffer(samples.length * 2));
  for (let index = 0; index < samples.length; index++) {
    pcm.setInt16(index * 2, Math.max(-32768, Math.min(32767, samples[index] * 32768)), true);
  }
  return new Uint8Array(pcm.buffer);
}

function encode(data: Uint8Array) {
  let binary = "";
  for (let offset = 0; offset < data.length; offset += 8192) {
    binary += String.fromCharCode(...data.subarray(offset, offset + 8192));
  }
  return btoa(binary);
}

function queueAudio(context: AudioContext, data: string, startTime: number, sources: Set<AudioBufferSourceNode>) {
  const bytes = Uint8Array.from(atob(data), (symbol) => symbol.charCodeAt(0));
  const pcm = new DataView(bytes.buffer);
  const buffer = context.createBuffer(1, Math.floor(bytes.length / 2), 24000);
  const channel = buffer.getChannelData(0);
  for (let index = 0; index < channel.length; index++) channel[index] = pcm.getInt16(index * 2, true) / 32768;
  const audio = context.createBufferSource();
  audio.buffer = buffer;
  audio.connect(context.destination);
  const start = Math.max(context.currentTime, startTime);
  sources.add(audio);
  audio.onended = () => sources.delete(audio);
  audio.start(start);
  return start + buffer.duration;
}

export async function generalLiveTurn(input: LessonRequest, recording: Blob, context: AudioContext, signal: AbortSignal) {
  const [{ token, model }, pcm] = await Promise.all([
    callApi<{ token: string; model: string }>("/api/live", { method: "POST", signal }),
    rawAudio(recording, context),
  ]);
  const client = new GoogleGenAI({ apiKey: token, httpOptions: { apiVersion: "v1beta" } });
  let closeSession = () => {};
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let abort = () => {};
  try {
    return await new Promise<{ input: string; output: string }>((resolve, reject) => {
      const sources = new Set<AudioBufferSourceNode>();
      let userText = "";
      let assistantText = "";
      let startTime = 0;
      let finished = false;
      const fail = (error: unknown) => {
        if (finished) return;
        finished = true;
        for (const source of sources) source.stop();
        reject(error);
      };
      abort = () => fail(new DOMException("So‘rov bekor qilindi.", "AbortError"));
      if (signal.aborted) return abort();
      signal.addEventListener("abort", abort, { once: true });
      timeout = setTimeout(() => fail(new Error("Gemini Live javobi kechikdi. Matn rejimida davom eting.")), 35000);
      void client.live.connect({
        model,
        config: { responseModalities: [Modality.AUDIO] },
        callbacks: {
          onerror: () => fail(new Error("Gemini Live ulanishida muammo yuz berdi.")),
          onclose: () => fail(new Error("Ovozli sessiya uzildi.")),
          onmessage(message) {
            if (finished) return;
            const content = message.serverContent;
            if (!content) return;
            userText += content.inputTranscription?.text || "";
            assistantText += content.outputTranscription?.text || "";
            for (const part of content.modelTurn?.parts ?? []) {
              if (part.inlineData?.data && part.inlineData.mimeType?.startsWith("audio/")) {
                try {
                  startTime = queueAudio(context, part.inlineData.data, startTime, sources);
                } catch {
                  return fail(new Error("Gemini ovozini ijro qilib bo‘lmadi."));
                }
              }
            }
            if (content.turnComplete) {
              if (!assistantText.trim()) return fail(new Error("Live javobi olinmadi. Qayta urinib ko‘ring."));
              finished = true;
              resolve({ input: userText.trim(), output: assistantText.trim() });
            }
          },
        },
      }).then((session) => {
        closeSession = () => session.close();
        if (finished) return closeSession();
        const turns = input.messages.map((item) => ({
          role: item.role === "assistant" ? "model" : "user",
          parts: [{ text: item.text }],
        }));
        turns.push({ role: "user", parts: [{ text: "Joriy doska tavsifi: " + (input.board.elements || "bo‘sh doska") }] });
        session.sendClientContent({ turns, turnComplete: false });
        session.sendRealtimeInput({ activityStart: {} });
        if (input.board.image) {
          session.sendRealtimeInput({ video: { mimeType: "image/jpeg", data: input.board.image } });
        }
        for (let offset = 0; offset < pcm.length; offset += 6400) {
          session.sendRealtimeInput({ audio: { data: encode(pcm.subarray(offset, offset + 6400)), mimeType: "audio/pcm;rate=16000" } });
        }
        session.sendRealtimeInput({ activityEnd: {} });
      }).catch(fail);
    });
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener("abort", abort);
    closeSession();
  }
}
