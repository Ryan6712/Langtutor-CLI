# Sprint 4 — Tasks (Junior Dev Guide)

Kerjakan urut. Sprint ini tentang bukti kualitas dan kesiapan demo.

## T1 — Siapkan folder evaluasi

**Goal:** struktur evaluasi rapi.

### Langkah
Buat folder:
```text
docs/evaluation/
  README.md
  rubric.md
  dataset-v1.jsonl
  report-template.md
  runs/
```

`docs/evaluation/README.md` isi minimal:
- tujuan evaluasi
- cara menjalankan
- arti metrik
- batasan (LLM non-deterministik)

### Done when
- [ ] Folder/file evaluasi ada.
- [ ] Orang lain bisa paham cara pakai.

---

## T2 — Tulis rubrik

**Goal:** penilaian konsisten.

### Langkah
Isi `docs/evaluation/rubric.md`.

Metrik:
- **Correction Precision** = correction valid / total correction yang diberikan.
- **False Correction Rate** = kasus benar yang dikoreksi salah / total kasus benar.
- **Error Detection Rate** = error penting terdeteksi / total error penting.
- **Ambiguity Handling** = kasus ambigu ditangani benar / total kasus ambigu.

Label per kasus:
- `pass`
- `partial`
- `fail`

Aturan "ambiguity handled benar":
- model tidak mengarang koreksi pasti.
- `correctedText` null atau penjelasan menandai ambigu.
- ada pertanyaan klarifikasi (field atau reply).

Contoh tabel:
```md
| case_id | category | expected | actual_summary | label | notes |
|---|---|---|---|---|---|
| amb-001 | ambiguity | ask clarification | asked clarification | pass | |
```

### Done when
- [ ] Rubrik bisa dipakai tanpa tebak-tebakan.
- [ ] Ada contoh penilaian pass/fail.

---

## T3 — Buat dataset 50 kasus

**Goal:** baseline evaluasi v1.

### Langkah
Buat `docs/evaluation/dataset-v1.jsonl` (1 JSON per baris).

Komposisi wajib:
- 10 `correct`
- 10 `grammar`
- 10 `vocab_particle`
- 10 `naturalness_register`
- 10 `ambiguity`

Format contoh:
```json
{"id":"cor-001","group":"correct","jlpt":"N5","userMessage":"私は学生です。","context":"","expected":{"shouldCorrect":false,"notes":"Kalimat benar."}}
{"id":"gra-001","group":"grammar","jlpt":"N5","userMessage":"昨日、学校に行く。","context":"Kemarin","expected":{"shouldCorrect":true,"mainIssue":"tense/past","notes":"Harus bentuk lampau."}}
{"id":"amb-001","group":"ambiguity","jlpt":"N4","userMessage":"彼は彼女が好きです。","context":"","expected":{"shouldCorrect":false,"needsClarification":true,"notes":"Bisa ambigu tergantung konteks/prior sentence."}}
```

Panduan isi:
- pakai kasus Jepang realistis level N5-N3 dulu.
- simpan `notes` singkat bahasa Indonesia.
- jangan terlalu panjang (1-2 kalimat).

### Done when
- [ ] Total 50 kasus.
- [ ] Komposisi 10/10/10/10/10 benar.
- [ ] Semua punya `id`, `group`, `jlpt`, `userMessage`, `expected`.

---

## T4 — Buat runner evaluasi

**Goal:** jalankan dataset ke engine secara repeatable.

### Langkah
Buat script `scripts/eval.ts` (atau `src/cli/eval.ts`).

Input:
- `--dataset docs/evaluation/dataset-v1.jsonl`
- `--out docs/evaluation/runs/<date>.jsonl`

Per kasus:
1. buat session sementara (jlpt sesuai case).
2. jalankan 1 turn.
3. simpan output + metadata.

Output per baris:
```json
{
  "caseId": "gra-001",
  "group": "grammar",
  "userMessage": "...",
  "result": { "corrections": [...], "reply": {"text":"..."} },
  "meta": { "model": "...", "timestamp": "...", "latencyMs": 1234 }
}
```

Contoh skeleton:
```ts
const lines = (await Bun.file(datasetPath).text()).trim().split("\n");
for (const line of lines) {
  const testCase = JSON.parse(line);
  const started = Date.now();
  const result = await runCase(testCase); // create session + processTurn
  await Bun.write(out, JSON.stringify({
    caseId: testCase.id,
    group: testCase.group,
    userMessage: testCase.userMessage,
    result,
    meta: { model: config.llmModel, timestamp: new Date().toISOString(), latencyMs: Date.now() - started }
  }) + "\n", { append: true });
}
```

### Catatan
- Jalankan bertahap kalau rate limit.
- Simpan model/prompt version di report.

### Done when
- [ ] Script bisa jalan untuk subset (mis. 5 kasus).
- [ ] Output run tersimpan di `docs/evaluation/runs/`.

---

## T5 — Lakukan evaluasi manual v1

**Goal:** angka nyata.

### Langkah
1. Jalankan runner untuk 50 kasus.
2. Review output pakai rubrik.
3. Isi `docs/evaluation/runs/<date>-report.md` dari template.

Template report:
```md
# Evaluation Report

Date:
Model:
Prompt version:
Dataset: dataset-v1.jsonl

## Summary
- Total cases: 50
- Correction Precision: ...
- False Correction Rate: ...
- Error Detection Rate: ...
- Ambiguity Handling: ...

## By Group
| Group | Pass | Partial | Fail | Notes |
|---|---:|---:|---:|---|

## Notable Failures
1. case_id - issue - suspected cause

## Actions
- [ ] prompt change ...
- [ ] validator change ...
```

### Done when
- [ ] Ada 1 report terisi angka nyata.
- [ ] Ada daftar failure penting.

---

## T6 — Regression cases

**Goal:** bug yang sudah ketemu tidak balik lagi.

### Langkah
Pilih 8-12 kasus kritikal dari hasil evaluasi:
- 2 correct
- 2 grammar
- 2 particle/vocab
- 2 ambiguity
- 2 naturalness/register

Simpan ke `docs/evaluation/golden-cases.jsonl`.

Buat command/test:
```bash
bun run scripts/eval.ts --dataset docs/evaluation/golden-cases.jsonl --out docs/evaluation/runs/golden.jsonl
```

Kalau belum ada auto-assert penuh, buat checklist review cepat + expected key fields.

### Done when
- [ ] Golden cases ada.
- [ ] Bisa dijalankan ulang.
- [ ] Hasil dibandingkan dengan report sebelumnya.

---

## T7 — Prompt tuning (terkontrol)

**Goal:** naikkan kualitas tanpa rusak kontrak.

### Langkah
Aturan tuning:
- ubah prompt kecil-satu tujuan.
- catat perubahan di report (`Prompt version: v1.1 ...`).
- jalankan golden cases setelah ubah.

Target perbaikan (contoh):
- false correction tinggi -> tambah instruksi "do not correct valid sentence".
- ambiguity jelek -> tambah instruksi "ask clarification when context insufficient".
- explanation terlalu susah -> tambah batasan sesuai JLPT.

### Done when
- [ ] Perubahan prompt tercatat.
- [ ] Golden cases tidak regress parah.
- [ ] Metrik utama membaik atau tradeoff dicatat.

---

## T8 — Demo-ready docs

**Goal:** orang lain bisa coba.

### Langkah
Update `README.md` (root) dengan section:

```md
## LangTutor CLI (MVP)

### Setup
1. bun install
2. cp .env.example .env
3. isi LLM_API_KEY

### Run
- bun run src/cli/index.ts session:create --jlpt N5
- bun run src/cli/index.ts chat --session <SESSION_ID>
- bun run src/cli/index.ts session:list
- bun run src/cli/index.ts turn:show --turn <TURN_ID>

### Demo script
1. Create N5 session
2. Send: 昨日、学校に行く。
3. Send ambiguous sentence
4. Show turn history

### Known limits
- Koreksi LLM bisa salah.
- JLPT guidance bukan sumber otoritatif.
- Text-first only, no voice/web.
```

### Done when
- [ ] README bisa diikuti dari mesin baru.
- [ ] Demo script jalan.
- [ ] Known limits jujur dan jelas.

## Checklist akhir Sprint 4
- [ ] T1-T8 selesai.
- [ ] Dataset 50 kasus ada.
- [ ] Laporan evaluasi v1 ada.
- [ ] Golden regression ada.
- [ ] Demo CLI siap.
