import { randomUUID } from "node:crypto";
import type { CorrectionItem } from "../../../shared/types/domain";

/**
 * Normalize raw correction items from LLM output.
 * - Generates UUIDs for each correction
 * - Assigns priorityRank based on stable sort (critical=0, high=1, medium=2, low=3)
 * - Ensures field defaults are present
 *
 * @param raw raw correction items from parsed LLM output
 * @param sessionId session identifier (for context, not stored in normalized item)
 * @param turnNumber turn number (for context)
 * @returns normalized CorrectionItem[] with IDs and priorityRank assigned
 */
export function normalizeCorrections(
  raw: any[],
  sessionId: string,
  turnNumber: number,
): CorrectionItem[] {
  const WEIGHT = { critical: 0, high: 1, medium: 2, low: 3 } as const;

  // Sort by priority weight (deterministic), then by original order as tie-breaker
  const sorted = [...raw].sort(
    (a, b) => ((WEIGHT as any)[a.priority as keyof typeof WEIGHT]) - ((WEIGHT as any)[b.priority as keyof typeof WEIGHT]) || 0,
  );

  return sorted.map((item, idx) => ({
    id: randomUUID(),
    category: item.category,
    kind: item.kind,
    priority: item.priority,
    originalText: typeof item.originalText === "string" ? item.originalText.trim() : "",
    correctedText:
      item.correctedText !== null && typeof item.correctedText === "string"
        ? item.correctedText.trim()
        : null,
    explanation:
      typeof item.explanation === "string" ? item.explanation.trim() : "",
    clarificationQuestion:
      item.clarificationQuestion !== undefined &&
      typeof item.clarificationQuestion === "string"
        ? item.clarificationQuestion.trim()
        : undefined,
    confidence: item.confidence,
    priorityRank: idx + 1, // 1-based rank after deterministic sort
  }));
}