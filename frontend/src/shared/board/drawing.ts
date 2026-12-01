import { z } from "zod";

export const shapeSchema = z.object({
  kind: z.enum(["rectangle", "ellipse", "arrow", "text"]),
  x: z.number().min(0).max(700),
  y: z.number().min(0).max(450),
  width: z.number().min(30).max(550),
  height: z.number().min(20).max(350),
  label: z.string().max(90),
});

export type DrawingShape = z.infer<typeof shapeSchema>;
