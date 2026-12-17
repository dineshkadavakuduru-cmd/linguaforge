import { z } from "zod";

/**
 * The exact schemas `/api/llm/exercise` parses, kept out of the route file so
 * tests can exercise the same objects the route uses instead of a copy.
 *
 * Sizes are deliberate: the request body is already capped at 8 KB by
 * `readLimitedJson`, and these bounds stop a well-formed but oversized field
 * from reaching the model prompt.
 */
export const exerciseRequestSchema = z.object({
  lang: z.string().min(2).max(2),
  skillId: z.string().min(1).max(48),
  kind: z.enum(["choice", "translate"]).optional(),
});

export const generatedExerciseSchema = z.object({
  kind: z.enum(["choice", "translate"]),
  prompt: z.string().min(4).max(220),
  detail: z.string().max(220).optional(),
  answer: z.string().min(1).max(160),
  explanation: z.string().min(8).max(400),
  options: z.array(z.string().min(1).max(160)).min(3).max(4).optional(),
});

export type ExerciseRequest = z.infer<typeof exerciseRequestSchema>;
export type GeneratedExercise = z.infer<typeof generatedExerciseSchema>;
