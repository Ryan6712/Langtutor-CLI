# LangTutor — Contract (Ringkas, 1 Halaman)

> **Source of truth aktif:** `docs/TUTOR_CONTRACT_DRAFT.md`.  
> Kontrak ini adalah referensi cepat untuk dev; jika ada perbedaan, kontrak terlengkap mengaktifkan.

---

## 1. Tipe data utama

```ts
export type LanguageCode = "id" | "ja" | "en";

export type JLPTLevel = "N5" | "N4" | "N3" | "N2" | "N1";

export type SessionStatus = "active" | "completed" | "archived";

export type CorrectionCategory =
  | "grammar"
  | "vocabulary"
  | "spelling"
  | "word_order"
  | "particle"
  | "naturalness"
  | "register"
  | "ambiguity";

export type CorrectionKind = "error" | "suggestion" | "ambiguous";

export type CorrectionPriority = "critical" | "high" | "medium" | "low";

export type ConfidenceLevel = "low" | "medium" | "high";
```

---

## 2. kontrak input (TutorInput)

```ts
export interface TutorInput {
  sessionId: string;        // UUID/ULID, created by app
  turnId: string;           // UUID/ULID, unik per turn
  turnNumber: number;       // 1, 2, 3... per session
  userMessage: string;      // pesan user, tidak boleh kosong
  context: ConversationContext;
}

export interface ConversationContext {
  recentMessages: ConversationMessage[];
  summary?: string;
}

export interface ConversationMessage {
  role: "user" | "assistant";
  content: string;
}
```

**Catatan:**
- `sessionId` dan `turnId` dibuat aplikasi, **bukan** LLM.
- `context` opsional; kalau ada, ambil recent messages (default N=6 dari DB).
- `userMessage` bersih: trim, validasi non-empty di app layer.

---

## 3. kontrak output (TutorTurnResult)

```ts
export interface TutorTurnResult {
  sessionId: string;
  turnId: string;
  turnNumber: number;
  userMessage: string;
  corrections: CorrectionItem[];
  reply: TutorReply;
  createdAt: string;        // ISO 8601
}

export interface CorrectionItem {
  id: string;               // UUID/ULID, dibuat app
  category: CorrectionCategory;
  kind: CorrectionKind;     // error | suggestion | ambiguous
  priority: CorrectionPriority; // critical | high | medium | low
  priorityRank: number;     // unik per turn, mulai 1
  originalText: string;     // teks user asli (tidak boleh kosong)
  correctedText: string | null; // null = ambiguous / belum dipastikan
  explanation: string;      // bahasa target, kompleksitas JLPT level
  clarificationQuestion?: string; // hanya untuk kind=ambiguous, boleh undefined
  confidence: ConfidenceLevel; // estimasi model, bukan bukti keluarannya
}

export interface TutorReply {
  text: string;             // balasan tutor, bahasa target, 2-3 kalimat
}
```

**Aturan bisnis (wajib):**

| kind | correctedText | explanation | clarificationQuestion |
|---|---|---|---|
| `error` | **wajib** berisi koreksi | bebas, butulahjelas kalimatnya | undefined |
| `suggestion` | **wajib** berisi alternatif | harus menyebut "saran/alternatif", bukan kesalahan mutlak | undefined |
| `ambiguous` | **harus** `null` | boleh ada penjelasan konteks | **harus** ada jika ada pertanyaan klarifikasi |

**Catatan lain:**
- `priorityRank` harus unik per turn, biasanya 1, 2, 3... sesuai urutan setelah sorting by priority weight.
- `confidence` adalah estimasi model (`low`/`medium`/`high`), **bukan** bukti bahwa koreksi pasti benar.
- `correctedText` boleh null hanya untuk `kind=ambiguous`. Bagi `error` dan `suggestion`, field wajib isi string.

---

## 4. contoh payload JSON valid

```json
{
  "corrections": [
    {
      "id": "c1",
      "category": "grammar",
      "kind": "error",
      "priority": "high",
      "priorityRank": 1,
      "originalText": "昨日、学校に行く。",
      "correctedText": "昨日、学校に行った。",
      "explanation": "昨日のことなので、過去形を使います。",
      "clarificationQuestion": null,
      "confidence": "high"
    }
  ],
  "reply": { "text": "そうなんだ！学校で何をしたの？" }
}
```

---

## 5. contoh payload JSON invalid (error codes)

| Kasus | Error code | Pesan |
|---|---|---|
| JSON parse gagal | `LLM_INVALID_OUTPUT` | "LLM returned invalid JSON" |
| `corrections` array kosong tapi `reply.text` ada | `OUTPUT_VALIDATION_FAILED` | "corrections array required when reply present" |
| `kind=error` tapi `correctedText` kosong/null | `OUTPUT_VALIDATION_FAILED` | "correctedText required when kind=error" |
| `kind=suggestion` tapi `correctedText` kosong/null | `OUTPUT_VALIDATION_FAILED` | "correctedText required when kind=suggestion" |
| `kind=ambiguous` tapi `correctedText` bukan null | `OUTPUT_VALIDATION_FAILED` | "correctedText must be null when kind=ambiguous" |
| `category` bukan enum valid | `OUTPUT_VALIDATION_FAILED` | '"grammar" is not one of [...]' |
| `priorityRank` duplikat dalam 1 turn | `OUTPUT_VALIDATION_FAILED` | "priorityRank must be unique per turn" |
| `confidence` bukan `low`/`medium`/`high` | `OUTPUT_VALIDATION_FAILED` | '"low" is not one of [...]' |

---

## 6. error domain (TutorError)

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

**Kewajiban error handling di CLI:**
- Tampilkan `[CODE] message` (bukan stack trace).
- Jika `retryable=true`, tambahkan hint "(retryable)".
- Tidak ada `console.error` stack trace di mode normal.

---

## 7. keputusan MVP terkinci (sebelum prompt tuning)

| Area | Keputusan |
|---|---|
| Format ID | UUID/ULID (sama di session + turn + correction) |
| Provider | Real LLM dari Sprint 1 (BYOK via env) |
| Retry policy | Maks 1 kali gagal JSON; lalu error |
| Context window | `N=6` recent turns (configurable `CONTEXT_TURNS_LIMIT` env) |
| Korreksi max | Tidak dibatasi di engine; top-N hanya view layer |
| Persona | Bisa override default, tapi tidak boleh mematikan koreksi inti |
| Validation | Parse + schema + business rules (3 lapis) |
| Exit code CLI | 0 = ok, 1 = error (bisa dicek `echo $?`) |
| Log redaction | Jangan pernah print `LLM_API_KEY`, Authorization header, atau `correctedText` yang berisi data sensitif |

---

## 8. batasan & catatan

- **LLM non-deterministik:** output bisa berbeda tiap run. Validasi di aplikasi layer, bukan berdasarkan "hasil 1 run saja".
- **JLPT guidance:** bukan sumber otoritatif; gunakan sebagai pedoman kompleksitas penjelasan, jangan klaim "kata ini pasti level N".
- **Persona vs policy:** persona hanya ubah gaya (tone/formalitas/humor); tidak boleh mengubah aturan koreksi, output contract, atau safety.
- **Persist before presentation:** semua correction disimpan di DB; view layer (CLI/web) boleh filter top-5, tapi jangan hapus/splice data di DB.
- **CLI error handling:** kalau `LLM_API_KEY` missing → error keluar code `SESSION_NOT_FOUND`/`INVALID_TUTOR_INPUT` dengan pesan "LLM API key tidak terkonfigurasi, lihat .env".
