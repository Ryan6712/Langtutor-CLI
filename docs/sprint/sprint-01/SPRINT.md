# Sprint 1 — CLI End-to-End (Real LLM + SQLite)

**Durasi:** 2 minggu  
**Goal:** user bisa buat session dan jalankan 1 turn tutor lewat CLI. Real LLM dipakai. Hasil tersimpan ke SQLite.

## Kenapa sprint ini dulu
Tanpa end-to-end flow, kita tidak bisa uji kontrak, prompt, atau kualitas koreksi. Sprint 1 membuktikan “jalan dulu”.

## Scope
### In
- Struktur modul Bun + TS (CLI-first).
- CLI: `session:create`, `chat` (REPL minimal).
- Session config: native=`id`, target=`ja`, jlpt `N5..N1`, persona opsional.
- Persona resolve: default code jika kosong.
- Real LLM provider (1 adapter) via env config.
- Prompt builder v1 (sesuai kontrak).
- Parse + validasi minimal output LLM.
- SQLite: sessions/turns/corrections.
- Simpan turn + semua corrections.
- Error mapping dasar.

### Out
- Ranking canggih, rolling summary.
- Web/STT/TTS.
- Multi-provider fallback.

## Deliverable
- `bun run src/cli/index.ts ...` bisa dipakai.
- 1 sesi + 1 turn tersimpan di SQLite.
- Demo case: `昨日、学校に行く。`

## Definition of Done
- [ ] Session create jalan dan tersimpan.
- [ ] Turn end-to-end jalan (real LLM).
- [ ] Output punya `corrections[]` + `reply`.
- [ ] Semua corrections tersimpan by `turnId`.
- [ ] Tidak ada API key di DB/log.
- [ ] Error utama tampil jelas.

## Dependency
- API key LLM valid.
- Akses internet.

## Risiko
- LLM balas bukan JSON -> retry 1x + error jelas.
- Biaya/token -> pakai model murah saat dev.
