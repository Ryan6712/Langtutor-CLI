import type { Database } from "bun:sqlite";
import type { TutorTurnResult } from "../../shared/types/domain";

export class TurnRepo {
  constructor(private db: Database) {}

  saveTurnResult(result: TutorTurnResult): void {
    const tx = this.db.transaction(() => {
      this.db.query(
        `INSERT INTO turns (id,session_id,turn_number,user_message,tutor_reply,created_at)
         VALUES (?,?,?,?,?,?)`
      ).run(result.turnId, result.sessionId, result.turnNumber, result.userMessage, result.reply.text, result.createdAt);

      const insertCorrection = this.db.query(
        `INSERT INTO corrections (
          id,turn_id,category,kind,priority,original_text,corrected_text,
          explanation,clarification_question,confidence,priority_rank
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?)`
      );
      for (const c of result.corrections) {
        insertCorrection.run(
          c.id, result.turnId, c.category, c.kind, c.priority,
          c.originalText, c.correctedText, c.explanation,
          c.clarificationQuestion ?? null, c.confidence, c.priorityRank,
        );
      }
    });
    tx();
  }
}