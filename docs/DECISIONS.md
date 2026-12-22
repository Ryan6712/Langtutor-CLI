# LangTutor — MVP Decisions (Terciptaan, Tertulis, Tertaklukkan)

> **Aturan:** Setiap perubahan ke keputusan ini harus melalui diskusi tim dan catatan di `docs/PROMPT-HISTORY/` atau issue tercatat.  
> Keputusan ini mengikat implementasi Sprint 1 sampai Sprint 4 (MVP).

---

## 1. Kontrak Data & Field Names (aktif dari Sprint 1)

| Field | Keputusan | Mengapa |
|---|---|---|
| `category` | dipakai (alias `type` dari design) | Seragam antar module; menguruhi confussion di validator. |
| `kind` | dipakai (alias `severity` dari design) | "error/suggestion/ambiguous" lebih jelas untuk boundary aturan. |
| `originalText` | dipakai | Konsisten dengan kontrak Draft. |
| `correctedText` | dipakai (nullable) | Harus distandarisasi null untuk ambiguous. |
| `priorityRank` | dipakai | Urutan visual setelah sort by priority weight. |
| `confidence` | dipakai | Estimasi model, bukan bukti keberhasilan. |

**Catatan:** Jika ada perbedaan dengan `LANGTUTOR_TECHNICAL_DESIGN.md`, `TUTOR_CONTRACT_DRAFT.md` mengaktifkan.

---

## 2. LLM Provider & Auth (Sprint 1)

| Keputusan | Detail |
|---|---|
| **Real LLM mulai Sprint 1** | BYOK via `LLM_API_KEY` env. Tidak ada mock permanent di code utama; tapi test bisa pakai fixture JSON (lihat `docs/TESTING.md`). |
| **Provider awal** | `gpt-4o-mini` (default di `LLM_MODEL` env). Bisa diganti via env, asalkan kompatibel OpenAI-chat/completions API. |
| **Timeout** | `LLM_TIMEOUT_MS=30000` (30 detik). Jika timeout -> `TutorError("LLM_TIMEOUT", ..., retryable=true). |
| ** Maks retry** | Maks 1 kali percobaan kedua (jika JSON invalid). Jika gagal 2x -> error tidak simpan. |

---

## 3. Storage & Persistence (Sprint 1-3)

| Keputusan | Detail |
|---|---|
| **SQLite awal** | `DB_PATH` env, default `./langtutor.db`. Dibuat otomatis saat pertama kali jalan (migrasi otomatis). |
| **Tabel: sessions, turns, corrections** | FK strict: `corrections.turn_id -> turns.id`, `turns.session_id -> sessions.id`. |
| **Transaksi atomik** | `saveTurnResult` insert turn + semua corrections dalam 1 `db.transaction()`. Jika gagal di tengah -> tidak ada partial save. |
| **Index** | `idx_corrections_turn_id` otomatis dibuat saat migrasi. |
| **`.db` ke `.gitignore`** | Ya, file database lokal tidak ikut commit. |

---

## 4. Persona & Policy (Sprint 1-2)

| Keputusan | Detail |
|---|---|
| **Persona default** | `"You are a friendly and supportive Japanese language conversation tutor."` (terdiode di `src/modules/session/persona.ts`). |
| **Persona override** | Bisa di-set via `--persona "teks"` saat `session:create`. Text trim, max 300 char. |
| **Persona vs policy** | **Tidak boleh** mematikan koreksi inline. Jika persona menanya "jangan pernah koreksi", sistem tetap koreksi bila ada error. Guardrail di kodenya, bukan di prompt. |
| **Persona sanitasi** | `trim()`, replace berlebihan spasi, potong 300 char. Kalau input ekstrem (termasuk prompt injection), tetap diterima sebagai data; policy sistem yang menang. |

---

## 4.5 Context Window (Sprint 2)

| Keputusan | Detail |
|---|---|
| **N=6 recent turns** | Default `CONTEXT_TURNS_LIMIT` env. Kurangi konteks yang dikirim ke LLM, tetap cukup untuk kasus dasar. |
| **Format di prompt** | Lihat `PROMPT-SPEC.md` section 1.2: `recentMessages` urutan oldest->newest. |

---

## 5. Output LLM & Validasi (Sprint 1-2)

| Keputusan | Detail |
|---|---|
| **Bukan percaya output mentah** | Selalu jalankan parse+schema+business rule di app layer. |
| **Retry max 1x** | Jika JSON invalid di run 1 -> coba ulang 1 kali dengan prompt penambah: "Return ONLY valid JSON matching the schema. No markdown." |
| **Validasi 3 lapis** | 1) JSON parse, 2) Schema/enum/type check, 3) Business rules (kind->correctedText, prioritas unik). |
| **Error codes** | `LLM_INVALID_OUTPUT`, `OUTPUT_VALIDATION_FAILED`, `LLM_TIMEOUT`. |

---

## 6. CLI & User Experience (Sprint 1-3)

| Keputusan | Detail |
|---|---|
| **Exit code** | 0 = sukses, 1 = error. CLI tidak pernah exit 0 bila ada error yang tak dicek. |
| **Debug mode** | `--debug` menampilkan: turnId, contextMessages count, latency ms, raw output truncate, validation status. |
| **Tidak secret di log** | `LLM_API_KEY` tidak pernah di-print. Error message tidak menyertai detail kredensial. |
| **Command format** | `bun run src/cli/index.ts <command> [--options]`. |
| **Help otomatis** | `help` menampilkan daftar command + short help. |

---

## 7. Testing & Evaluasi (Sprint 4)

| Keputusan | Detail |
|---|---|
| **Dataset 50 kasus** | `docs/evaluation/dataset-v1.jsonl`: 10 correct, 10 grammar, 10 vocab/particle, 10 naturalness/register, 10 ambiguity. |
| **Rubrik** | Lihat `docs/evaluation/rubric.md`: precision, false correction rate, error detection rate, ambiguity handling. |
| **Golden cases** | 8-12 kasus kritikal disimpan di `docs/evaluation/golden-cases.jsonl` untuk regression test. |
| **Evaluasi manual** | 1 kali sprint 4: angka nyata dicatat di `docs/evaluation/runs/<date>-report.md`. |
| **Bukan auto-grader penuh** | Human review kasus ambigu; angka laporan adalah "batas bawah", bukan klaim produksi. |

---

## 8. Known Limits (Saat MVP)

| Area | Batasan |
|---|---|
| **JLPT** | Guidance saja, bukan sumber otoritatif. |
| **Koreksi akurat** | LLM bisa salah; precision target >= 80% setelah dataset 50 kasus, tapi belum dijamin. |
| **Ambiguity** | Model mungkin belum pernah mengarang clarificationQuestion; dilatih manual via rubrik. |
| **Persona** | Bisa override gaya tapi tidak bisa mematikan koreksi. |
| **Voice/STT/TTS** | Belum ada; hanya text-first MVP. |
| **Multi-user** | Solo user (SQLite file lokal). |

---

## 9. Exit Gate (MVP Ready)

MVP dianggap "ready" ketika semua terpenuhi:
- [ ] `docs/CONTRACT.md` diterima sebagai source of truth.
- [ ] `docs/PROMPT-SPEC.md` digunakan sebagai template prompt.
- [ ] `docs/DEV-SETUP.md` bisa dijalankan orang baru dari nol.
- [ ] `bun test` lulus (minimal validator unit test).
- [ ] 1 turn end-to-end sukses lewat CLI (`session:create` + `chat`).
- [ ] Dataset 50 kasus + evaluasi awal tercatat (laporan di `docs/evaluation/`).
- [ ] Tidak ada API key di git/log.
- [ ] Error handling utama coverage (missing key, timeout, invalid JSON, validation fail, persistence error).

Jika gate di atas tidak terpenuhi, hentikan progres ke fitur selanjutnya dan selesaikan gate terlebih dahulu.

---

## 9. Catatan Penting (jangan lupa)

1. **Jangan pernah mengasumsikan output LMM benar berdasarkan 1 run.** Selalu validasi di app layer.
2. **Jangan commit `.env` atau file DB.** Aturan `.gitignore` sudah diset.
3. **Jangan ubah field kontrak tanpa update semua sprint task dan dokumentasi terkait.**
4. **Jika ingin bereksperimen prompt, buat versi baru di `docs/PROMPT-HISTORY/` dan catat di `DECISIONS.md`.**
5. **Priority ranking harus deterministik:** sort by `critical=0, high=1, medium=2, low=3`, lalu `priorityRank` berurutan 1,2,3... Jangan pakai random atau urutan tampilan asal.

---

**Catatan atas perubahan sebelumnya:**
- `category`/`kind` diterapkan dari `TUTOR_CONTRACT_DRAFT.md` (bukan dari `LANGTUTOR_TECHNICAL_DESIGN.md`). Ini mengakibatkan beberapa field di kode awal harus direname/align saat migrasi Sprint 1.
