export type LanguageCode = "id" | "ja" | "en";
export type JLPTLevel = "N5" | "N4" | "N3" | "N2" | "N1";
export type SessionStatus = "active" | "completed" | "archived";

export type CorrectionCategory =
  | "grammar" | "vocabulary" | "spelling" | "word_order"
  | "particle" | "naturalness" | "register" | "ambiguity";

export type CorrectionKind = "error" | "suggestion" | "ambiguous";
export type CorrectionPriority = "critical" | "high" | "medium" | "low";
export type ConfidenceLevel = "low" | "medium" | "high";

export interface SessionConfig {
  nativeLanguage: LanguageCode;
  targetLanguage: LanguageCode;
  jlptLevel: JLPTLevel;
  personaInput?: string;
  resolvedPersona: string;
}

export interface TutorSession {
  id: string;
  status: SessionStatus;
  config: SessionConfig;
  createdAt: string;
}

export interface ConversationMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ConversationContext {
  recentMessages: ConversationMessage[];
  summary?: string;
}

export interface TutorInput {
  sessionId: string;
  turnId: string;
  turnNumber: number;
  userMessage: string;
  context: ConversationContext;
}

export interface CorrectionItem {
  id: string;
  category: CorrectionCategory;
  kind: CorrectionKind;
  priority: CorrectionPriority;
  originalText: string;
  correctedText: string | null;
  explanation: string;
  clarificationQuestion?: string;
  confidence: ConfidenceLevel;
  priorityRank: number;
}

export interface TutorReply { text: string; }

export interface TutorTurnResult {
  sessionId: string;
  turnId: string;
  turnNumber: number;
  userMessage: string;
  corrections: CorrectionItem[];
  reply: TutorReply;
  createdAt: string;
}