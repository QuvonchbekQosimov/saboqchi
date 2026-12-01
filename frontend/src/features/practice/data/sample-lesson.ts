import type { Observation } from "@/features/lesson/model/lesson.schema";

export const speed = 3;
export const time = 4;
export const distance = speed * time;
export const nextStep = "Tezlik 3 m/s bo‘lib qolsa, 8 soniyada qancha masofa bosib o‘tilishini hisoblab ko‘ring.";
export const solution = `${speed} m/s × ${time} s = ${distance} m`;
export const steps = ["Misol", "Mashq", "Xulosa"] as const;

export function assess(raw: string): Pick<Observation, "status" | "reason"> {
  const match = raw.trim().toLowerCase().match(/^([+−-]?\d+(?:[.,]\d+)?)\s*(m|metr)?$/);
  if (!match) return { status: "unchecked", reason: "Tekshirish uchun masofani son bilan metrda kiriting." };
  const value = Number(match[1].replace(",", ".").replace("−", "-"));
  if (value !== distance) return { status: "contradiction", reason: `Kiritilgan ${value} m hisobga mos kelmadi. ${solution}.` };
  return { status: "supported", reason: `Natija hisobga mos. ${solution}.` };
}
