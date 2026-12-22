# LangTutor — Testing Guide

> **Tujuan:** Bisa test fitur tanpa butuh API key nyata (Sprint 1 onward). Cocok untuk CI/local dev.

---

## 1. Mock LLM Provider (bun:test)

Buat file `src/providers/llm/mock.provider.ts` yang mengimplementasikan interface `LlmProvider`:

```ts
import { LlmMessage, LlmRequest, LlmResponse, LlmProvider } from "../llm.provider";

export class MockLlmProvider implements LlmProvider {
  async generate(req: LlmRequest): Promise<LlmResponse> {
    // Ambil user message terakhir untuk generate respons statis
    const userMsg = req.messages
      .filter((m) => m.role === "user")
      .pop()?.content?.trim() || "";

    // Respons statis berdasarkan kasus sederhana
    let corrections = [];
    let replyText = "こんにちは！";

    if (userMsg.includes("学校")) {
      corrections = [
        {
          id: "mock-1",
          category: "grammar",
          kind: "error",
          priority: "high",
          priorityRank: 1,
          originalText: userMsg,
          correctedText: "学校に行きました。",
          explanation: "正しいです。",
          clarificationQuestion: null,
          confidence: "high",
        },
      ];
      replyText = "そうなんだ！どこへ行きましたか？";
    } else if (userMsg.includes("学生")) {
      corrections = [];
      replyText = "がんばってくださいね！";
    } else {
      corrections = [
        {
          id: "mock-2",
          category: "vocabulary",
          kind: "suggestion",
          priority: "medium",
          priorityRank: 1,
          originalText: userMsg,
          correctedText: userMsg + "（丁寧語）",
          explanation: "More polite form.",
          clarificationQuestion: null,
          confidence: "medium",
        },
      ];
      replyText = "Arahannya begitu. Terus ceritakan lagi!";
    }

    return { rawText: JSON.stringify({ corrections, reply: { text: replyText } }) };
  }
}
```

### Cara pakai di `tutor.engine.ts` (inject dependensi)

```ts
// Di konstruktor engine:
this.llmProvider = llmProvider instanceof LlmProvider
  ? llmProvider
  : new (process.env.MOCK_LLM ? MockLlmProvider : OpenAICompatibleProvider)(config);
```

Jalankan test dengan mock:
```bash
MOCK_LLM=1 bun test
# atau
LLM_API_KEY=tes tapi path mock: MOCK_LLM=1 bun run src/cli/index.ts chat --session <id>
```

---

## 2. Unit Test Validator (`bun:test`)

Lihat `docs/CONTRACT.md` section 6 untuk kode error.

Buat `src/modules/tutor/validation/output.validator.test.ts`:

```ts
import { describe, expect, test } from "bun:test";
import { parseTutorOutput } from "./output.validator";

describe("parseTutorOutput", () => {
  test("rejects invalid JSON", () => {
    expect(() => parseTutorOutput("{bad")).toThrow("LLM_INVALID_OUTPUT");
  });

  test("accepts valid minimal", () => {
    const raw = JSON.stringify({
      corrections: [],
      reply: { text: "こんにちは" },
    });
    const result = parseTutorOutput(raw);
    expect(result.reply.text).toBe("こんにちは");
  });

  test("rejects error kind without correctedText", () => {
    const raw = JSON.stringify({
      corrections: [{ category: "grammar", kind: "error", priority: "high", originalText: "hi", explanation: "x", confidence: "high" }],
      reply: { text: "hi" },
    });
    expect(() => parseTutorOutput(raw)).toThrow("correctedText required when kind=error");
  });

  test("accepts ambiguous with null correctedText", () => {
    const raw = JSON.stringify({
      corrections: [{ category: "ambiguity", kind: "ambiguous", priority: "medium", originalText: "hi", correctedText: null, explanation: "?", confidence: "medium", clarificationQuestion: "Context?" }],
      reply: { text: "hi" },
    });
    const result = parseTutorOutput(raw);
    expect(result.corrections[0].correctedText).toBeNull();
    expect(result.corrections[0].clarificationQuestion).toBe("Context?");
  });
});
```

Jalankan:
```bash
bun test
```

Harus lolos 4 test di atas.

---

## 3. Integration Test Storage (Sprint 1-3)

Buat `src/storage/repositories/storage.integration.test.ts`:

```ts
import { describe, expect, test } from "bun:test";
import { openDb, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

test("save and load turn result atomik", () => {
  const dir = mkdtempSync(join(tmpdir(), "langtutor-test-"));
  const db = openDb(join(dir, "test.db"));

  // init sederhana (repos minimal)
  const { SessionRepo, TurnRepo, CorrectionRepo } = require("./repositories");

  const sessionRepo = new SessionRepo(db);
  const turnRepo = new TurnRepo(db);
  const correctionRepo = new CorrectionRepo(db);

  // 1. buat session
  const session = {
    id: "test-sess-1",
    status: "active" as const,
    createdAt: new Date().toISOString(),
    config: {
      nativeLanguage: "id",
      targetLanguage: "ja",
      jlptLevel: "N5",
      personaInput: undefined,
      resolvedPersona: "default tutor",
    },
  };
  sessionRepo.create(session);

  // 2. simpan turn result
  const result = {
    sessionId: "test-sess-1",
    turnId: "test-turn-1",
    turnNumber: 1,
    userMessage: "昨日、学校に行く。",
    corrections: [
      {
        id: "c-1",
        category: "grammar",
        kind: "error",
        priority: "high",
        priorityRank: 1,
        originalText: "昨日、学校に行く。",
        correctedText: "昨日、学校に行った。",
        explanation: "過去形",
        clarificationQuestion: null,
        confidence: "high",
      },
    ],
    reply: { text: "そうなんだ！" },
    createdAt: new Date().toISOString(),
  };

  turnRepo.saveTurnResult(result);

  // 3. load balik
  const loadedSession = sessionRepo.findById("test-sess-1");
  expect(loadedSession).not.toBeNull();
  expect(loadedSession?.config.jlptLevel).toBe("N5");

  const loadedTurn = turnRepo.findById("test-turn-1");
  expect(loadedTurn).not.toBeNull();
  expect(loadedTurn?.userMessage).toBe("昨日、学校に行く。");
  expect(loadedTurn?.corrections).toHaveLength(1);
  expect(loadedTurn?.corrections[0].correctedText).toBe("昨日、学校に行った。");

  // 4. cek tidak ada partial
  const allTurns = turnRepo.listBySession("test-sess-1");
  expect(allTurns).toHaveLength(1);
});
```

Catatan: sesuaikan import path sesuai struktur project kalian. DB path sementara pakai temp directory biarkan tidak saling interfere.

Jalankan:
```bash
bun test --test-filter "storage"
```

---

## 4. Manual Test Case (Sprint 1-4)

Skenario yang harus diuji manual (bisa diikuti di `docs/sprint/sprint-04/TASKS.md` T3):

| # | Skenario | Input | Expected Output (singkat) | Notes |
|---|---|---|---|---|
| 1 | Kalimat benar | `私は学生です。` | `corrections=[]` (atau saran wajar), reply selamat/motivasi | Pastikan model tidak salah koreksi. |
| 2 | Grammar error | `昨日、学校に行く。` | `corrections>=1`, kind=error, correctedText ada, explanation pas. | Cek tense. |
| 3 | Ambiguous | `彼女はきれいです。` (tergantung konteks) | `correctedText=null`, clarificationQuestion ada atau reply minta konteks. | Test kasus konteks sebelumnya. |
| 4 | Persona konflik | session persona: `jangan koreksi aku`, input error | Koreksi tetap muncul. | Test boundary. |
| 5 | Context | 2 turn berurutan; turn kedua pakai konteks turn 1. | recentMessages di prompt > 0. | Debug pakai `--debug`. |
| 5 | False correction | input benar tapi model salah koreksi | `OUTPUT_VALIDATION_FAILED` di app layer, error code, tidak disimpan. | Catat kasus buat fix prompt. |

---

## 5. Running All Tests (CI)

```bash
# 1) Unit + validator
bun test

# 2) Jika ada mock LLM flag
MOCK_LLM=1 bun test

# 3) Jika ingin cek coverage (opsional)
bun test --coverage
```

---

## 6. Troubleshooting Testing

| Masalah | Solusi |
|---|---|
| `Cannot find module` | Pastikan `tsconfig.json` include path benar; `module: "bun"` atau sesuaikan. |
| Test gagal soal `LLM_INVALID_OUTPUT` | Cek `parseTutorOutput` log; pastikan mentah JSONnya mencakup field wajib. |
| DB terlok saat test integration | Pakai DB temp (temp dir) per test; jangan pakai `./langtutor.db` direktif saat run test. |
| Mock provider respons tidak pas | Cek `rawText` JSON structure di test case cocok dengan `CONTRACT.md` section 3. |

