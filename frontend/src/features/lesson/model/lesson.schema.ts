import { z } from "zod";
import { shapeSchema } from "@/shared/board/drawing";
import { modeSchema } from "../modes/mode-registry";
import { learnerRoles } from "./learner-roles";

export type Phase = "lesson" | "practice";

export const replySchema = z.object({
  message: z.string().min(1).max(5000),
  goals: z.array(z.string().max(100)).max(3),
  nextStep: z.string().max(360),
  drawing: z.array(shapeSchema).max(10),
  observations: z.array(z.object({
    concept: z.string().max(100),
    status: z.enum(["supported", "partial", "unchecked", "contradiction"]),
    quote: z.string().max(280),
    reason: z.string().max(380),
    sourceQuote: z.string().max(280),
  })).max(3),
});

export const requestSchema = z.object({
  mode: modeSchema,
  phase: z.enum(["lesson", "practice"]),
  action: z.enum(["reply", "practice", "explain", "finish", "draw", "review"]),
  level: z.enum(["auto", "beginner", "intermediate", "advanced"]),
  persona: z.enum(learnerRoles.map(({ id }) => id)).optional(),
  practiceFocus: z.string().trim().max(360).optional(),
  material: z.string().max(24000),
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    text: z.string().max(5000),
    id: z.string().max(64).optional(),
    practiceAnswer: z.boolean().optional(),
  })).max(18),
  board: z.object({
    image: z.string().max(900000),
    elements: z.string().max(6000),
  }),
});

export type LessonRequest = z.infer<typeof requestSchema>;
export type Reply = z.infer<typeof replySchema>;
export type Observation = Reply["observations"][number] & { turnId?: string };
export type VerifiedReply = Omit<Reply, "observations"> & { observations: Observation[] };

const verifiedReplySchema = replySchema.extend({
  observations: replySchema.shape.observations.element.extend({
    turnId: z.string().optional(),
  }).array().max(3),
});

export function parseLessonReply(value: unknown): VerifiedReply {
  const parsed = verifiedReplySchema.safeParse(value);
  if (!parsed.success) throw new Error("Dars javobi o‘qilmadi. Qayta urinib ko‘ring.");
  return parsed.data;
}

const normalize = (value: string) => value.trim().toLowerCase().replace(/[’ʻ‘ʼ]/g, "'").replace(/\s+/g, " ");

export function mergeObservations(existing: Observation[], incoming: Observation[]) {
  const next = new Map(existing.map((item) => [normalize(item.concept), item]));
  for (const item of incoming) {
    const key = normalize(item.concept);
    if (!key) continue;
    const previous = next.get(key);
    if (previous?.turnId && previous.status !== "unchecked" && (!item.turnId || item.status === "unchecked")) continue;
    next.set(key, item);
  }
  return Array.from(next.values()).slice(0, 12);
}

export function invalidateFromTurn(observations: Observation[], affectedTurnIds: string[]) {
  return observations.filter((item) => item.turnId && !affectedTurnIds.includes(item.turnId));
}
