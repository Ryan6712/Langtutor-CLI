import { Database } from "bun:sqlite";

export function openDb(dbPath: string): Database {
  const db = new Database(dbPath);
  db.exec("PRAGMA foreign_keys = ON;");
  migrate(db);
  return db;
}

function migrate(db: Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      status TEXT NOT NULL,
      native_language TEXT NOT NULL,
      target_language TEXT NOT NULL,
      jlpt_level TEXT NOT NULL,
      persona_input TEXT,
      resolved_persona TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS turns (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES sessions(id),
      turn_number INTEGER NOT NULL,
      user_message TEXT NOT NULL,
      tutor_reply TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(session_id, turn_number)
    );

    CREATE TABLE IF NOT EXISTS corrections (
      id TEXT PRIMARY KEY,
      turn_id TEXT NOT NULL REFERENCES turns(id),
      category TEXT NOT NULL,
      kind TEXT NOT NULL,
      priority TEXT NOT NULL,
      original_text TEXT NOT NULL,
      corrected_text TEXT,
      explanation TEXT NOT NULL,
      clarification_question TEXT,
      confidence TEXT NOT NULL,
      priority_rank INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_corrections_turn_id ON corrections(turn_id);
  `);
}