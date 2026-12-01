export async function startRecording(onStop: (recording: Blob) => void) {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
    throw new Error("Brauzer mikrofonni qo‘llamaydi. Savolingizni yozing.");
  }
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  try {
    const mimeType = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"]
      .find((mime) => MediaRecorder.isTypeSupported(mime));
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : {});
    const chunks: Blob[] = [];
    let canceled = false;
    const release = () => stream.getTracks().forEach((track) => track.stop());
    const stop = () => { if (recorder.state === "recording") recorder.stop(); };
    recorder.addEventListener("dataavailable", ({ data }) => { if (data.size) chunks.push(data); });
    const limit = setTimeout(stop, 45_000);
    recorder.addEventListener("stop", () => {
      clearTimeout(limit);
      release();
      if (!canceled) onStop(new Blob(chunks, { type: recorder.mimeType || mimeType }));
    }, { once: true });
    recorder.start();
    return {
      stop,
      cancel() {
        canceled = true;
        clearTimeout(limit);
        stop();
        release();
      },
    };
  } catch (error) {
    stream.getTracks().forEach((track) => track.stop());
    throw error;
  }
}
