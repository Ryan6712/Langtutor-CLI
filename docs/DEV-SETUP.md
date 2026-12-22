# Dev Setup (LangTutor CLI)

Panduan setup lokal untuk junior dev. Target: bisa jalankan CLI end-to-end.

## 1. Prasyarat

- **Bun** >= 1.1 (`bun --version`)
- Git
- API key LLM (OpenAI-compatible endpoint) untuk Sprint 1+
- OS: Windows/macOS/Linux (contoh command pakai shell umum; Windows PowerShell lihat catatan)

Install Bun (Windows PowerShell):
```powershell
powershell -c "irm bun.sh/install.ps1 | iex"
```

## 2. Install

```bash
bun install
```

## 3. Konfigurasi env

```bash
cp .env.example .env
```

Isi `.env`:
```env
LLM_API_KEY=...           # wajib
LLM_BASE_URL=https://api.openai.com/v1   # opsional
LLM_MODEL=gpt-4o-mini     # opsional
DB_PATH=./langtutor.db    # opsional
```

Aturan:
- Jangan commit `.env`.
- Jangan paste API key ke chat/log/issue.

## 4. Jalankan CLI

> Command di bawah adalah target interface Sprint 1. Kalau command belum ada, cek `docs/sprint/sprint-01/TASKS.md`.

```bash
# bantuan
bun run src/cli/index.ts help

# buat session
bun run src/cli/index.ts session:create --jlpt N5

# chat
bun run src/cli/index.ts chat --session <SESSION_ID>

# debug
bun run src/cli/index.ts chat --session <SESSION_ID> --debug
```

## 5. Database

- SQLite file: `DB_PATH` (default `./langtutor.db`).
- Dibuat otomatis saat app jalan (setelah T4 Sprint 1).
- Jangan commit `*.db`.

Cek cepat:
```bash
bun -e "import {Database} from 'bun:sqlite'; const db=new Database('./langtutor.db'); console.log(db.query('select name from sqlite_master where type=\'table\'').all());"
```

## 6. Test

```bash
bun test
```

Kalau belum ada test (awal Sprint 1), pakai manual test di task sprint.

## 7. Struktur penting

```text
src/cli/                 # CLI entry/commands
src/modules/session/     # session + persona resolve
src/modules/tutor/       # engine, prompt, validation
src/providers/llm/       # adapter LLM
src/storage/             # sqlite + repos
docs/                    # product/architecture/contract/sprint
```

## 8. Troubleshooting cepat

| Gejala | Cek |
|---|---|
| `LLM_API_KEY is required` | `.env` ada? key terisi? |
| `LLM_TIMEOUT` | koneksi, `LLM_TIMEOUT_MS`, model/base URL |
| `LLM_INVALID_OUTPUT` | jalankan `--debug`, cek raw output; prompt/validator |
| DB error | `DB_PATH` valid, folder writable, tidak ada proses lock |
| Command not found | cek `bun run src/cli/index.ts help` dan nama command di sprint task |

## 9. Aturan kerja

- Ikuti kontrak: `docs/TUTOR_CONTRACT_DRAFT.md`.
- Ikuti urutan task: `docs/sprint/sprint-01/TASKS.md`.
- Jangan simpan secret. Jangan percaya output LLM mentah.
