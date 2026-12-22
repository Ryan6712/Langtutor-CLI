# Sprint 2 — Contract Validation, Persona Boundary, Context

**Durasi:** 2 minggu  
**Goal:** output LLM dipaksa patuh kontrak; ambiguity aman; persona tidak bisa override aturan inti; chat punya konteks recent messages.

## Scope
### In
- Validator schema + business rules lengkap.
- Normalisasi `priorityRank`, `confidence`, ID correction.
- Retry 1x untuk invalid JSON/output.
- Persona sanitize (trim, max length) + prompt guardrail.
- Context builder: ambil N recent turns.
- CLI debug mode (`--debug`).

### Out
- Rolling summary otomatis.
- Dataset evaluasi 50 kasus.
- Web UI.

## Definition of Done
- [ ] Invalid output tidak tersimpan.
- [ ] Rule error/suggestion/ambiguous lolos test manual.
- [ ] Persona konflik tidak mematikan koreksi.
- [ ] Turn ke-2+ pakai context turn sebelumnya.
- [ ] Debug mode bantu inspeksi tanpa bocor secret.

## Prasyarat
Sprint 1 selesai.
