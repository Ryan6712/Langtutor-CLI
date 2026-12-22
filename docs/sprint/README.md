# Sprint Plan — LangTutor (CLI-first)

Fokus: **Language Tutor Engine + CLI client** (text-first). Voice/web ditunda.

## Keputusan
- Durasi: **2 minggu / sprint**
- LLM: **real LLM mulai Sprint 1** (BYOK via env)
- Storage: **SQLite dari awal**
- Stack: **Bun + TypeScript**

## Index

| Sprint | Fokus | Folder |
|---|---|---|
| Sprint 1 | CLI end-to-end turn pertama (real LLM + SQLite) | [sprint-01](./sprint-01/SPRINT.md) |
| Sprint 2 | Contract validation, persona boundary, context | [sprint-02](./sprint-02/SPRINT.md) |
| Sprint 3 | History, hardening, tests, error UX | [sprint-03](./sprint-03/SPRINT.md) |
| Sprint 4 | Evaluasi 50 kasus, regression, demo-ready | [sprint-04](./sprint-04/SPRINT.md) |

## Cara pakai task
- Baca `SPRINT.md` dulu (goal, scope, DoD).
- Kerjakan `TASKS.md` urut dari atas (dependency sudah diurutkan).
- Jangan skip checklist verifikasi; itu bukti task selesai.
- Kalau ragu: cek `docs/TUTOR_CONTRACT_DRAFT.md` dan `docs/ARCHITECTURE.md`.

## Rujukan
- `docs/PRODUCT_DOCUMENTATION.md`
- `docs/ARCHITECTURE.md`
- `docs/TUTOR_CONTRACT_DRAFT.md`
