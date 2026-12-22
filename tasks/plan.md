# Implementation Plan: LangTutor Sprint 1 — CLI End-to-End

Source spec: docs/sprint/sprint-01/SPRINT.md, docs/sprint/sprint-01/TASKS.md, docs/TUTOR_CONTRACT_DRAFT.md, docs/ARCHITECTURE.md

## Overview
Build the LangTutor MVP: a CLI-driven AI Japanese language tutor (Indonesian native → Japanese JLPT N5-N1). User can create a session and run 1 turn with real LLM output, stored in SQLite. The system follows contract-first design with modular monolith architecture.

## Architecture Decisions
- **CLI-first**: All interaction via command-line; web/voice planned later
- **Text-first**: Corrections and replies are text; voice pipeline future
- **Contract-driven**: `TUTOR_CONTRACT_DRAFT.md` is the source of truth for data types
- **Provider-agnostic**: LLM adapter pattern (OpenAI-compatible endpoint via env config)
- **Priority-based corrections**: critical/high/medium/low with ranking display (max 5 for web)
- **SQLite persistence**: sessions + turns + corrections tables with foreign keys

## Task List

### Phase 1: Foundation

**Task 1: CLI Setup (XS, 1 file)**
- **Description:** Create minimal CLI entry point that parses commands (`help`, `session:create`, `chat`) and routes to appropriate modules.
- **Acceptance criteria:**
  - [ ] `bun run src/cli/index.ts help` displays help text
  - [ ] `bun run src/cli/index.ts session:create --jlpt N5` runs without error
  - [ ] `bun run src/cli/index.ts chat --session <id>` starts CLI REPL loop
  - [ ] Unknown commands exit with code 1 (no long stack trace)
- **Verification:** Run each command manually; check output format
- **Dependencies:** None
- **Files likely touched:** `src/cli/index.ts`
- **Estimated scope:** XS (1 file)

**Task 2: Domain Types (S, 1 file)**
- **Description:** Define all domain types (LanguageCode, JLPTLevel, SessionStatus, CorrectionCategory, CorrectionKind, CorrectionPriority, ConfidenceLevel, SessionConfig, TutorSession, ConversationMessage, ConversationContext, TutorInput, CorrectionItem, TutorReply, TutorTurnResult) per the contract draft.
- **Acceptance criteria:**
  - [ ] `src/shared/types/domain.ts` compiles without errors (`bunx tsc --noEmit`)
  - [ ] No `any` types in the file
  - [ ] All enum values match the contract specification
  - [ ] Interface shapes match TUTOR_CONTRACT_DRAFT.md exactly
- **Verification:** Type check; import the types in a small test script
- **Dependencies:** None
- **Files likely touched:** `src/shared/types/domain.ts`
- **Estimated scope:** S (1 file)

**Task 3: Config + Error Types (S, 1-2 files)**
- **Description:** Create environment config loader (from .env) and consistent error types (TutorErrorCode, TutorError class) per the contract.
- **Acceptance criteria:**
  - [ ] `loadConfig()` reads LLM_API_KEY from env and throws clear error if missing
  - [ ] `TutorError` has `code`, `message`, and `retryable` properties
  - [ ] Error codes match the specification: SESSION_NOT_FOUND, SESSION_NOT_ACTIVE, INVALID_TUTOR_INPUT, LLM_PROVIDER_ERROR, LLM_TIMEOUT, LLM_INVALID_OUTPUT, OUTPUT_VALIDATION_FAILED, PERSISTENCE_ERROR
  - [ ] Missing LLM_API_KEY gives explicit error message
- **Verification:** Run with LLM_API_KEY unset → expect error; run with key set → config loads
- **Dependencies:** None
- **Files likely touched:** `src/shared/config/env.ts`, `src/shared/errors/tutor-error.ts`
- **Estimated scope:** S (1-2 files)

### Checkpoint: Foundation
- [ ] All tests pass (build succeeds, type checking passes)
- [ ] CLI help works
- [ ] Domain types compile without errors
- [ ] Config loads with LLM_API_KEY; errors clearly if missing

### Phase 2: Core Data Layer

**Task 4: SQLite Setup + Migration (S, 1 file)**
- **Description:** Create database initialization with `bun:sqlite`, migrate function creating sessions/turns/corrections tables with foreign keys, and .gitignore for .db file.
- **Acceptance criteria:**
  - [ ] `bun -e "import {openDb} from './src/storage/db.ts'; openDb('./langtutor.db')"` runs without error
  - [ ] Tables `sessions`, `turns`, `corrections` exist in the database
  - [ ] Foreign keys are enabled (`PRAGMA foreign_keys = ON`)
  - [ ] `.gitignore` includes `*.db`
- **Verification:** Manual DB check query; verify schema structure
- **Dependencies:** Task 2 (domain types)
- **Files likely touched:** `src/storage/db.ts`
- **Estimated scope:** S (1 file)

**Task 5: Repository Layer (S, 3 files)**
- **Description:** Create repository classes for Session, Turn, and Correction with CRUD operations. Turn+Correction repo includes `saveTurnResult()` that inserts turn and all corrections in 1 transaction.
- **Acceptance criteria:**
  - [ ] SessionRepo.create(session) inserts row into sessions table
  - [ ] SessionRepo.findById(id) returns session or null
  - [ ] Turn+Correction repo saveTurnResult(result) inserts turn + all corrections in single transaction
  - [ ] Failed transaction results in no partial save (test: force error mid-way)
- **Verification:** Insert session, query it back; insert turn with corrections, verify both exist; force error and verify atomicity
- **Dependencies:** Task 2 (domain types), Task 4 (SQLite migration)
- **Files likely touched:** `src/storage/repositories/session.repo.ts`, `src/storage/repositories/turn.repo.ts`, `src/storage/repositories/correction.repo.ts`
- **Estimated scope:** S (3 files)

### Checkpoint: Core Data Layer
- [ ] SQLite DB creates with all tables
- [ ] Repo layer can CRUD sessions
- [ ] saveTurnResult works atomically
- [ ] No partial saves on failure

### Phase 3: Session & LLM Integration

**Task 6: Session Service + Persona Resolve (S, 1 file)**
- **Description:** Create DEFAULT_TUTOR_PERSONA, resolvePersona function (use default if user persona empty), session.service.ts (create session with UUID, config fixed MVP: nativeLanguage="id", targetLanguage="ja"), and connect to CLI.
- **Acceptance criteria:**
  - [ ] Persona kosong pakai default ("You are a friendly and supportive Japanese language conversation tutor.")
  - [ ] Persona isi dipakai sebagai resolved persona
  - [ ] Session created with id, status, config (id="id", target="ja", jlpt=N5)
  - [ ] Session tersimpan di DB via repo
  - [ ] CLI command `bun run src/cli/index.ts session:create --jlpt N5 --persona "teman santai"` works
- **Output CLI contoh:** Session created, id: ..., native: id, target: ja, jlpt: N5, persona: teman santai
- **Verification:** Run CLI session creation; verify DB has the session; verify persona resolution
- **Dependencies:** Task 2 (domain types), Task 5 (repo layer)
- **Files likely touched:** `src/modules/session/persona.ts`, `src/modules/session/session.service.ts`, `src/cli/chat.ts` (partial)
- **Estimated scope:** S (1 file)

**Task 7: LLM Provider (Real, OpenAI-Compatible) (S, 1 file)**
- **Description:** Create LlmMessage, LlmRequest, LlmResponse, LlmProvider interfaces; implement OpenAI-compatible provider that POSTs to ${baseUrl}/chat/completions with proper headers, body, and timeout via AbortController. Handle HTTP errors, timeouts, and invalid output.
- **Acceptance criteria:**
  - [ ] Provider can return text from real LLM (with valid API key)
  - [ ] HTTP errors become TutorError("LLM_PROVIDER_ERROR", ...)
  - [ ] Timeout (30s) becomes TutorError("LLM_TIMEOUT", ..., true)
  - [ ] Invalid output (missing message content) becomes TutorError("LLM_INVALID_OUTPUT", ..., true)
  - [ ] API key not logged
- **Verification:** Run with valid key and prompt → get text back; run with invalid key → get error; simulate timeout → get timeout error
- **Dependencies:** Task 3 (config + error types)
- **Files likely touched:** `src/providers/llm/llm.provider.ts`, `src/providers/llm/openai-compatible.provider.ts`
- **Estimated scope:** S (1 file)

### Checkpoint: Session & LLM
- [ ] Persona resolves correctly
- [ ] Session CLI works end-to-end (create + persona)
- [ ] LLM provider returns text from real API
- [ ] Error handling: HTTP, timeout, invalid output all produce TutorError

### Phase 4: Tutor Engine & CLI Chat

**Task 8: Prompt Builder v1 (S, 1 file)**
- **Description:** Create prompt that includes: identity tutor JA, config (native=id, target=ja, jlpt level), policy (koreksi inline, kategori lengkap, bedakan error/suggestion/ambiguous), persona (resolvedPersona as style only), context recent messages, output contract JSON. Prompt must output ONLY valid JSON with the shape: { corrections[], reply }.
- **Acceptance criteria:**
  - [ ] Prompt builder output is LlmMessage[]
  - [ ] Persona enters prompt but with "style only" disclaimer
  - [ ] Ada instruksi JSON-only (no markdown, no extra keys outside shape)
  - [ ] Persona style template: {{resolvedPersona}}
- **Verification:** Read the generated prompt; verify structure matches the specification
- **Dependencies:** Task 2 (domain types), Task 6 (session service), Task 7 (LLM provider)
- **Files likely touched:** `src/modules/tutor/prompt/prompt.builder.ts`
- **Estimated scope:** S (1 file)

**Task 9: Parse + Validasi Minimal (S, 1 file)**
- **Description:** Create output validator that checks: JSON parse succeeded, corrections array, reply.text string non-empty, each correction has required fields, enum valid (category/kind/priority/confidence). Normalisasi: tambahkan id (crypto.randomUUID()), priorityRank = index+1 sesuai urutan array, default clarificationQuestion undefined.
- **Acceptance criteria:**
  - [ ] JSON invalid → LLM_INVALID_OUTPUT
  - [ ] Shape salah → OUTPUT_VALIDATION_FAILED
  - [ ] Output valid jadi object domain-ready
  - [ ] Normalisasi: id, priorityRank, clarificationQuestion terhandle
- **Verification:** Test with invalid JSON → error; test with valid JSON but wrong shape → error; test with correct JSON → domain object returned
- **Dependencies:** Task 7 (LLM provider), Task 8 (prompt builder)
- **Files likely touched:** `src/modules/tutor/validation/output.validator.ts`
- **Estimated scope:** S (1 file)

**Task 10: Tutor Engine + CLI Chat (S, 2 files)**
- **Description:** Create tutor.engine.ts that processes 1 turn: build prompt → call provider → parse/validate → bentuk TutorTurnResult. Create cli/chat.ts with REPL loop: load session by id (error jika tidak ada), user ketik pesan + enter → proses turn, command keluar: /exit.
- **Acceptance criteria:**
  - [ ] `chat --session <id>` bisa kirim 1+ turn
  - [ ] Reply tampil
  - [ ] Semua corrections tampil
  - [ ] Turn tersimpan (via repo saveTurnResult)
- **Verification:** Run `bun run src/cli/index.ts chat --session <ID>`, type a message, verify corrections + reply appear; verify turn saved in DB
- **Dependencies:** Task 8 (prompt builder), Task 9 (parse + validasi), Task 7 (LLM provider), Task 6 (session service), Task 5 (repo layer)
- **Files likely touched:** `src/modules/tutor/tutor.engine.ts`, `src/cli/chat.ts`
- **Estimated scope:** S (2 files)

### Checkpoint: Tutor Engine
- [ ] 1 turn end-to-end works (CLI chat)
- [ ] Reply displays correctly
- [ ] Corrections display correctly
- [ ] Turn saved to DB

### Phase 5: Wiring & Polish

**Task 11: Wiring + Manual Test (S, 1 file)**
- **Description:** Wire di src/cli/index.ts: parse args sederhana (--jlpt, --persona, --session), load config + open DB + init repos/services/provider. Tambah .env.example. Manual test script: create session, chat with sample message, cek DB.
- **Acceptance criteria:**
  - [ ] Demo end-to-end lulus (create session → chat → exit)
  - [ ] Ada minimal 1 row turn dan >=0 rows corrections terkait
  - [ ] README/dev note singkat cara run ditambah
  - [ ] No secret di git (cek .env not committed)
- **Verification:** Run the full manual test script from sprint doc; check DB has rows; verify .env not in git
- **Dependencies:** Task 1 (CLI), Task 3 (config), Task 4 (SQLite), Task 5 (repo), Task 6 (session), Task 7 (LLM)
- **Files likely touched:** `src/cli/index.ts`, `.env.example`
- **Estimated scope:** S (1 file)

### Checkpoint: Complete
- [ ] T1-T11 selesai
- [ ] Tidak ada secret di git
- [ ] Error utama tidak crash tanpa pesan
- [ ] docs/TUTOR_CONTRACT_DRAFT.md tidak dilanggar

## Risks and Mitigations
| Risk | Impact | Mitigation |
|------|--------|-----------|
| LLM returns non-JSON | High | Task 9 validation + retry 1x + clear error |
| SQLite migration fails | Medium | Manual test in T4; backup db before migration |
| Prompt injection / prompt injection | Medium | Task 8 strict JSON-only output contract |
| Scope creep adding web features | High | Explicit "Not Doing" list: no web/STT/TTS in Sprint 1 |
| API key leaked in code/logs | High | Task 3 security rule; Task 7 don't log apiKey |

## Open Questions
- [ ] Confirm: should T10 verification use real LLM or mock/stub for first demo?
- [ ] Priority display limit (max 5 for web) — how to handle in CLI output?
- [ ] Confirm: `priorityRank` = index+1 or should it be based on CorrectionKind?

---
*Plan generated using planning-and-task-breakdown skill. Task sizes follow S (1-5 files) guidelines. Each task has explicit acceptance criteria and verification steps per the project's quality-gate priority.*