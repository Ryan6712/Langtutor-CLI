# LangTutor — Architecture

> **Status:** Draft v0.1  
> **Tanggal:** 2026-12-21  
> **Scope:** MVP text-first (CLI + Language Tutor Engine)  
> **Sumber:** `docs/LANGTUTOR_TECHNICAL_DESIGN.md`, `docs/TUTOR_CONTRACT_DRAFT.md`, `docs/PRODUCT_DOCUMENTATION.md`, `docs/sprint/README.md`

Dokumen ini mendefinisikan arsitektur target MVP dan batasnya. Kontrak data detail ada di `TUTOR_CONTRACT_DRAFT.md`.

## 1. Tujuan Arsitektur

- Jaga **kualitas koreksi** sebagai inti (analisis + validasi, bukan chat wrapper).
- Pisahkan domain logic dari provider/framework/UI.
- Dukung CLI sekarang; web/voice nanti tanpa ubah kontrak domain.
- Aman-by-default: input/LLM output/persona = tidak tepercaya.

## 2. Konteks Sistem

```mermaid
flowchart LR
    U[Learner / Dev] --> CLI[CLI Client]
    CLI --> APP[LangTutor Core]
    APP --> DB[(SQLite)]
    APP --> LLM[LLM Provider API\nBYOK]
    APP -. future .-> WEB[Web/PWA]
    APP -. future .-> STT[STT Runtime]
    APP -. future .-> TTS[TTS Runtime]
```

**Sekarang (MVP):** CLI -> Core -> SQLite + real LLM API.  
**Nanti:** Web/PWA, voice pipeline, knowledge tools (allowlist).

## 3. Prinsip

| Prinsip | Implikasi |
|---|---|
| Text-first | Engine menerima teks; STT/TTS adapter di luar domain. |
| Modular monolith | Satu proses Bun/TS, modul batas jelas; no microservice. |
| Contract-first | `TutorInput` / `TutorTurnResult` / `CorrectionItem` jadi pusat. |
| Untrusted boundaries | Validate user input, persona, LLM JSON, tool result (future). |
| Analyze all, display by policy | Engine simpan semua koreksi; UI boleh batasi tampilan. |
| Persona != policy | Persona ubah gaya; core correction/safety/output contract tetap. |
| Provider-agnostic | LLM via interface; API/local bisa diganti. |

## 4. Gaya Arsitektur

**Modular monolith (Bun + TypeScript).**

```text
src/
  cli/                    # command/REPL, rendering, debug output
  modules/
    session/              # create/load session, persona resolve
    tutor/                # orchestrasi turn
      correction/         # policy, rank, normalize
      persona/            # sanitize/boundary persona
      prompt/             # prompt builder + templates
      validation/         # schema + business rules
    history/              # query turns/corrections
  providers/
    llm/                  # llm.provider.ts + adapters
  storage/
    db.ts                 # SQLite connection/migration
    repositories/         # session/turn/correction repo
  shared/
    types/                # domain contracts
    errors/               # TutorErrorCode mapping
    config/               # env/config loader (no key persist)
```

Catatan: struktur target; repo saat ini masih skeleton (`src/index.ts` Elysia).

## 5. Komponen

| Komponen | Tanggung jawab | Tidak boleh |
|---|---|---|
| CLI | Parse command, tampilkan hasil/debug, baca input user | Logic koreksi/domain |
| Session Service | Buat/load session, set default/override persona, status | Panggil LLM langsung |
| Tutor Engine | Orkestrasi 1 turn end-to-end | Akses DB detail/HTTP provider langsung |
| Persona Resolver | `resolvePersona(input?)` deterministik; sanitasi batas | Override core policy |
| Prompt Builder | Susun prompt: identity+config+policy+persona+context+output contract | Sebar prompt logic |
| LLM Provider | Kirim request ke model, return raw output + metadata | Validasi bisnis/simpan data |
| Output Validator | Parse JSON, validasi schema+business rules, normalisasi rank/confidence | Mutasi policy produk |
| Correction Normalizer/Ranker | Pastikan `priorityRank` unik/stabil | Drop temuan valid |
| Storage/Repos | CRUD session/turn/correction, transaksi atomik | Keputusan tutor |
| History Service | Ambil session/turn/corrections by `turnId` | Analisis ulang via LLM |

## 6. Alur Utama (1 Turn)

```mermaid
sequenceDiagram
    participant U as User
    participant CLI
    participant SS as Session Service
    participant TE as Tutor Engine
    participant PB as Prompt Builder
    participant LLM as LLM Provider
    participant V as Validator/Normalizer
    participant DB as SQLite

    U->>CLI: message
    CLI->>SS: load active session + config
    SS->>DB: read session/config
    DB-->>SS: session snapshot
    CLI->>TE: TutorInput(sessionId,turnId,turnNumber,userMessage,context)
    TE->>PB: build(config,resolvedPersona,context,input)
    PB-->>TE: prompt/messages
    TE->>LLM: generate(prompt)
    LLM-->>TE: raw JSON
    TE->>V: parse + validate + normalize
    V-->>TE: TutorTurnResult (validated)
    TE->>DB: tx insert turn + all corrections
    DB-->>TE: ok
    TE-->>CLI: TutorTurnResult
    CLI-->>U: reply + corrections + save status
```

Aturan: gagal parse/validate/persist => **tidak ada partial valid save**.

## 7. Kontrak Domain (ringkas)

```ts
type CorrectionKind = "error" | "suggestion" | "ambiguous";
type CorrectionCategory = "grammar"|"vocabulary"|"spelling"|"word_order"|"particle"|"naturalness"|"register"|"ambiguity";
```

Inti:
- `TutorInput`: `sessionId, turnId, turnNumber, userMessage, context`.
- `TutorTurnResult`: `sessionId, turnId, turnNumber, userMessage, corrections[], reply, createdAt`.
- `CorrectionItem`: `id, category, kind, priority, originalText, correctedText, explanation, clarificationQuestion?, confidence, priorityRank`.

Aturan bisnis:
- `error` => `correctedText` wajib.
- `suggestion` => `correctedText` wajib (alternatif).
- `ambiguous` => `correctedText=null`; `clarificationQuestion` bila perlu.
- `priorityRank` unik per turn, mulai 1.
- Semua correction valid disimpan; top-5 hanya view layer (future web).

## 8. Validasi & Error

Pipeline validasi:
1. Parse JSON.
2. Schema/enum/type check.
3. Business rule check (kind/category/text/rank).
4. Normalisasi (rank/confidence) bila perlu.
5. Persist transaksi.

Error domain stabil:

| Code | Arti | Retryable |
|---|---|---|
| `SESSION_NOT_FOUND` | session tidak ada | no |
| `SESSION_NOT_ACTIVE` | session bukan aktif | no |
| `INVALID_TUTOR_INPUT` | input kosong/invalid | no |
| `LLM_PROVIDER_ERROR` | provider gagal | maybe |
| `LLM_TIMEOUT` | timeout | yes |
| `LLM_INVALID_OUTPUT` | JSON/shape rusak | maybe (1x) |
| `OUTPUT_VALIDATION_FAILED` | rule bisnis gagal | maybe (1x) |
| `PERSISTENCE_ERROR` | DB gagal | maybe |

CLI tampilkan pesan aman; debug detail hanya mode dev.

## 9. Data/Storage (SQLite)

```mermaid
erDiagram
    SESSION ||--o{ TURN : has
    TURN ||--o{ CORRECTION : has

    SESSION {
      text id PK
      text status
      text native_language
      text target_language
      text jlpt_level
      text persona_input
      text resolved_persona
      text created_at
    }
    TURN {
      text id PK
      text session_id FK
      int turn_number
      text user_message
      text tutor_reply
      text created_at
    }
    CORRECTION {
      text id PK
      text turn_id FK
      text category
      text kind
      text priority
      text original_text
      text corrected_text
      text explanation
      text clarification_question
      text confidence
      int priority_rank
    }
```

Constraint/index minimum:
- `UNIQUE(session_id, turn_number)`
- index `corrections(turn_id)`
- FK `turns.session_id -> sessions.id`, `corrections.turn_id -> turns.id`
- insert turn+corrections dalam 1 transaksi.

## 10. Konfigurasi & Security

- API key: env only (`LLM_API_KEY` dll), tidak DB/log/commit.
- Persona: user input disanitasi (panjang/whitespace), diperlakukan data, bukan system instruction.
- Prompt composition: core identity/policy/output contract di system layer; persona hanya style block.
- Logs: boleh latency/status/id; jangan secrets/raw sensitive config.
- Future tools: allowlist, arg validation, timeout, no shell bebas.

## 11. Observability (dev)

- Log per turn: `sessionId`, `turnId`, latency LLM, latency total, validasi status, error code.
- Debug mode CLI: prompt final, raw LLM output, parsed output, validation result.
- Simpan versi model/prompt di report evaluasi (Sprint 4).

## 12. Deployment/Runtime

**MVP:** single local process (Bun) + SQLite file + external LLM API.  
**Future:** backend service + web client; STT/TTS/local LLM
 sebagai sidecar proses terpisah bila perlu.

Tidak ada: queue, service discovery, microservice, multi-tenant infra.

## 13. Keputusan & Open Questions

Keputusan terkunci:
- CLI-first, 2 minggu/sprint, real LLM Sprint 1, SQLite awal, Bun+TS.
- Correction inline, semua temuan disimpan, priority-based.

Open (arsitektur-impacting):
- Provider/model pertama (OpenAI-compatible/Gemini/Anthropic).
- ID format (ULID/UUID).
- Retry policy final (1x mana saja).
- Context window N recent messages.
- Penjelasan koreksi: JA-only atau fallback ID.
- Confidence/priority: model-only vs normalisasi backend.

## 14. Traceability

| Kebutuhan | Lokasi arsitektur |
|---|---|
| US-1 session + persona | Session Service, Session table |
| US-2 1 turn end-to-end | Tutor Engine flow, CLI |
| US-3 error/suggestion/ambiguity | Validator + domain types |
| US-4 priority/ranking | Normalizer/Ranker |
| US-5 persona boundary | Persona Resolver + Prompt Builder |
| US-6 no trust LLM output | Validator + error mapping |
| US-7 simpan semua koreksi | SQLite tx + corrections table |
