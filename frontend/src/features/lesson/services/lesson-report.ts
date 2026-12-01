import type { Observation } from "../model/lesson.schema";

export const observationLabels: Record<Observation["status"], string> = {
  supported: "Asoslandi",
  partial: "Qisman tushuntirildi",
  unchecked: "Tekshirilmagan",
  contradiction: "Manbaga zid",
};

export function reportText(modeLabel: string, summary: string, observations: Observation[], nextStep: string) {
  const lines = ["Saboqchi | Mashq xulosasi", modeLabel, "", summary];
  if (observations.length) {
    lines.push("", "Tushunchalar va dalillar");
    for (const entry of observations) {
      lines.push("", `${entry.concept} (${observationLabels[entry.status]})`);
      if (entry.reason) lines.push(entry.reason);
      if (entry.quote) lines.push(`Javobdan «${entry.quote}»`);
      if (entry.sourceQuote) lines.push(`Manbadan «${entry.sourceQuote}»`);
    }
  }
  if (nextStep) lines.push("", "Keyingi mashq", nextStep);
  return lines.join("\n") + "\n";
}

export function downloadLessonReport(content: string) {
  const file = new Blob(["\uFEFF", content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = "saboqchi-xulosa.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
