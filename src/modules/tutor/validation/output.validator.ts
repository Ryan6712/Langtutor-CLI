import { TutorError } from "../../../shared/errors/tutor-error";

export function parseTutorOutput(rawText: string): { corrections: any[]; reply: { text: string } } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (e) {
    throw new TutorError("LLM_INVALID_OUTPUT", "LLM returned invalid JSON", true, e);
  }
  if (!parsed || typeof parsed !== "object") {
    throw new TutorError("OUTPUT_VALIDATION_FAILED", "LLM output must be an object", true);
  }
  const obj = parsed as any;
  if (!Array.isArray(obj.corrections)) {
    throw new TutorError("OUTPUT_VALIDATION_FAILED", "corrections must be an array", true);
  }
  if (!obj.reply || typeof obj.reply.text !== "string" || !obj.reply.text.trim()) {
    throw new TutorError("OUTPUT_VALIDATION_FAILED", "reply.text is required", true);
  }
  return obj;
}