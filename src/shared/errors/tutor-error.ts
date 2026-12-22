export type TutorErrorCode =
  | "SESSION_NOT_FOUND"
  | "SESSION_NOT_ACTIVE"
  | "INVALID_TUTOR_INPUT"
  | "LLM_PROVIDER_ERROR"
  | "LLM_TIMEOUT"
  | "LLM_INVALID_OUTPUT"
  | "OUTPUT_VALIDATION_FAILED"
  | "PERSISTENCE_ERROR";

export class TutorError extends Error {
  constructor(
    public code: TutorErrorCode,
    message: string,
    public retryable = false,
    public cause?: unknown,
  ) {
    super(message);
    this.name = "TutorError";
  }
}