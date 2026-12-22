# Sprint 1 Task List

## Phase 1: Foundation

- [ ] **Task 1: CLI Setup** — Create minimal CLI entry point with help, session:create, chat commands
  - *Dependencies:* None
  - *Files:* `src/cli/index.ts`
  - *Verification:* `bun run src/cli/index.ts help` displays help; `session:create` runs without error

- [ ] **Task 2: Domain Types** — Define all domain types (LanguageCode, JLPTLevel, SessionStatus, CorrectionCategory, CorrectionKind, CorrectionPriority, ConfidenceLevel, SessionConfig, TutorSession, ConversationMessage, ConversationContext, TutorInput, CorrectionItem, TutorReply, TutorTurnResult)
  - *Dependencies:* None
  - *Files:* `src/shared/types/domain.ts`
  - *Verification:* `bunx tsc --noEmit` passes; no `any` types

- [ ] **Task 3: Config + Error Types** — Create env config loader and TutorError class
  - *Dependencies:* None
  - *Files:* `src/shared/config/env.ts`, `src/shared/errors/tutor-error.ts`
  - *Verification:* Run without LLM_API_KEY → error; with key → config loads

## Checkpoint: Foundation
- [ ] CLI help works
- [ ] Domain types compile without errors
- [ ] Config loads with LLM_API_KEY; errors clearly if missing

## Phase 2: Core Data Layer

- [ ] **Task 4: SQLite Setup + Migration** — DB initialization with sessions/turns/corrections tables
  - *Dependencies:* Task 2 (domain types)
  - *Files:* `src/storage/db.ts`
  - *Verification:* DB creates with all tables; foreign keys enabled

- [ ] **Task 5: Repository Layer** — Session, Turn, Correction repos with CRUD and atomic saveTurnResult
  - *Dependencies:* Task 2 (domain types), Task 4 (SQLite migration)
  - *Files:* `src/storage/repositories/session.repo.ts`, `src/storage/repositories/turn.repo.ts`, `src/storage/repositories/correction.repo.ts`
  - *Verification:* Insert/query session; insert turn+corrections atomically; force error → no partial save

## Checkpoint: Core Data Layer
- [ ] SQLite DB creates with all tables
- [ ] Repo layer can CRUD sessions
- [ ] saveTurnResult works atomically

## Phase 3: Session & LLM Integration

- [ ] **Task 6: Session Service + Persona Resolve** — DEFAULT_PERSONA, resolvePersona, session creation, CLI connection
  - *Dependencies:* Task 2 (domain types), Task 5 (repo layer)
  - *Files:* `src/modules/session/persona.ts`, `src/modules/session/session.service.ts`
  - *Verification:* Persona empty → default; persona filled → used; CLI session:create works

- [ ] **Task 7: LLM Provider (Real, OpenAI-Compatible)** — Provider adapter with POST, headers, body, timeout, error handling
  - *Dependencies:* Task 3 (config + error types)
  - *Files:* `src/providers/llm/llm.provider.ts`, `src/providers/llm/openai-compatible.provider.ts`
  - *Verification:* Valid key+prompt → text back; invalid key → error; timeout → error; invalid output → error

## Checkpoint: Session & LLM
- [ ] Persona resolves correctly
- [ ] Session CLI works end-to-end (create + persona)
- [ ] LLM provider returns text from real API
- [ ] Error handling: HTTP, timeout, invalid output all produce TutorError

## Phase 4: Tutor Engine & CLI Chat

- [ ] **Task 8: Prompt Builder v1** — Prompt with identity, config, policy, persona, context, JSON-only output contract
  - *Dependencies:* Task 2 (domain types), Task 6 (session service), Task 7 (LLM provider)
  - *Files:* `src/modules/tutor/prompt/prompt.builder.ts`
  - *Verification:* Prompt output is LlmMessage[]; persona "style only"; JSON-only instructions

- [ ] **Task 9: Parse + Validasi Minimal** — JSON validator: parse, corrections array, reply.text, enum valid, normalisasi id/priorityRank
  - *Dependencies:* Task 7 (LLM provider), Task 8 (prompt builder)
  - *Files:* `src/modules/tutor/validation/output.validator.ts`
  - *Verification:* Invalid JSON → error; wrong shape → error; valid JSON → domain object

- [ ] **Task 10: Tutor Engine + CLI Chat** — Engine: build prompt → call provider → parse/validate → TutorTurnResult. CLI: REPL loop, load session, /exit command.
  - *Dependencies:* Task 8 (prompt builder), Task 9 (parse+validasi), Task 7 (LLM provider), Task 6 (session service), Task 5 (repo layer)
  - *Files:* `src/modules/tutor/tutor.engine.ts`, `src/cli/chat.ts`
  - *Verification:* `chat --session <id>` sends 1+ turn; reply displays; corrections display; turn saved to DB

## Checkpoint: Tutor Engine
- [ ] 1 turn end-to-end works (CLI chat)
- [ ] Reply displays correctly
- [ ] Corrections display correctly
- [ ] Turn saved to DB

## Phase 5: Wiring & Polish

- [ ] **Task 11: Wiring + Manual Test** — Wire cli/index.ts args, load config+DB+init providers; .env.example; manual test script
  - *Dependencies:* Task 1 (CLI), Task 3 (config), Task 4 (SQLite), Task 5 (repo), Task 6 (session), Task 7 (LLM)
  - *Files:* `src/cli/index.ts`, `.env.example`
  - *Verification:* Full manual test script lulus; DB has rows; .env not in git

---
*Task list follows planning-and-task-breakdown conventions: each task has acceptance criteria, verification steps, and is sized S (1-5 files). Checkpoints after major phases.*