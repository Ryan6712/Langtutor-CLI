# Sprint 3 — History, Hardening, Error UX

**Durasi:** 2 minggu  
**Goal:** CLI nyaman dipakai ulang; history bisa diinspeksi; persistence/error aman; ada test dasar.

## Scope
### In
- Commands: `session:list`, `session:show --session <id>`, `turn:show --turn <id>`.
- Repo query by session/turn.
- Transaksi atomik turn+corrections (uji gagal).
- Error UX konsisten (code + hint).
- Config loader rapi (`.env`/env), tanpa simpan secret.
- Test: validator unit + storage integration (bun test).

### Out
- Web API/auth.
- Evaluasi dataset 50 kasus.

## Definition of Done
- [ ] History session/turn bisa dilihat dari CLI.
- [ ] Semua corrections by `turnId` tampil lengkap.
- [ ] Tidak ada partial save.
- [ ] Ada test lulus untuk validator + storage.
- [ ] Error message aman (no secret).
