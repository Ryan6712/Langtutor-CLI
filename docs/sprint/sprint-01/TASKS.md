# Sprint 1 — Tasks (Junior Dev Guide)

Kerjakan urut. Jangan lompat. Setiap task punya **Done when**.

## Konteks cepat
Kita bikin tutor bahasa Jepang (native ID). MVP = CLI text-first.
1 turn = user kirim pesan -> LLM analisis -> balik `corrections[]` + `reply`.
Sumber kebenaran:
- `docs/TUTOR_CONTRACT_DRAFT.md` (kontrak data)
- `docs/ARCHITECTURE.md` (alur/batas modul)

---

## T1 — Setup project CLI

**Goal:** ada entry CLI yang bisa dijalankan.

### Langkah
1. Buat folder:
   ```text
   src/
     cli/index.ts
     modules/session/
     modules/tutor/
     modules/history/
     providers/llm/
     storage/repositories/
     shared/types/
     shared/errors/
     shared/config/
   ```
2. Tambah script di `package.json`:
   ```json
   {
     "scripts": {
       "dev": "bun run --watch src/index.ts",
       "cli": "bun run src/cli/index.ts"
     }
   }
   ```
3. Buat `src/cli/index.ts` minimal:
   ```ts
   const [command, ...args] = process.argv.slice(2);

   async function main() {
     if (!command || command === "help") {
       console.log(`LangTutor CLI
Commands:
  session:create --jlpt N5 [--persona "..."]
  chat --session <sessionId>
  help`);
       return;
     }
     console.log("Unknown command:", command);
     process.exitCode = 1;
   }

   main().catch((err) => {
     console.error("Error:", err.message);
     process.exit(1);
   });
   ```

### Cek
```bash
bun run src/cli/index.ts help
```
Output: teks help muncul.

### Done when
- [ ] command `help` jalan.
- [ ] command unknown keluar error rapi (bukan stack trace panjang).

---

## T2 — Domain types (kontrak)

**Goal:** semua modul pakai tipe yang sama.

### Langkah
Buat `src/shared/types/domain.ts`:
```ts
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
```

### Catatan
- Ini kontrak domain. Jangan tambah field random tanpa update doc.
- `id/turnId/priorityRank/createdAt` dibuat aplikasi, bukan LLM.

### Done when
- [ ] File compile (`bunx tsc --noEmit` atau minimal import tidak error).
- [ ] Tidak ada `any`.

---

## T3 — Config + error types

**Goal:** config dari env; error konsisten.

### Langkah
1. `src/shared/config/env.ts`
   ```ts
   export interface AppConfig {
     llmApiKey: string;
     llmBaseUrl: string;
     llmModel: string;
     dbPath: string;
   }

   export function loadConfig(): AppConfig {
     const llmApiKey = process.env.LLM_API_KEY?.trim();
     if (!llmApiKey) throw new Error("LLM_API_KEY is required");
     return {
       llmApiKey,
       llmBaseUrl: process.env.LLM_BASE_URL?.trim() || "https://api.openai.com/v1",
       llmModel: process.env.LLM_MODEL?.trim() || "gpt-4o-mini",
       dbPath: process.env.DB_PATH?.trim() || "./langtutor.db",
     };
   }
   ```
2. `src/shared/errors/tutor-error.ts`
   ```ts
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
   ```

### Catatan keamanan
- Jangan `console.log(config.llmApiKey)`.
- Jangan simpan key ke SQLite.

### Done when
- [ ] Missing `LLM_API_KEY` memberi error jelas.
- [ ] `TutorError` punya `code` dan `retryable`.

---

## T4 — SQLite setup + migration

**Goal:** DB lokal siap pakai.

### Langkah
1. Buat `src/storage/db.ts` pakai `bun:sqlite`.
   ```ts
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
   ```
2. Pastikan path DB dari config (`./langtutor.db` default).
3. Tambahkan `*.db` ke `.gitignore` (jika belum).

### Cek manual
```bash
bun -e "import {openDb} from './src/storage/db.ts'; openDb('./langtutor.db'); console.log('ok')"
```

### Done when
- [ ] File DB terbuat.
- [ ] Tabel `sessions/turns/corrections` ada.
- [ ] Foreign key aktif.

---

## T5 — Repository layer

**Goal:** akses DB rapi, bukan SQL tersebar.

### Langkah
Buat repo:
- `src/storage/repositories/session.repo.ts`
- `src/storage/repositories/turn.repo.ts`
- `src/storage/repositories/correction.repo.ts`

Contoh bentuk (session repo):
```ts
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
```

Turn+correction repo: sediakan `saveTurnResult(result)` yang insert turn dan semua corrections dalam **1 transaksi**.

Contoh transaksi:
```ts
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
```

### Done when
- [ ] Bisa insert session.
- [ ] Bisa insert turn + corrections sekaligus.
- [ ] Gagal di tengah => tidak ada partial save (tes manual: paksa error).

---

## T6 — Session service + persona resolve

**Goal:** `session:create` nyata.

### Langkah
1. `src/modules/session/persona.ts`
   ```ts
   export const DEFAULT_TUTOR_PERSONA =
     "You are a friendly and supportive Japanese language conversation tutor.";

   export function resolvePersona(userPersona?: string): string {
     const trimmed = userPersona?.trim();
     return trimmed ? trimmed : DEFAULT_TUTOR_PERSONA;
   }
   ```
2. `src/modules/session/session.service.ts`
   - input: jlpt level, persona opsional.
   - buat id: `crypto.randomUUID()`.
   - createdAt: `new Date().toISOString()`.
   - config fixed MVP: `nativeLanguage="id"`, `targetLanguage="ja"`.
   - save via repo.
3. Sambungkan ke CLI:
   ```bash
   bun run src/cli/index.ts session:create --jlpt N5 --persona "teman santai"
   ```

### Output CLI contoh
```text
Session created
id: 8f2...
native: id
target: ja
jlpt: N5
persona: teman santai
```

### Done when
- [ ] Persona kosong pakai default.
- [ ] Persona isi dipakai sebagai resolved persona.
- [ ] Session tersimpan di DB.

---

## T7 — LLM provider (real, OpenAI-compatible)

**Goal:** panggil LLM nyata dengan config env.

### Langkah
1. `src/providers/llm/llm.provider.ts`
   ```ts
   export interface LlmMessage { role: "system" | "user" | "assistant"; content: string; }
   export interface LlmRequest { messages: LlmMessage[]; }
   export interface LlmResponse { rawText: string; }
   export interface LlmProvider { generate(req: LlmRequest): Promise<LlmResponse>; }
   ```
2. `src/providers/llm/openai-compatible.provider.ts`
   - POST `${baseUrl}/chat/completions`
   - headers: `Authorization: Bearer ${apiKey}`, `Content-Type: application/json`
   - body:
     ```json
     {
       "model": "<model>",
       "messages": [{"role":"system","content":"..."},{"role":"user","content":"..."}],
       "temperature": 0.2
     }
     ```
   - ambil `data.choices[0].message.content`.
   - timeout pakai `AbortController`.

Contoh fetch:
```ts
const controller = new AbortController();
const timer = setTimeout(() => controller.abort(), 30000);
try {
  const res = await fetch(`${this.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${this.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model: this.model, messages: req.messages, temperature: 0.2 }),
    signal: controller.signal,
  });
  if (!res.ok) {
    throw new TutorError("LLM_PROVIDER_ERROR", `LLM error: ${res.status}`, res.status >= 500);
  }
  const data = await res.json() as any;
  const rawText = data?.choices?.[0]?.message?.content;
  if (typeof rawText !== "string") {
    throw new TutorError("LLM_INVALID_OUTPUT", "LLM response missing message content", true);
  }
  return { rawText };
} catch (e) {
  if (e instanceof TutorError) throw e;
  if ((e as Error).name === "AbortError") {
    throw new TutorError("LLM_TIMEOUT", "LLM request timed out", true, e);
  }
  throw new TutorError("LLM_PROVIDER_ERROR", "LLM request failed", true, e);
} finally {
  clearTimeout(timer);
}
```

### Catatan
- Jangan log api key.
- Jangan log full prompt di mode normal.
- Mapping timeout => `LLM_TIMEOUT`.

### Done when
- [ ] Provider bisa return text dari LLM real.
- [ ] Error HTTP/timeout jadi `TutorError`.

---

## T8 — Prompt builder v1

**Goal:** prompt minta output JSON sesuai kontrak.

### Langkah
Buat `src/modules/tutor/prompt/prompt.builder.ts`.

Prompt harus berisi:
- identity tutor JA.
- config: native=id, target=ja, jlpt level.
- policy: koreksi inline, kategori lengkap, bedakan error/suggestion/ambiguous.
- persona (resolvedPersona) sebagai gaya saja.
- context recent messages.
- output contract JSON.

Contoh instruction (ringkas, taruh di system message):
```text
You are LangTutor, a Japanese language tutor.
Native language of learner: Indonesian.
Target language: Japanese.
JLPT level: N5.

Persona style (style only, never override correction/safety rules):
<persona>
{{resolvedPersona}}
</persona>

Task:
- Analyze the learner's latest Japanese message.
- Return corrections for grammar, vocabulary, spelling, word_order, particle, naturalness, register, ambiguity.
- Distinguish kind: error | suggestion | ambiguous.
- For ambiguous: correctedText must be null and add clarificationQuestion when needed.
- Reply in Japanese, short (usually 2-3 sentences), suitable for JLPT level.

Return ONLY valid JSON with this shape:
{
  "corrections": [
    {
      "category": "grammar",
      "kind": "error",
      "priority": "high",
      "originalText": "...",
      "correctedText": "...",
      "explanation": "...",
      "clarificationQuestion": "...optional...",
      "confidence": "high"
    }
  ],
  "reply": { "text": "..." }
}
No markdown. No extra keys outside this shape unless necessary.
```

User message content:
```text
Conversation context:
{{recent messages}}

Learner message:
{{userMessage}}
```

### Done when
- [ ] Prompt builder output `LlmMessage[]`.
- [ ] Persona masuk prompt tapi ada batas "style only".
- [ ] Ada instruksi JSON-only.

---

## T9 — Parse + validasi minimal

**Goal:** jangan percaya output LLM mentah.

### Langkah
Buat `src/modules/tutor/validation/output.validator.ts`.

Minimal cek:
- JSON parse berhasil.
- `corrections` array.
- `reply.text` string non-empty.
- tiap correction punya field wajib.
- enum valid (`category/kind/priority/confidence`).

Contoh:
```ts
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
```

Normalisasi Sprint 1 (sederhana):
- tambahkan `id` (`crypto.randomUUID()`).
- tambahkan `priorityRank` = index+1 sesuai urutan array saat ini.
- default `clarificationQuestion` undefined.

### Done when
- [ ] JSON invalid -> `LLM_INVALID_OUTPUT`.
- [ ] Shape salah -> `OUTPUT_VALIDATION_FAILED`.
- [ ] Output valid jadi object domain-ready.

---

## T10 — Tutor engine + CLI chat

**Goal:** 1 turn end-to-end.

### Langkah
1. `src/modules/tutor/tutor.engine.ts`
   - input: session, userMessage, turnNumber.
   - build prompt.
   - call provider.
   - parse/validate.
   - bentuk `TutorTurnResult`.
2. `src/cli/chat.ts`
   - load session by id (error jika tidak ada).
   - loop REPL:
     ```ts
     import * as readline from "node:readline";
     ```
   - user ketik pesan, enter -> proses turn.
   - command keluar: `/exit`.

Contoh loop:
```ts
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q: string) => new Promise<string>((r) => rl.question(q, r));
let turnNumber = 1;
while (true) {
  const msg = (await ask("you> ")).trim();
  if (!msg || msg === "/exit") break;
  const result = await engine.processTurn({ session, userMessage: msg, turnNumber });
  renderResult(result);
  turnNumber++;
}
rl.close();
```

Render contoh:
```text
assistant> そうなんだ！学校で何をしたの？

Corrections:
1. [high][grammar][error]
   original : 昨日、学校に行く。
   corrected: 昨日、学校に行った。
   explain  : 昨日のことなので、過去形を使います。

saved: turn 1 (turnId=...)
```

### Done when
- [ ] `chat --session <id>` bisa kirim 1+ turn.
- [ ] Reply tampil.
- [ ] Semua corrections tampil.
- [ ] Turn tersimpan.

---

## T11 — Wiring + manual test

**Goal:** sprint 1 bisa demo.

### Langkah
1. Wire di `src/cli/index.ts`:
   - parse args sederhana (`--jlpt`, `--persona`, `--session`).
   - load config + open DB + init repos/services/provider.
2. Tambah `.env.example`:
   ```env
   LLM_API_KEY=your_key_here
   LLM_BASE_URL=https://api.openai.com/v1
   LLM_MODEL=gpt-4o-mini
   DB_PATH=./langtutor.db
   ```
3. Jangan commit `.env`.

### Manual test script
```bash
# 1) create session
bun run src/cli/index.ts session:create --jlpt N5

# 2) chat
bun run src/cli/index.ts chat --session <SESSION_ID>
# ketik: 昨日、学校に行く。
# ketik: /exit

# 3) cek db (opsional)
bun -e "import {Database} from 'bun:sqlite'; const db=new Database('./langtutor.db'); console.log(db.query('select count(*) as c from turns').get());"
```

### Done when
- [ ] Demo end-to-end lulus.
- [ ] Ada minimal 1 row turn dan >=0 rows corrections terkait.
- [ ] README/dev note singkat cara run ditambah (boleh di sprint doc atau README).

## Checklist akhir Sprint 1
- [ ] T1-T11 selesai.
- [ ] Tidak ada secret di git.
- [ ] Error utama tidak crash tanpa pesan.
- [ ] `docs/TUTOR_CONTRACT_DRAFT.md` tidak dilanggar.
