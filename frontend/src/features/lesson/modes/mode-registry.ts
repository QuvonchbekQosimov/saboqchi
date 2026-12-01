import { z } from "zod";

export const modes = [
  { id: "general", label: "Umumiy", description: "Savol bering yoki birga chizing", actor: "Saboqchi" },
  { id: "learn", label: "O‘zlashtirish", description: "O‘rganing, so‘ng o‘zingiz sinang", actor: "AI o‘quvchi" },
  { id: "defend", label: "Himoya", description: "Ishingizni komissiya oldida asoslang", actor: "AI komissiya" },
  { id: "teach", label: "Dars o‘tish", description: "AI sinfiga mavzuni tushuntiring", actor: "AI o‘quvchi" },
] as const;

export const modeSchema = z.enum(["general", "learn", "defend", "teach"]);
export type Mode = z.infer<typeof modeSchema>;
