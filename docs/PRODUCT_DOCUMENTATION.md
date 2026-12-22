# LangTutor — Dokumentasi Produk (PM)

> **Status:** Draft v0.1  
> **Tanggal:** 2026-12-21  
> **Pemilik:** Product (solo)  
> **Sumber teknis:** `docs/LANGTUTOR_TECHNICAL_DESIGN.md`, `docs/TUTOR_CONTRACT_DRAFT.md`  
> **Tahap:** Text-first Language Tutor Engine (CLI)

Dokumen ini merangkum konteks produk, masalah, scope, kebutuhan, dan kriteria penerimaan untuk LangTutor MVP. Detail kontrak data/arsitektur tetap di dokumen teknis; dokumen ini jadi acuan produk & delivery.

---

## 1. Ringkasan Produk

LangTutor = tutor bahasa AI berbasis percakapan. Nilai inti: **analisis bahasa + koreksi yang bisa dipercaya**, bukan sekadar chat natural.

MVP: **Language Tutor Engine text-first via CLI**.
- User kirim pesan teks (bahasa target).
- Engine analisis konteks session.
- Engine kembalikan koreksi terstruktur + balasan tutor.
- Semua temuan koreksi disimpan per turn.

Voice (STT/TTS), web/PWA, correction notes UI menyusul setelah engine stabil.

## 2. Problem Statement

### Masalah
Pembelajar bahasa butuh latihan percakapan dengan feedback koreksi yang cepat, spesifik, dan kontekstual. Tutor manusia mahal/tidak selalu tersedia; chatbot umum sering:
- melewatkan error penting,
- mengoreksi hal yang sebenarnya valid (false correction),
- tidak membedakan error vs saran gaya (naturalness/register),
- menebak saat kalimat ambigu tanpa minta konteks,
- tidak konsisten dengan level pembelajar.

### Dampak ke user
- Salah paham soal “benar/salah” -> fossilized error.
- Feedback tidak sesuai level -> terlalu sulit/mudah, motivasi turun.
- Tidak ada riwayat koreksi terstruktur -> sulit lihat pola kesalahan.

### Dampak ke proyek/bisnis (personal demo)
- Tanpa engine koreksi yang tervalidasi, fitur voice/UI hanya jadi wrapper chat.
- Kualitas koreksi = kriteria utama apakah demo layak dipakai/dipamerkan.

### Kenapa sekarang
- LLM API/local membuat prototipe tutor feasible untuk solo dev.
- Scope text-first memungkinkan evaluasi kualitas sebelum investasi voice pipeline.

## 3. Target User & Persona

### Target user (awal)
| Segmen | Deskripsi | Kebutuhan utama |
|---|---|---|
| Primary | Pembelajar Jepang level JLPT N5-N3 (native ID) yang ingin latihan chat harian | Koreksi jelas, penjelasan sesuai level, balasan natural singkat |
| Secondary | Pembelajar JLPT N2-N1 | Koreksi nuansa/register/naturalness, penjelasan tetap presisi |
| Secondary (demo) | Teman/dosen yang menilai proyek | Alur CLI jelas, output terstruktur, bukti evaluasi |

### Assumption persona (perlu validasi)
- Bisa baca hiragana/katakana dasar (N5) sampai kanji umum sesuai level.
- Nyaman baca penjelasan bahasa Jepang sederhana; fallback bahasa Indonesia jadi open question.
- Sesi latihan singkat (5-15 turn), fokus percakapan sehari-hari.

### Persona tutor (produk)
Persona ditentukan user saat buat session (per-session, immutable selama session).
- Default: tutor Jepang ramah & suportif (diset di code).
- Contoh custom: teman santai/roasting ringan, guru sabar detail, tutor tegas langsung.
- Batas: persona hanya ubah gaya komunikasi; **tidak boleh** mematikan koreksi, mengubah output contract, atau override aturan inti.

## 4. Goals & Success Metrics

### Product goals
1. User bisa latihan percakapan JA dengan feedback koreksi setiap turn.
2. Koreksi akurat, minim false correction, paham ambiguity.
3. Output engine konsisten (schema-valid) dan bisa dipakai CLI sekarang / web nanti.
4. Semua koreksi tersimpan untuk inspeksi & future “Cek Koreksi”.

### Success metrics (MVP)

| Metric | Baseline | Target v1 | Cara ukur |
|---|---:|---:|---|
| Correction Precision | belum ada | >= 80% [asumsi, perlu kalibrasi] | Review manual dataset 50 kasus |
| False Correction Rate (kalimat benar dikoreksi) | belum ada | <= 10% [asumsi] | 10 kasus “kalimat benar” + review |
| Error Detection Rate (error penting ketemu) | belum ada | >= 75% [asumsi] | Dataset grammar/vocab/particle |
| Ambiguity Handling (tidak menebak, minta konteks) | belum ada | >= 80% [asumsi] | 10 kasus ambigu |
| Output Validity (JSON/schema valid) | belum ada | >= 95% turn | Validator log |
| Turn Latency (text-only, API provider) | belum ada | < 8 detik p95 [asumsi lokal/dev] | CLI timing |
| Persona Adherence | belum ada | Lulus checklist manual (tone/register sesuai) | 10 turn uji persona |

Catatan: baseline nol; target v1 = gate demo internal, bukan klaim produksi. Angka final dikunci setelah benchmark provider/model pertama.

## 5. Scope

### In scope (MVP Engine + CLI)
- Session create/load: `nativeLanguage=id`, `targetLanguage=ja`, `jlptLevel=N5..N1`, `personaInput` opsional.
- Resolve persona: default code atau override user (deterministik).
- Proses 1 user message = 1 tutor turn.
- Analisis koreksi inline tiap turn: `grammar, vocabulary, spelling, word_order, particle, naturalness, register, ambiguity`.
- Bedakan `error` / `suggestion` / `ambiguous`.
- Priority + ranking per temuan (`critical/high/medium/low`, `priorityRank` unik).
- Reply tutor conversational (umumnya 2-3 kalimat), bahasa Jepang, kompleksitas sesuai JLPT, patuh persona.
- Validasi output LLM (schema/enum/required fields).
- Simpan session, turn, semua correction items (SQLite rencana).
- CLI tampilkan: config session, user message, semua koreksi terurut, reply, status simpan; mode debug opsional.
- Error handling terstruktur (`SESSION_NOT_FOUND`, `LLM_INVALID_OUTPUT`, dll).

### Out of scope (v1)
- STT/TTS/streaming audio/interrupt.
- Web UI/PWA, tombol “Cek Koreksi”, halaman catatan koreksi.
- Auto-detect bahasa, placement test, adaptive curriculum.
- Progress tracking/lintas-session analytics.
- Pronunciation assessment.
- Tool calling/web search/Wikipedia.
- Multi-user, auth, billing, deployment komersial.
- Klaim “JLPT-official coverage”.

### Future (setelah v1 stabil)
- Web/PWA + tampilan max 5 koreksi teratas (priority-based) + “Cek Koreksi” ambil semua koreksi by `turnId`.
- Voice pipeline: VAD -> STT -> Engine -> TTS, interrupt/cancel.
- Rolling summary/context window cerdas.
- Learning profile/pola kesalahan berulang.
- Knowledge tools (Wikipedia/web) dengan allowlist & permission check.

## 6. User Stories & Acceptance Criteria (MVP)

### US-1 — Buat session belajar
**As a** learner, **I want** membuat session dengan bahasa/level/persona, **so that** tutor menyesuaikan respons.

**AC**
- Given user pilih `id`, `ja`, `N5`, persona kosong, When create session, Then session aktif dengan `resolvedPersona = DEFAULT_TUTOR_PERSONA`.
- Given user isi persona custom non-kosong, When create session, Then `personaInput` tersimpan dan `resolvedPersona` = input user (trimmed).
- Given session dibuat, When session dipakai, Then config tidak berubah selama session aktif.

### US-2 — Kirim pesan dan dapat koreksi + reply
**As a** learner, **I want** kirim pesan Jepang dan dapat feedback tiap turn, **so that** saya tahu salahnya dan bisa lanjut ngobrol.

**AC**
- Given session aktif, When user kirim `userMessage` non-kosong, Then engine kembalikan `TutorTurnResult` dengan `corrections[]` dan `reply.text`.
- Given pesan diproses, Then tercipta 1 turn dengan `sessionId`, `turnId`, `turnNumber` unik/berurutan per session.
- Given hasil sukses, Then CLI tampilkan user message, semua koreksi terurut `priorityRank`, reply, status simpan.

### US-3 — Bedakan error, suggestion, ambiguity
**As a** learner, **I want** tahu mana salah nyata vs saran vs ambigu, **so that** saya tidak salah paham.

**AC**
- Given temuan `kind=error`, Then `correctedText` wajib ada.
- Given temuan `kind=suggestion`, Then `correctedText` ada dan penjelasan menyatakan ini saran/alternatif.
- Given temuan `kind=ambiguous` atau konteks kurang, Then `correctedText=null` dan `clarificationQuestion` ada bila klarifikasi dibutuhkan; reply boleh minta konteks.
- Given kalimat benar, Then engine boleh kembalikan `corrections=[]` (tidak memaksa koreksi).

### US-4 — Prioritas koreksi konsisten
**As a** learner/dev, **I want** temuan diprioritaskan, **so that** masalah paling berdampak muncul dulu.

**AC**
- Given >1 temuan, Then setiap item punya `priority` dan `priorityRank` unik mulai 1.
- Given engine selesai, Then
