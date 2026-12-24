import type { Database } from "bun:sqlite";
import type { CorrectionItem } from "../../shared/types/domain";

export class CorrectionRepo {
  constructor(private db: Database) {}

  saveCorrection(correction: {
    id: string;
    turn_id: string;
    category: string;
    kind: string;
    priority: string;
    original_text: string;
    corrected_text: string | null;
    explanation: string;
    clarification_question: string | null;
    confidence: string;
    priority_rank: number;
  }): void {
    this.db.query(
      `INSERT INTO corrections (
        id, turn_id, category, kind, priority, original_text,
        corrected_text, explanation, clarification_question, confidence, priority_rank
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      correction.id,
      correction.turn_id,
      correction.category,
      correction.kind,
      correction.priority,
      correction.original_text,
      correction.corrected_text,
      correction.explanation,
      correction.clarification_question,
      correction.confidence,
      correction.priority_rank,
    );
  }

  listByTurnId(turnId: string): CorrectionItem[] {
    const rows = this.db.query(
      `SELECT * FROM corrections WHERE turn_id = ? ORDER BY priority_rank ASC`,
    ).all(turnId) as any[];
    return rows.map(mapCorrectionRow);
  }

  // Helper: map DB row to CorrectionItem type
  private static mapCorrectionRow(row: any): CorrectionItem {
    return {
      id: row.id,
      category: row.category as CorrectionItem["category"],
      kind: row.kind as CorrectionItem["kind"],
      priority: row.priority as CorrectionItem["priority"],
      originalText: row.original_text,
      correctedText: row.corrected_text,
      explanation: row.explanation,
      clarificationQuestion: row.clarification_question,
      confidence: row.confidence as CorrectionItem["confidence"],
      priorityRank: row.priority_rank,
    };
  }
}