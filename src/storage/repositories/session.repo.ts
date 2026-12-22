import type { Database } from "bun:sqlite";
import type { TutorSession } from "../../shared/types/domain";

export class SessionRepo {
  constructor(private db: Database) {}

  create(session: TutorSession): void {
    this.db.query(
      `INSERT INTO sessions (id,status,native_language,target_language,jlpt_level,persona_input,resolved_persona,created_at)
       VALUES (?,?,?,?,?,?,?,?)`
    ).run(
      session.id,
      session.status,
      session.config.nativeLanguage,
      session.config.targetLanguage,
      session.config.jlptLevel,
      session.config.personaInput ?? null,
      session.config.resolvedPersona,
      session.createdAt,
    );
  }

  findById(id: string): TutorSession | null {
    const row = this.db.query(`SELECT * FROM sessions WHERE id = ?`).get(id) as any;
    if (!row) return null;
    return {
      id: row.id,
      status: row.status,
      createdAt: row.created_at,
      config: {
        nativeLanguage: row.native_language,
        targetLanguage: row.target_language,
        jlptLevel: row.jlpt_level,
        personaInput: row.persona_input ?? undefined,
        resolvedPersona: row.resolved_persona,
      },
    };
  }
}