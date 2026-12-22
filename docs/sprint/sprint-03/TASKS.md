# Sprint 3 — Tasks (Junior Dev Guide)

Kerjakan urut. Sprint ini bikin produk bisa dipakai ulang dan lebih aman.

## T1 — Query history di repository

**Goal:** data bisa dibaca balik.

### Langkah
Tambah method:

`SessionRepo`
```ts
list(): TutorSession[] {
  const rows = this.db.query(
    `SELECT * FROM sessions ORDER BY created_at DESC`
  ).all() as any[];
  return rows.map(mapSessionRow);
}
```

`TurnRepo`
```ts
listBySession(sessionId: string): TurnRow[] {
  return this.db.query(
    `SELECT * FROM turns WHERE session_id = ? ORDER BY turn_number ASC`
  ).all(sessionId) as TurnRow[];
}

findById(turnId: string): TurnRow | null {
  return this.db.query(`SELECT * FROM turns WHERE id = ?`).get(turnId) as TurnRow | null;
}
```

`CorrectionRepo`
```ts
listByTurnId(turnId: string): CorrectionRow[] {
  return this.db.query(
    `SELECT * FROM corrections WHERE turn_id = ? ORDER BY priority_rank ASC`
  ).all(turnId) as CorrectionRow[];
}
```

### Done when
- [ ] Bisa ambil semua session.
- [ ] Bisa ambil turns per session.
- [ ] Bisa ambil corrections per turn terurut `priority_rank`.

---

## T2 — CLI history commands

**Goal:** user bisa inspeksi tanpa buka DB manual.

### Langkah
Tambah command di `src/cli/index.ts`:

- `session:list`
- `session:show --session <id>`
- `turn:show --turn <id>`

Contoh output `session:list`:
```text
Sessions:
- 8f2...  N5  active  2026-12-21T...  persona="default"
- a13...  N4  active  2026-12-22T...  persona="teman santai"
```

Contoh output `session:show --session 8f2...`:
```text
Session 8f2...
lang: id -> ja
jlpt: N5
persona: ...

Turns:
1. [t1...] 昨日、学校に行く。 -> そうなんだ！...
2. [t2...] ...
```

Contoh output `turn:show --turn t1...`:
```text
Turn t1... (session 8f2..., #1)
User: 昨日、学校に行く。
Reply: そうなんだ！学校で何をしたの？

Corrections:
1. [high][grammar][error] 昨日、学校に行く。 => 昨日、学校に行った。
   explanation: ...
```

### Done when
- [ ] 3 command jalan.
- [ ] `turn:show` menampilkan semua koreksi (bukan top 5).
- [ ] ID tidak ditemukan => error `SESSION_NOT_FOUND` / pesan jelas.

---

## T3 — Atomic save + failure test manual

**Goal:** tidak ada turn setengah tersimpan.

### Langkah
Pastikan `saveTurnResult` pakai transaksi (sudah dari Sprint 1). Tambah test manual:

1. Buat fungsi sementara/test yang sengaja gagal di correction ke-2.
2. Jalankan.
3. Query DB: turn baru tidak boleh ada.

Contoh simulasi:
```ts
const tx = db.transaction(() => {
  insertTurn.run(...);
  insertCorrection.run(...); // ok
  throw new Error("boom");
  insertCorrection.run(...); // never
});
try { tx(); } catch {}
```

Cek:
```bash
bun -e "import {Database} from 'bun:sqlite'; const db=new Database('./langtutor.db'); console.log(db.query('select count(*) from turns').get());"
```

### Done when
- [ ] Gagal tengah transaksi tidak bikin partial row.
- [ ] Kode transaksi tetap sederhana.

---

## T4 — Error UX rapi

**Goal:** error mudah dipahami junior/dev/user.

### Langkah
Buat `src/shared/errors/format.ts`:
```ts
import { TutorError } from "./tutor-error";

export function formatError(err: unknown): string {
  if (err instanceof TutorError) {
    return `[${err.code}] ${err.message}${err.retryable ? " (retryable)" : ""}`;
  }
  if (err instanceof Error) return `[UNEXPECTED] ${err.message}`;
  return "[UNEXPECTED] Unknown error";
}
```

Di CLI:
```ts
main().catch((err) => {
  console.error(formatError(err));
  if (process.env.DEBUG === "1" && err instanceof Error) console.error(err.stack);
  process.exit(1);
});
```

Tambahkan hint khusus:
- `LLM_TIMEOUT`: "Cek koneksi / coba lagi / naikkan timeout."
- `SESSION_NOT_FOUND`: "Jalankan session:list."
- missing API key: "Set LLM_API_KEY di .env".

### Done when
- [ ] Tidak ada stack trace default.
- [ ] Ada kode error.
- [ ] Hint muncul untuk error umum.

---

## T5 — Config loader + .env example

**Goal:** setup lokal gampang.

### Langkah
1. Pastikan `.env.example` lengkap:
   ```env
   # Required
   LLM_API_KEY=your_key_here

   # Optional
   LLM_BASE_URL=https://api.openai.com/v1
   LLM_MODEL=gpt-4o-mini
   DB_PATH=./langtutor.db
   CONTEXT_TURNS_LIMIT=6
   LLM_TIMEOUT_MS=30000
   DEBUG=0
   ```
2. Tambah `.env` ke `.gitignore`.
3. Update `loadConfig()` untuk field opsional baru.
4. README singkat section "Run CLI" (minimal).

### Done when
- [ ] Dev baru bisa setup dari `.env.example`.
- [ ] Config invalid ditolak dengan pesan jelas.

---

## T6 — Unit test validator

**Goal:** rule kontrak terkunci.

### Langkah
Buat `src/modules/tutor/validation/output.validator.test.ts` (bun test).

Contoh:
```ts
import { describe, expect, test } from "bun:test";
import { parseTutorOutput } from "./output.validator";

describe("parseTutorOutput", () => {
  test("rejects invalid json", () => {
    expect(() => parseTutorOutput("{bad")).toThrow();
  });

  test("rejects missing reply.text", () => {
    const raw = JSON.stringify({ corrections: [], reply: {} });
    expect(() => parseTutorOutput(raw)).toThrow("reply.text");
  });

  test("accepts valid minimal output", () => {
    const raw = JSON.stringify({
      corrections: [],
      reply: { text: "こんにちは！元気ですか？" }
    });
    expect(parseTutorOutput(raw).reply.text).toBe("こんにちは！元気ですか？");
  });
});
```

Tambah test business rule:
- error tanpa correctedText -> fail.
- ambiguous dengan correctedText non-null -> fail.
- suggestion dengan correctedText -> pass.

### Run
```bash
bun test
```

### Done when
- [ ] Test validator lulus.
- [ ] Minimal 6 kasus.

---

## T7 — Integration test storage

**Goal:** SQLite flow aman.

### Langkah
Buat `src/storage/repositories/storage.integration.test.ts`.

Pakai DB temp:
```ts
import { describe, expect, test } from "bun:test";
import { openDb } from "../db";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("save and load turn result", () => {
  const dir = mkdtempSync(join(tmpdir(), "langtutor-"));
  const db = openDb(join(dir, "test.db"));
  // init repos, insert session, insert turn result, assert rows
});
```

Kasus:
- insert session -> findById ketemu.
- saveTurnResult -> turn count + correction count sesuai.
- transaction rollback saat error -> count tidak berubah.

### Done when
- [ ] Test storage lulus.
- [ ] Test pakai DB temp (tidak ganggu `langtutor.db` dev).

---

## T8 — Wiring command + help update

**Goal:** command baru terdokumentasi.

### Langkah
Update help:
```text
Commands:
  session:create --jlpt N5 [--persona "..."]
  session:list
  session:show --session <id>
  chat --session <id> [--debug]
  turn:show --turn <id>
  help
```

Pastikan parser arg mendukung:
- `--session <id>`
- `--turn <id>`
- `--jlpt <N5..N1>`
- `--persona "<text>"`

### Done when
- [ ] Help sesuai fitur nyata.
- [ ] Semua command baru bisa dipanggil.

## Checklist akhir Sprint 3
- [ ] T1-T8 selesai.
- [ ] `bun test` lulus.
- [ ] History bisa dipakai demo.
- [ ] No partial save.
- [ ] No secret leak.
