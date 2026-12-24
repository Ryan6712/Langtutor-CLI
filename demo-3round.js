const { Database } = require('bun:sqlite');

// Generate unique turn IDs
function generateTurnId(base) {
  return "turn-" + Date.now() + "-" + Math.random().toString(36).substring(2, 9);
}

// Generate unique correction IDs
function generateCorrectionId(correctionIndex, turnId) {
  return turnId + "-corr-" + correctionIndex;
}

// Create DB with migration
const db = new Database("./langtutor.db");
db.exec(
  "PRAGMA foreign_keys = ON;\n" +
  "CREATE TABLE IF NOT EXISTS sessions (\n" +
  "  id TEXT PRIMARY KEY,\n" +
  "  status TEXT NOT NULL,\n" +
  "  native_language TEXT NOT NULL,\n" +
  "  target_language TEXT NOT NULL,\n" +
  "  jlpt_level TEXT NOT NULL,\n" +
  "  persona_input TEXT,\n" +
  "  resolved_persona TEXT NOT NULL,\n" +
  "  created_at TEXT NOT NULL\n" +
  ");\n" +
  "CREATE TABLE IF NOT EXISTS turns (\n" +
  "  id TEXT PRIMARY KEY,\n" +
  "  session_id TEXT NOT NULL REFERENCES sessions(id),\n" +
  "  turn_number INTEGER NOT NULL,\n" +
  "  user_message TEXT NOT NULL,\n" +
  "  tutor_reply TEXT NOT NULL,\n" +
  "  created_at TEXT NOT NULL,\n" +
  "  UNIQUE(session_id, turn_number)\n" +
  ");\n" +
  "CREATE TABLE IF NOT EXISTS corrections (\n" +
  "  id TEXT PRIMARY KEY,\n" +
  "  turn_id TEXT NOT NULL REFERENCES turns(id),\n" +
  "  category TEXT NOT NULL,\n" +
  "  kind TEXT NOT NULL,\n" +
  "  priority TEXT NOT NULL,\n" +
  "  original_text TEXT NOT NULL,\n" +
  "  corrected_text TEXT,\n" +
  "  explanation TEXT NOT NULL,\n" +
  "  clarification_question TEXT,\n" +
  "  confidence TEXT NOT NULL,\n" +
  "  priority_rank INTEGER NOT NULL\n" +
  ")"
);

// Create session
const sessionId = "demo-session-" + Date.now();
db.exec(
  "INSERT INTO sessions (id, status, native_language, target_language, jlpt_level, persona_input, resolved_persona, created_at) VALUES (" +
  "'" + sessionId + "', " +
  "'active', " +
  "'id', " +
  "'ja', " +
  "'N5', " +
  "null, " +
  "'Test Tutor', " +
  "'" + new Date().toISOString() + "'" +
  ")"
);

// Run 3 turns
for (let i = 1; i <= 3; i++) {
  const turnId = generateTurnId("turn");
  const userMessage = "Message ke-" + i + " tentang grammatik";
  
  db.exec(
    "INSERT INTO turns (id, session_id, turn_number, user_message, tutor_reply, created_at) VALUES (" +
    "'" + turnId + "', " +
    "'" + sessionId + "', " +
    "" + i + ", " +
    "'" + userMessage + "', " +
    "'Sample response', " +
    "'" + new Date().toISOString() + "'" +
    ")"
  );
  
  const correctionId = generateCorrectionId(i, turnId);
  db.exec(
    "INSERT INTO corrections (id, turn_id, category, kind, priority, original_text, corrected_text, explanation, confidence, priority_rank) VALUES (" +
    "'" + correctionId + "', " +
    "'" + turnId + "', " +
    "'grammar', " +
    "'error', " +
    "'high', " +
    "'" + userMessage + "', " +
    "'test correction', " +
    "'Sample explanation', " +
    "'high', " +
    "" + i + ")"
  );
  
  console.log("Round " + i + ": turnId=" + turnId + ", correctionId=" + correctionId);
}

console.log("\nDB Verification:");
const turns = db.query("SELECT * FROM turns").all();
const corrections = db.query("SELECT * FROM corrections").all();
console.log("Turns: " + turns.length);
turns.forEach(function(t, i) {
  console.log("  Turn " + (i+1) + "- id=" + t.id + " msg=" + t.user_message.substring(0,10));
});
console.log("Corrections: " + corrections.length);
corrections.forEach(function(c, i) {
  console.log("  Corr " + (i+1) + "- id=" + c.id + " turn_id=" + c.turn_id + " kind=" + c.kind);
});

const turnIds = turns.map(function(t) { return t.id; });
const uniqueTurnIds = new Set(turnIds);
console.log("\nUnique turn IDs: " + (uniqueTurnIds.size === turns.length ? "YES" : "NO"));

const corrTurnIds = corrections.map(function(c) { return c.turn_id; });
const uniqueCorrTurnIds = new Set(corrTurnIds);
console.log("Unique correction turn_ids: " + (uniqueCorrTurnIds.size === corrections.length ? "YES" : "NO"));

db.close();
try { require("fs").unlinkSync("./langtutor.db"); } catch(e) {}

console.log("\nDemonstration Complete");
console.log("No UNIQUE constraint errors occurred!");
console.log("All 3 turns and 3 corrections were recorded successfully.");