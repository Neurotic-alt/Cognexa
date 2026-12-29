import {externalAIAllowed} from "./study-privacy";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { SUBJECTS } from "./data/subjects";
import { EXAM_IDS, MAX_CUSTOM_CHARS } from "./study-context";
import { EXPLANATION_MODES, MAX_HISTORY_MESSAGES, MAX_IMAGE_DATA_CHARS, MAX_QUESTION_CHARS, PHOTO_MIMES, parsePracticeReply } from "./tutor-prompt";
import type { QuizQuestion, SubjectId } from "./data/types";

const subjectIds = SUBJECTS.map((s) => s.id) as [SubjectId, ...SubjectId[]];

export const tutorInputSchema = z.object({
  question: z.string().trim().min(1).max(MAX_QUESTION_CHARS),
  subjectId: z.enum(subjectIds).optional(),
  /** Typed subject name; used when subjectId is missing. */
  subjectName: z.string().trim().max(MAX_CUSTOM_CHARS).optional(),
  topicName: z.string().trim().max(MAX_CUSTOM_CHARS).optional(),
  exam: z.enum(EXAM_IDS).optional(),
  explanationMode: z.enum(EXPLANATION_MODES).optional(),
  mode: z.enum(["explain", "hint", "practice", "summarise"]),
  profile: z.object({
    yearGroup: z.string().max(40),
    curriculum: z.string().max(60),
    country: z.string().max(60),
    language: z.string().max(60),
    explanationStyle: z.enum(["step-by-step", "concise", "visual"]),
  }),
  history: z
    .array(z.object({ role: z.enum(["student", "companion"]), text: z.string().max(MAX_QUESTION_CHARS) }))
    .max(MAX_HISTORY_MESSAGES * 2),
  /** Photo of a question, sent to the model as an image. */
  image: z
    .object({
      mime: z.enum(PHOTO_MIMES),
      data: z.string().max(MAX_IMAGE_DATA_CHARS).regex(/^[A-Za-z0-9+/]+={0,2}$/),
    })
    .optional(),
});

export type AskTutorResult =
  | { ok: true; text: string; practice?: QuizQuestion; route: "gemini" | "gateway" }
  | { ok: false; error: "unavailable" | "bad-practice" };

/** Asks the AI tutor (Gemini). Signed-in students only, so visitors cannot spend AI credits. */
export const askTutorFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => tutorInputSchema.parse(data))
  .handler(async ({ data }): Promise<AskTutorResult> => {
    if(!externalAIAllowed())return {ok:false,error:"unavailable"};
    const { askTutor } = await import("./tutor.server");
    const subjectName =
      SUBJECTS.find((s) => s.id === data.subjectId)?.name ?? (data.subjectName || "General studies");
    try {
      const files = data.image
        ? [{
            name: data.image.mime === "image/png" ? "question.png" : data.image.mime === "image/webp" ? "question.webp" : "question.jpg",
            mime: data.image.mime,
            data: data.image.data,
          }]
        : [];
      const { text, route } = await askTutor({ ...data, subjectName }, files);
      if (data.mode === "practice") {
        const parsed = parsePracticeReply(text, data.subjectId, subjectName);
        if (!parsed) return { ok: false, error: "bad-practice" };
        return { ok: true, text: parsed.intro, practice: parsed.question, route };
      }
      return { ok: true, text, route };
    } catch {
      return { ok: false, error: "unavailable" };
    }
  });
