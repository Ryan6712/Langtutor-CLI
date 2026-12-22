# LangTutor

Tutor bahasa Jepang berbasis AI (native Indonesia) — fokus koreksi bahasa yang bisa dipercaya.

Status: **MVP text-first (CLI)**. Voice/web menyusul.

## Mulai cepat

Prasyarat: [Bun](https://bun.sh) terpasang.

```bash
bun install
cp .env.example .env
# isi LLM_API_KEY di .env

bun run src/cli/index.ts session:create --jlpt N5
bun run src/cli/index.ts chat --session <SESSION_ID>
```

Detail setup: [docs/DEV-SETUP.md](docs/DEV-SETUP.md)

## Dokumentasi

| Dokumen | Fungsi |
|---|---|
| [docs/PRODUCT_DOCUMENTATION.md](docs/PRODUCT_DOCUMENTATION.md) | Konteks produk, problem, scope, user stories, metrik |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Arsitektur modul, alur turn, storage, security |
| [docs/TUTOR_CONTRACT_DRAFT.md](docs/TUTOR_CONTRACT_DRAFT.md) | **Source of truth** kontrak data/input-output/aturan koreksi |
| [docs/LANGTUTOR_TECHNICAL_DESIGN.md](docs/LANGTUTOR_TECHNICAL_DESIGN.md) | Desain teknis awal (rujukan latar; istilah kontrak mengikuti contract draft) |
| [docs/DEV-SETUP.md](docs/DEV-SETUP.md) | Setup lokal, run CLI, troubleshooting dasar |
| [docs/sprint/README.md](docs/sprint/README.md) | Rencana sprint + task detail untuk development CLI |

## Catatan
- API key tidak disimpan di DB/log.
- Koreksi LLM bisa salah; proyek ini untuk pembelajaran/demo.
