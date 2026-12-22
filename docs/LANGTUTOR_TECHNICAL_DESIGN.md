# Langtutor — Project & Technical Design

> **⚠️ Perhatian: Istilah kontraki aktif di bawah mengacu pada `docs/TUTOR_CONTRACT_DRAFT.md`.**
> **Jika ada perbedaan istilah/field, kontrak terbaru (contract draft) yang mengaktifkan; design ini hanya rujukan latar.**

> **Status:** Draft / baseline rancangan  
> **Dokumen:** Project Overview dan Technical Design  
> **Versi dokumen:** 0.1  
> **Tanggal penyusunan:** 21 Desember 2026  
> **Tahap pengembangan:** Perancangan Language Tutor Engine — text-first, CLI-based

---


## Ringkasan istilah kontrak vs design (quick-reference)

| Istilah kontrak (source of truth) | Field di design | Catatan |
|---|---|---|
| `category` | `type` | Kita pakai `category` |
| `kind` | `severity` | Kita pakai `kind` |
| `originalText` | `original` | Kita pakai `originalText` |
| `correctedText` | `corrected` | Kita pakai `correctedText` (nullable) |
| `explanation` | (ada di design) | Tersebut ada |
| `priorityRank` | `priorityRank` | Sama |
| `confidence` | `confidence` | Sama |
| `category` enum | bisa lebih luas | kita stabilkan ke 8 nilai |

## 1. Ringkasan Proyek

**Langtutor** adalah aplikasi tutor bahasa berbasis AI dengan pengalaman utama berupa percakapan. Pengguna berkomunikasi dengan tutor menggunakan bahasa yang sedang dipelajari. Tutor memahami bahasa native pengguna, membantu memperbaiki penggunaan bahasa, dan memberikan balasan percakapan yang sesuai dengan konteks.

Fokus utama Langtutor bukan sekadar menghasilkan percakapan yang terdengar alami. Nilai utamanya adalah **kualitas analisis bahasa dan koreksi**: tutor harus mampu mengenali kesalahan, membedakan kesalahan nyata dari saran gaya bahasa, serta menghindari koreksi yang tidak berdasar.

Pengembangan dimulai dari **Language Tutor Engine berbasis teks**. Setelah engine cukup stabil dan kualitas koreksinya dapat dievaluasi, barulah pipeline suara (speech-to-text dan text-to-speech) serta antarmuka web/PWA ditambahkan.

### 1.1 Tujuan proyek

- Membangun tutor bahasa yang dapat diajak bercakap-cakap.
- Memberikan koreksi bahasa pada setiap pesan pengguna (*inline correction*).
- Menyesuaikan tingkat bahasa dan penjelasan dengan level belajar pengguna.
- Menyesuaikan gaya komunikasi tutor melalui persona yang ditentukan pengguna saat membuat session.
- Menjadi proyek pembelajaran dan eksperimen teknis terkait LLM, prompt engineering, speech processing, arsitektur backend, dan evaluasi kualitas AI.
- Menghasilkan demo yang dapat digunakan sendiri dan diperlihatkan kepada teman atau dosen.

### 1.2 Batas tujuan saat ini

Langtutor saat ini ditujukan sebagai proyek personal dan demo. Belum ada kebutuhan untuk skala komersial, multi-tenant, atau banyak pengguna secara bersamaan. Proyek dikerjakan sendiri untuk tahap awal, dengan kemungkinan mengajak kontributor lain di kemudian hari.

Target 3–5 bulan pernah digunakan sebagai motivasi perencanaan, bukan deadline yang wajib dipenuhi.

---

## 2. Konsep Pengalaman Pengguna

### 2.1 Konsep tutor

- Bahasa target menjadi bahasa utama tutor ketika bercakap-cakap.
- Tutor juga memahami bahasa native pengguna.
- Pengguna memilih bahasa native, bahasa target, level belajar, dan persona saat membuat session.
- Konfigurasi session tidak berubah selama session berlangsung.
- Pengguna mengirim pesan, lalu tutor memberikan hasil koreksi dan balasan percakapan.
- Koreksi ditampilkan sebagai teks. Balasan percakapan nantinya dapat dibacakan menggunakan TTS.
- Balasan percakapan dirancang singkat, umumnya sekitar 2–3 kalimat agar alur percakapan tetap alami.

### 2.2 Bahasa awal

Pasangan bahasa pertama yang menjadi fokus implementasi:

| Konfigurasi | Nilai awal |
|---|---|
| Bahasa native | Indonesia (`id`) |
| Bahasa target | Jepang (`ja`) |
| Sistem deteksi bahasa otomatis | Tidak digunakan pada rancangan awal |
| Level belajar | JLPT N5–N1 |

Bahasa Inggris dan Indonesia juga pernah masuk dalam rencana dukungan bahasa umum. Namun, implementasi dan evaluasi pertama difokuskan pada pasangan **Indonesia → Jepang**.

### 2.3 Model interaksi

Pada versi teks, interaksi berlangsung per turn:

1. Pengguna mengirim pesan.
2. Engine menganalisis pesan dan konteks percakapan.
3. Engine menghasilkan koreksi.
4. Tutor menghasilkan balasan percakapan.
5. Hasil dikirim kembali kepada client.

Pada versi suara yang direncanakan, interaksi tetap berbasis turn, bukan percakapan full-duplex. Pengguna tidak berbicara bersamaan dengan suara tutor, tetapi dapat menekan tombol interrupt/cancel saat tutor sedang berbicara.

---

## 3. Keputusan Produk yang Telah Ditetapkan

Bagian ini mencatat keputusan yang telah disepakati dalam pembahasan.

| Area | Keputusan |
|---|---|
| Fokus pengembangan saat ini | Language Tutor Engine berbasis teks terlebih dahulu |
| Interface awal | CLI |
| Pasangan bahasa pertama | Bahasa native Indonesia, bahasa target Jepang |
| Level | JLPT-based, N5 sampai N1 |
| Waktu koreksi | Inline — setiap pesan pengguna dianalisis |
| Cakupan koreksi | Grammar, vocabulary, spelling, word order, naturalness, register, dan ambiguity |
| Naturalness | Balanced — saran naturalness dibedakan dari kesalahan nyata |
| Kalimat ambigu | Ditandai sebagai ambigu; tutor meminta konteks jika diperlukan |
| Bahasa penjelasan | Bahasa target dengan kompleksitas menyesuaikan level pengguna |
| Persona | Adaptive dan ditentukan pengguna saat membuat session baru |
| Koreksi internal | Tidak dibatasi jumlahnya pada tahap Engine/CLI |
| Strategi prioritas | Priority-based |
| Penyimpanan koreksi | Semua temuan koreksi disimpan |
| Tampilan web mendatang | Maksimal 5 koreksi teratas pada tampilan percakapan; koreksi lain tetap tersimpan |
| Catatan koreksi | Fitur mendatang; pengguna dapat menekan tombol **Cek Koreksi** untuk melihat semua hasil koreksi suatu pesan |

### 3.1 Prinsip penting

**Engine menganalisis semua temuan; presentation layer menentukan berapa banyak yang ditampilkan.**

Pembatasan lima koreksi hanya berlaku pada tampilan percakapan web yang direncanakan. Pembatasan tersebut tidak boleh diterapkan pada proses analisis atau penyimpanan. Pada CLI awal, seluruh hasil koreksi dapat ditampilkan untuk memudahkan inspeksi dan debugging.

---

## 4. Ruang Lingkup Language Tutor Engine

Language Tutor Engine adalah komponen inti Langtutor. Tugasnya mengelola satu siklus percakapan, dari input teks pengguna hingga menghasilkan hasil koreksi dan balasan tutor.

### 4.1 Tanggung jawab utama

1. Menerima input pengguna dan konteks session.
2. Memuat konfigurasi bahasa, level JLPT, dan persona.
3. Menyusun prompt untuk LLM.
4. Meminta LLM menganalisis penggunaan bahasa pengguna.
5. Menghasilkan daftar koreksi dan saran.
6. Memberi prioritas pada setiap temuan.
7. Menghasilkan balasan percakapan tutor.
8. Memvalidasi struktur dan kebijakan output.
9. Mengembalikan hasil terstruktur kepada pemanggil (CLI atau client lain).
10. Menyediakan data yang dapat disimpan sebagai riwayat turn dan koreksi.

### 4.2 Hal yang bukan tanggung jawab Engine

- Mengakses mikrofon atau memutar audio.
- Mengelola komponen UI atau tombol pada web.
- Menjalankan model lokal secara langsung di dalam modul domain.
- Menjalankan perintah sistem berdasarkan instruksi bebas dari LLM.
- Menentukan seluruh materi kurikulum JLPT secara otoritatif.

Komponen-komponen tersebut ditangani oleh client, provider, atau modul lain.

---

## 5. Learning Configuration

Level JLPT digunakan sebagai pedoman kompleksitas bahasa tutor dan penjelasan.

```ts
export type JLPTLevel = "N5" | "N4" | "N3" | "N2" | "N1";

export interface LearningConfig {
  nativeLanguage: "id";
  targetLanguage: "ja";
  jlptLevel: JLPTLevel;
}
```

### 5.1 Level profile

Engine dapat menggunakan profil level sebagai pedoman prompt.

```ts
export interface LevelProfile {
  level: JLPTLevel;
  vocabularyGuidance: string;
  grammarGuidance: string;
  explanationComplexity: string;
  kanjiGuidance: string;
}
```

Profil ini merupakan panduan perilaku LLM, bukan database resmi seluruh kosakata dan tata bahasa JLPT.

### 5.2 Catatan penerapan JLPT

- Level yang dipilih menjadi target awal kompleksitas tutor.
- Pengguna pada suatu level belum tentu menguasai seluruh materi level sebelumnya.
- Tutor perlu mempertimbangkan konteks dan kemampuan yang tampak pada percakapan.
- Jangan mengklaim sebuah kata atau pola tata bahasa pasti termasuk level tertentu tanpa referensi yang memadai.
- Penyesuaian adaptif dapat dikembangkan lebih lanjut setelah tersedia data kesalahan dan evaluasi pengguna.

---

## 6. Correction Engine

Correction Engine menganalisis pesan pengguna dan mengembalikan daftar temuan. Sistem tidak boleh menganggap semua kalimat harus dikoreksi.

### 6.1 Kategori koreksi

| Kategori | Keterangan |
|---|---|
| `grammar` | Kesalahan tata bahasa atau bentuk gramatikal |
| `vocabulary` | Pemilihan kosakata yang tidak sesuai makna atau konteks |
| `spelling` | Kesalahan penulisan, termasuk kana atau kanji |
| `word_order` | Susunan unsur kalimat yang tidak tepat |
| `particle` | Penggunaan partikel seperti は, が, を, に, dan で |
| `naturalness` | Kalimat dapat dipahami/benar, tetapi ada alternatif yang lebih alami |
| `register` | Ketidaksesuaian tingkat formalitas, misalnya casual, polite, atau honorific |
| `ambiguity` | Makna tidak dapat dipastikan tanpa konteks tambahan |

`particle` dibuat sebagai kategori khusus agar kesalahan partikel dalam bahasa Jepang dapat dievaluasi secara eksplisit, walaupun secara linguistik juga berkaitan dengan grammar.

### 6.2 Perbedaan error dan suggestion

Engine harus membedakan:

- **Error:** bentuk pengguna memang keliru dalam konteks yang diketahui.
- **Suggestion:** bentuk pengguna dapat diterima, tetapi terdapat alternatif yang lebih alami atau sesuai konteks.
- **Ambiguous:** informasi yang tersedia belum cukup untuk menetapkan satu interpretasi atau koreksi.

Contoh:

Input:

```text
昨日、学校に行く。
```

Jika konteksnya pengguna sedang menceritakan kejadian kemarin:

- Koreksi grammar: `昨日、学校に行った。`
- Alternatif naturalness yang mungkin: `昨日、学校へ行ったよ。`

Alternatif kedua tidak boleh diberi label sebagai satu-satunya bentuk yang benar. Perubahan gaya percakapan bukan berarti bentuk awal otomatis salah.

### 6.3 Ambiguous sentence handling

Ketika sebuah kalimat dapat memiliki beberapa makna dan konteks belum cukup:

1. Tandai temuan sebagai `ambiguity`.
2. Jangan memaksakan satu hasil koreksi.
3. Isi `corrected` dengan `null` bila belum ada koreksi yang dapat dipastikan.
4. Tutor dapat meminta konteks tambahan dalam balasan percakapan.

### 6.4 Naturalness dan register

Naturalness dan register harus tetap dibedakan dari kesalahan objektif. Contohnya, bentuk casual tidak salah hanya karena bentuk polite juga tersedia. Kecocokan bentuk bergantung pada lawan bicara, situasi, dan maksud pengguna.

### 6.5 Priority-based correction

Setiap temuan mendapatkan prioritas untuk menentukan urutan penyajian.

Prioritas awal:

| Priority | Pedoman |
|---|---|
| `critical` | Kesalahan berpotensi mengubah atau merusak makna secara signifikan |
| `high` | Kesalahan penting pada grammar, particle, atau vocabulary |
| `medium` | Kesalahan yang tidak terlalu menghambat pemahaman |
| `low` | Saran naturalness, gaya, atau penyempurnaan minor |

Prioritas adalah penilaian dampak/pentingnya temuan, sedangkan severity menjelaskan jenis atau tingkat kesalahan. Keduanya merupakan atribut berbeda. Aturan ranking masih perlu diuji dan disempurnakan melalui dataset evaluasi.

### 6.6 Batas jumlah koreksi

- Engine: tidak dibatasi.
- CLI: dapat menampilkan seluruh temuan.
- Web conversation (rencana): menampilkan maksimal lima temuan dengan prioritas tertinggi.
- Correction notes (rencana): dapat mengambil semua temuan berdasarkan ID turn.

Temuan yang tidak masuk lima besar tetap disimpan dan tidak boleh dihapus.

---

## 7. Tutor Personality dan Persona Processor

Persona ditentukan oleh pengguna ketika membuat session baru. Persona bersifat per-session, bukan preset permanen yang harus digunakan untuk seluruh percakapan pengguna.

### 7.1 Contoh persona

- Teman Jepang yang santai, suka bercanda, dan sedikit melakukan roasting.
- Guru bahasa Jepang yang sabar dan menjelaskan secara detail.
- Tutor yang tegas dan langsung mengoreksi kesalahan.
- Teman ngobrol yang conversational dan tidak terlalu formal.

### 7.2 Persona Processor

Persona Processor bertugas mengolah deskripsi persona bebas menjadi instruksi yang dapat digunakan Prompt Builder.

Alur konseptual:

```text
User creates a new session
        |
        v
User enters persona description
        |
        v
Persona Processor
        |
        v
Normalized Persona Configuration
        |
        v
Prompt Builder
        |
        v
LLM
```

Contoh konfigurasi internal:

```ts
export interface PersonaConfig {
  tone: string;
  formality: string;
  humor: string;
  correctionAttitude: string;
  responseStyle: string;
}
```

Contoh hasil normalisasi:

```json
{
  "tone": "friendly",
  "formality": "casual",
  "humor": "playful",
  "correctionAttitude": "direct",
  "responseStyle": "conversational"
}
```

Struktur atribut tersebut merupakan rancangan awal dan dapat berkembang berdasarkan hasil uji persona.

### 7.3 Batas otoritas persona

Persona hanya memengaruhi cara tutor berkomunikasi. Persona tidak boleh mengubah kebijakan inti Engine.

Contoh: jika pengguna meminta tutor untuk tidak pernah mengoreksi, instruksi tersebut tidak boleh menonaktifkan fitur inline correction yang merupakan bagian dari perilaku inti Langtutor. Persona dapat mengubah cara koreksi disampaikan, misalnya lebih lembut, langsung, santai, atau humoris.

Input persona harus diperlakukan sebagai data pengguna yang tidak tepercaya. Jangan memberikan otoritas system-level kepada teks persona secara langsung. Backend tetap mengendalikan instruksi inti, aturan output, dan batas kemampuan.

### 7.4 Masa berlaku persona

- Persona disimpan pada konfigurasi session.
- Konfigurasi session dibuat ketika session baru dimulai.
- Persona tidak berubah di tengah session pada rancangan awal.
- Pengguna dapat menggunakan persona berbeda dengan membuat session baru.

Untuk tahap awal, Persona Processor dapat menggunakan aturan/template backend. Penggunaan LLM kedua untuk menormalisasi persona belum menjadi kebutuhan.

---

## 8. Prompt Architecture

Prompt disusun dari beberapa bagian yang mempunyai tanggung jawab masing-masing.

1. **Core Identity** — identitas Langtutor dan perannya sebagai tutor bahasa.
2. **Learning Configuration** — bahasa native, bahasa target, dan level JLPT.
3. **Correction Policy** — kategori koreksi, error vs suggestion, ambiguity handling, dan priority.
4. **Persona Instructions** — gaya komunikasi berdasarkan persona pengguna.
5. **Conversation Context** — riwayat percakapan, ringkasan session, dan informasi relevan.
6. **Output Contract** — format hasil yang wajib dikembalikan LLM.

Persona tidak boleh menimpa Core Identity, Correction Policy, atau Output Contract.

Prompt Builder bertugas menyusun seluruh bagian tersebut. Logic komposisi prompt tidak sebaiknya tersebar di banyak service.

---

## 9. Kontrak Data Language Tutor Engine

Kontrak berikut adalah rancangan TypeScript awal, bukan implementasi final.

### 9.1 Tipe dasar

```ts
export type CorrectionType =
  | "grammar"
  | "vocabulary"
  | "spelling"
  | "word_order"
  | "particle"
  | "naturalness"
  | "register"
  | "ambiguity";

export type CorrectionSeverity =
  | "error"
  | "suggestion"
  | "ambiguous";

export type CorrectionPriority =
  | "critical"
  | "high"
  | "medium"
  | "low";

export type JLPTLevel = "N5" | "N4" | "N3" | "N2" | "N1";
```

### 9.2 Correction item

```ts
export interface CorrectionItem {
  id: string;
  type: CorrectionType;
  severity: CorrectionSeverity;
  priority: CorrectionPriority;

  original: string;
  corrected: string | null;
  explanation: string;

  confidence: number;
  priorityRank: number;
}
```

Catatan:

- `corrected` boleh `null`, khususnya untuk temuan ambiguity.
- `confidence` merupakan estimasi model, bukan bukti bahwa koreksi pasti benar.
- `priorityRank` menentukan urutan penyajian setelah proses ranking.
- Validasi angka `confidence` (misalnya rentang 0 sampai 1) harus dilakukan oleh backend.

### 9.3 Tutor output

```ts
export interface TutorTurnOutput {
  corrections: CorrectionItem[];
  reply: string;
}
```

`reply` adalah balasan conversational tutor. Koreksi dan balasan dipisah agar client dapat menampilkan koreksi sebagai teks dan nantinya mengirim balasan ke TTS tanpa harus membacakan seluruh penjelasan koreksi.

### 9.4 Kontrak input tingkat tinggi

```ts
export interface TutorInput {
  sessionId: string;
  userMessage: string;
}
```

Informasi konfigurasi dan konteks dapat dimuat oleh service berdasarkan `sessionId`, sehingga client tidak perlu mengirim ulang konfigurasi session pada setiap turn.

### 9.5 Kontrak hasil satu turn

```ts
export interface TutorTurnResult {
  sessionId: string;
  turnId: string;
  output: TutorTurnOutput;
}
```

Kontrak dapat ditambahkan dengan metadata proses, token usage, latency, status validasi, dan error information ketika kebutuhan implementasi sudah jelas.

---

## 10. Arsitektur Sistem

### 10.1 Pendekatan arsitektur

Arah arsitektur yang direkomendasikan adalah **modular monolith dengan AI runtime sidecars jika diperlukan**.

Artinya:

- Satu aplikasi backend utama menangani session, tutor orchestration, prompt, validasi, dan storage.
- Modul-modul domain dipisah berdasarkan tanggung jawab, bukan dipaksa menjadi microservices.
- Model lokal atau proses inferensi yang membutuhkan runtime khusus dapat berjalan sebagai proses terpisah.
- Komunikasi provider dilakukan melalui interface yang jelas.

Belum ada kebutuhan untuk menambahkan service discovery, message broker, atau infrastruktur microservices.

### 10.2 Diagram konseptual text-first

```mermaid
flowchart TD
    CLI[CLI Client] --> APP[Langtutor Backend]
    APP --> SESSION[Session Service]
    APP --> TUTOR[Tutor Engine]
    TUTOR --> PERSONA[Persona Processor]
    TUTOR --> PROMPT[Prompt Builder]
    TUTOR --> CORRECTION[Correction Engine]
    TUTOR --> VALIDATOR[Output Validator]
    TUTOR --> LLM[LLM Provider Interface]
    LLM --> API[External LLM API]
    LLM --> LOCAL[Optional Local LLM Runtime]
    APP --> STORAGE[(SQLite / History Store)]
    SESSION --> STORAGE
    TUTOR --> STORAGE
```

Diagram ini adalah rancangan logis. Implementasi awal dapat menyederhanakan beberapa modul selama batas tanggung jawab dan kontraknya tetap terjaga.

### 10.3 Struktur modul konseptual

```text
src/
├── modules/
│   ├── session/
│   │   ├── session.service.ts
│   │   ├── session.repository.ts
│   │   └── session.schema.ts
│   │
│   ├── tutor/
│   │   ├── tutor.service.ts
│   │   ├── tutor.engine.ts
│   │   ├── tutor.types.ts
│   │   ├── correction/
│   │   │   ├── correction.engine.ts
│   │   │   ├── correction.policy.ts
│   │   │   ├── correction.ranker.ts
│   │   │   └── correction.validator.ts
│   │   ├── persona/
│   │   │   ├── persona.processor.ts
│   │   │   └── persona.schema.ts
│   │   ├── prompt/
│   │   │   ├── prompt.builder.ts
│   │   │   └── templates/
│   │   └── validation/
│   │       ├── output.validator.ts
│   │       └── language.validator.ts
│   │
│   └── history/
│       ├── history.service.ts
│       └── history.repository.ts
│
├── providers/
│   └── llm/
│       ├── llm.provider.ts
│       ├── api.provider.ts
│       └── local.provider.ts
│
└── shared/
    ├── errors/
    └── types/
```

Nama dan pembagian file masih dapat berubah. Tujuan struktur ini adalah menjaga domain logic tetap terpisah dari implementasi provider.

---

## 11. LLM Provider Strategy

LLM diakses melalui abstraksi `LLMProvider`, agar Engine tidak terikat pada satu vendor atau runtime.

### 11.1 Provider yang direncanakan

- **API Provider:** menggunakan layanan LLM eksternal. BYOK (*Bring Your Own Key*) menjadi opsi utama untuk eksperimen dan pengembangan awal.
- **Local Provider:** menghubungkan backend dengan runtime model lokal jika hasil benchmark menunjukkan model cukup baik dan perangkat mampu menjalankannya.

### 11.2 BYOK

- API key tidak boleh ditulis ke database.
- API key tidak boleh masuk ke log.
- Jika diperlukan, key dapat dipegang sementara di memori backend selama penggunaan.
- Pengguna harus memahami bahwa request LLM dikirim ke provider eksternal.
- Jangan mengklaim penggunaan BYOK berarti seluruh proses berjalan lokal.

### 11.3 Kandidat model/runtime lokal

Kandidat yang pernah dipertimbangkan:

- Model ringan Gemma, termasuk varian 2B/4B yang perlu diuji.
- `llama.cpp` sebagai salah satu kemungkinan runtime.
- WiTi runtime juga pernah dipertimbangkan, tetapi kompatibilitas model dan konfigurasi quantization harus dibuktikan melalui benchmark.

Tidak ada model lokal final yang telah dipilih. Dukungan model 8-bit juga belum boleh diasumsikan sebelum diverifikasi secara langsung.

### 11.4 Format output LLM

Engine membutuhkan output terstruktur yang berisi `corrections` dan `reply`. JSON terstruktur menjadi arah rancangan agar hasil dapat divalidasi dan diproses backend.

Output mentah LLM tidak boleh langsung dipercaya. Backend harus:

1. Parse output.
2. Validasi schema.
3. Validasi enum dan tipe data.
4. Memastikan field wajib tersedia.
5. Menangani output rusak atau terpotong.
6. Memastikan kegagalan tidak menyebabkan hasil parsial disimpan seolah-olah valid.

Strategi retry dan fallback dapat ditentukan melalui eksperimen provider/model. Rancangan awal sebelumnya mempertimbangkan regenerasi terbatas, sekitar satu sampai dua kali, tetapi angka final belum dikunci.

---

## 12. Knowledge Tools dan Agent Orchestration

Langtutor direncanakan dapat menggunakan tool ketika pengguna meminta informasi yang membutuhkan pengetahuan eksternal. Contoh: pengguna bertanya tentang informasi atau berita IT.

LLM boleh **meminta** penggunaan tool, tetapi backend yang memutuskan apakah tool tersebut diizinkan dan menjalankannya.

### 12.1 Alur konseptual

```mermaid
flowchart TD
    A[User Message] --> B[Conversation Agent]
    B --> C[LLM]
    C --> D{Tool requested?}
    D -->|No| E[Final Tutor Response]
    D -->|Yes| F[Tool Permission Check]
    F --> G[Tool Executor]
    G --> H[Knowledge Provider]
    H --> I[Tool Result]
    I --> C
    E --> J[Validate and Return]
```

### 12.2 Batas keamanan

- Tool harus masuk allowlist backend.
- LLM tidak boleh menjalankan perintah sistem atau kode bebas.
- Tool request harus divalidasi sebelum dieksekusi.
- Terapkan timeout dan batas jumlah pemanggilan tool per turn.
- Hasil tool diperlakukan sebagai data tidak tepercaya, bukan instruksi untuk mengubah kebijakan sistem.
- Tool gagal atau timeout tidak boleh membuat percakapan utama menggantung tanpa batas.

### 12.3 Wikipedia dan pencarian eksternal

Wikipedia API pernah direncanakan sebagai knowledge provider awal, dengan pencarian berdasarkan bahasa target dan pembatasan panjang konteks sebelum diberikan ke LLM. Rencana juga mencakup penanganan halaman tidak ditemukan, disambiguasi, timeout, dan API error.

Pencarian web umum atau berita dapat menjadi tool terpisah. Ruang lingkup dan provider akhirnya belum dikunci.

Pengambilan knowledge sebaiknya tidak menjadi ketergantungan wajib untuk percakapan biasa. Jika tool tidak dibutuhkan, tutor harus tetap bisa menjawab langsung.

---

## 13. Persistence dan Data Model

SQLite direncanakan sebagai storage awal karena kebutuhan demo dan penggunaan personal masih sederhana.

### 13.1 Entitas konseptual

```mermaid
erDiagram
    SESSION ||--|| SESSION_CONFIG : has
    SESSION ||--o{ TURN : contains
    TURN ||--o{ CORRECTION : produces
    SESSION ||--o| SESSION_SUMMARY : has

    SESSION {
        string id PK
        string status
        datetime created_at
        datetime updated_at
    }

    SESSION_CONFIG {
        string session_id PK,FK
        string native_language
        string target_language
        string jlpt_level
        text persona_input
        json persona_config
    }

    TURN {
        string id PK
        string session_id FK
        int turn_number
        text user_message
        text tutor_reply
        datetime created_at
    }

    CORRECTION {
        string id PK
        string turn_id FK
        string category
        string severity
        string priority
        int priority_rank
        text original
        text corrected
        text explanation
        float confidence
        datetime created_at
    }

    SESSION_SUMMARY {
        string id PK
        string session_id FK
        text summary
        datetime updated_at
    }
```

### 13.2 Prinsip penyimpanan

- Simpan konfigurasi session agar hasil turn dapat ditelusuri berdasarkan konfigurasi yang digunakan.
- Simpan pesan pengguna dan balasan tutor.
- Simpan seluruh correction items, termasuk yang tidak ditampilkan di tampilan ringkas.
- Setiap correction item terhubung ke `turnId`.
- Simpan ranking agar hasil yang sama dapat ditampilkan dengan urutan konsisten.
- Riwayat audio tidak disimpan pada rancangan awal; audio diproses untuk STT dan dibuang setelah tidak diperlukan.

### 13.3 Future correction notes

Fitur **Cek Koreksi** akan mengambil semua correction items berdasarkan `turnId`. Fitur ini belum termasuk implementasi awal CLI/Engine, tetapi model penyimpanan harus mendukungnya.

### 13.4 Riwayat dan konteks

Untuk mengurangi konteks yang dikirim ke LLM:

- Gunakan beberapa turn terbaru (*recent history*).
- Simpan rolling summary untuk konteks yang lebih lama ketika diperlukan.
- Simpan informasi profil atau pola kesalahan yang relevan setelah desain learning progress dibuat.

Jumlah turn dan strategi ringkasan belum dikunci.

---

## 14. Rencana Voice Pipeline (Tahap Setelah Text Engine)

Voice adalah bagian produk yang direncanakan, tetapi bukan prioritas implementasi pertama.

### 14.1 Rancangan alur suara

```mermaid
flowchart TD
    A[Browser Microphone] --> B[Audio Input]
    B --> C[VAD]
    C --> D[STT]
    D --> E[Language Tutor Engine]
    E --> F[TTS]
    F --> G[Browser Audio Playback]
    G --> H[User can Interrupt]
```

### 14.2 Client

- Web/PWA merupakan pilihan client yang direncanakan.
- Akses mikrofon membutuhkan HTTPS atau localhost.
- Audio dikirim ke backend, dengan WebSocket sebagai rancangan transport awal.
- Client menerima status proses dan audio playback.
- Pengguna dapat menghentikan playback atau menginterupsi turn.

### 14.3 Speech-to-Text

Kandidat awal:

- `whisper.cpp`.
- Model multilingual berukuran kecil dan ter-quantize.
- Bahasa STT ditentukan dari konfigurasi session, bukan auto-detect.
- VAD seperti Silero dapat dievaluasi untuk mendeteksi segmen ucapan.

Hal yang perlu diuji:

- WER untuk bahasa Inggris/Indonesia jika bahasa tersebut ditambahkan.
- CER untuk bahasa Jepang.
- Kemampuan STT mempertahankan kesalahan grammar dan pilihan kata pengguna.
- Latency dan penggunaan RAM/CPU.

Whisper dapat menormalkan atau memperbaiki transkripsi sehingga kesalahan asli pengguna berpotensi hilang. Untuk evaluasi koreksi, simpan hasil transkripsi mentah sebelum proses normalisasi apa pun.

### 14.4 Text-to-Speech

Kandidat awal:

- `edge-tts` untuk eksperimen seluruh bahasa yang direncanakan.
- Kokoro-TTS untuk uji A/B kualitas suara bahasa Jepang.

Catatan `edge-tts`:

- Membutuhkan internet.
- Merupakan library tidak resmi.
- Teks dikirim ke layanan Microsoft untuk proses suara.
- Jangan menganggapnya sebagai fondasi jangka panjang tanpa mengevaluasi privasi, ketergantungan, dan stabilitas.

### 14.5 Interruption dan turn lifecycle

Pengguna tidak berbicara bersamaan dengan tutor, tetapi dapat menekan tombol interrupt/cancel saat tutor berbicara.

Rancangan status turn yang pernah dibahas:

- `THINKING`
- `TOOL_REQUESTED`
- `TOOL_RUNNING`
- `RESPONDING`
- `SPEAKING`
- `INTERRUPTED`
- `COMPLETED`
- `FAILED`

Setiap turn suara sebaiknya memiliki `turnId`. Ketika turn dibatalkan:

- Client menghentikan playback.
- Backend menerima sinyal pembatalan.
- Request LLM/TTS dihentikan jika provider mendukung cancellation.
- Hasil lama yang datang terlambat tidak boleh menimpa status turn terbaru.
- Temporary audio dibersihkan setelah selesai atau gagal.

---

## 15. Infrastruktur dan Batas Perangkat

### 15.1 Perangkat rencana

Spesifikasi server yang sedang dipertimbangkan:

| Komponen | Rencana |
|---|---|
| CPU | Intel Core i5 Gen 11 (perkiraan kandidat) |
| RAM | 8 GB |
| OS | Ubuntu Server |
| AI inference | Kombinasi API eksternal dan kemungkinan model lokal ringan |

Hardware belum dinyatakan final.

### 15.2 Prinsip deployment

- Jangan mengasumsikan seluruh AI berjalan lokal.
- BYOK/API eksternal merupakan jalur pengembangan awal yang realistis.
- Model lokal hanya dipilih setelah benchmark kualitas, latency, dan penggunaan resource.
- Jika memakai inference lokal, pertimbangkan runtime sebagai proses terpisah dari backend utama.
- Sediakan pengaturan thread dan batas resource agar STT, LLM, dan service lain tidak saling menghabiskan CPU/RAM.

### 15.3 Backend framework

Bun + ElysiaJS dan Go pernah dipertimbangkan.

Bun + ElysiaJS merupakan kandidat yang menarik karena proyek akan banyak bereksperimen dengan prompt, orchestration, dan kontrak TypeScript. Go juga tetap layak untuk concurrency dan efisiensi resource.

**Framework backend belum dikunci.** Keputusan sebaiknya dibuat berdasarkan kebutuhan implementasi dan benchmark sederhana, bukan klaim bahwa satu runtime pasti mempercepat seluruh pipeline AI. Latency total juga dipengaruhi STT, LLM, TTS, jaringan, dan provider eksternal.

---

## 16. Testing dan Evaluasi

Kualitas koreksi merupakan fokus evaluasi utama.

### 16.1 Dataset awal

Dataset awal yang diusulkan berisi minimal 50 kasus bahasa Jepang.

| Kelompok kasus | Jumlah awal |
|---|---:|
| Kalimat benar | 10 |
| Grammar error | 10 |
| Vocabulary / particle error | 10 |
| Naturalness / register | 10 |
| Ambiguous sentence | 10 |
| **Total** | **50** |

Dataset harus memiliki expected result, konteks yang diperlukan, dan alasan penilaian. Komposisi ini adalah baseline pengujian, bukan batas akhir dataset.

### 16.2 Metrik evaluasi

| Metrik | Tujuan |
|---|---|
| Correction Precision | Mengukur proporsi temuan koreksi yang benar |
| False Correction Rate | Mengukur seberapa sering tutor mengoreksi kalimat yang sebenarnya dapat diterima |
| Error Detection Rate | Mengukur kesalahan yang berhasil ditemukan |
| Ambiguity Handling | Mengukur kemampuan menghindari asumsi yang tidak didukung konteks |
| Priority Quality | Mengukur apakah temuan yang lebih berdampak diberi prioritas lebih tinggi |
| Persona Adherence | Mengukur kesesuaian gaya respons dengan persona session |
| Output Validity | Mengukur keberhasilan menghasilkan output yang sesuai schema |
| Latency | Mengukur waktu pemrosesan setiap tahap dan total turn |

Hasil evaluasi bahasa Jepang sebaiknya dinilai menggunakan rubrik dan ditinjau manusia, karena banyak penggunaan bahasa bergantung pada konteks.

### 16.3 Pengujian backend dan Engine

- Unit test untuk ranking dan policy koreksi.
- Schema test untuk input/output.
- Integration test untuk LLM provider.
- Regression test menggunakan dataset yang sama setiap perubahan prompt/model.
- Uji persona menggunakan input yang bervariasi.
- Uji error handling untuk output JSON rusak, timeout, dan provider error.
- Uji penyimpanan agar seluruh koreksi tersimpan, termasuk yang tidak masuk daftar tampilan teratas.

### 16.4 Definition of Done — Language Tutor Engine v1

- [ ] Session dapat dibuat dengan native language, target language, dan level JLPT.
- [ ] Persona dapat diinput ketika session dibuat.
- [ ] Persona Processor menghasilkan konfigurasi/instruksi yang digunakan Prompt Builder.
- [ ] Pengguna dapat mengirim pesan teks melalui CLI.
- [ ] Engine memproses koreksi dan balasan dalam satu turn.
- [ ] Seluruh temuan koreksi dapat dikembalikan tanpa batas buatan pada Engine.
- [ ] Error dibedakan dari suggestion naturalness dan ambiguity.
- [ ] Penjelasan menyesuaikan level JLPT.
- [ ] Setiap correction item mempunyai priority.
- [ ] Output LLM divalidasi sebelum diterima sebagai hasil Engine.
- [ ] Riwayat turn dan semua correction items dapat disimpan.
- [ ] Dataset evaluasi dapat dijalankan ulang sebagai regression test.
- [ ] Hasil evaluasi dan kelemahan yang diketahui didokumentasikan.

---

## 17. Urutan Pengembangan

Urutan berikut mencerminkan prioritas teknis yang telah dibahas. Ini bukan jadwal deadline.

### Tahap 1 — Tutor Contract

- Definisikan session configuration.
- Definisikan input dan output Engine.
- Definisikan correction categories, severity, dan priority.
- Tentukan aturan ambiguity dan naturalness.

### Tahap 2 — Prompt Builder dan Persona

- Buat Core Identity.
- Buat template Learning Configuration untuk JLPT.
- Buat Correction Policy.
- Buat Persona Processor awal berbasis aturan/template.
- Gabungkan semua bagian melalui Prompt Builder.

### Tahap 3 — CLI dan LLM Integration

- Buat CLI untuk membuat session dan mengirim pesan.
- Implementasikan LLM Provider interface.
- Hubungkan API Provider terlebih dahulu.
- Tampilkan semua correction items dan tutor reply.
- Tambahkan mode debug untuk raw response, prompt, parsing, dan latency.

### Tahap 4 — Correction Evaluation

- Buat dataset minimal 50 kasus.
- Uji false correction dan error detection.
- Evaluasi ambiguity dan naturalness.
- Perbaiki prompt, schema, policy, dan ranking berdasarkan hasil.

### Tahap 5 — Session dan History

- Integrasikan SQLite.
- Simpan session configuration.
- Simpan turn dan seluruh correction items.
- Siapkan query berdasarkan `turnId` untuk mendukung fitur Cek Koreksi kelak.

### Tahap 6 — Controlled Tool Calling

- Tambahkan tool allowlist.
- Tambahkan tool executor dan permission check.
- Tambahkan knowledge provider awal bila diperlukan.
- Terapkan timeout, batas pemanggilan, dan validasi hasil tool.

### Tahap 7 — Voice Pipeline

- Tambahkan input audio dan VAD.
- Integrasikan STT.
- Hubungkan transkripsi dengan Language Tutor Engine.
- Integrasikan TTS.
- Implementasikan status turn dan interrupt.

### Tahap 8 — Web/PWA Client

- Buat session setup UI.
- Buat percakapan dan playback.
- Terapkan tampilan lima koreksi prioritas tertinggi.
- Tambahkan fitur Cek Koreksi untuk melihat semua temuan suatu pesan.

---

## 18. Risiko dan Hal yang Perlu Diperhatikan

| Risiko | Dampak | Mitigasi awal |
|---|---|---|
| LLM memberi false correction | Pengguna mempelajari bentuk yang salah atau kehilangan kepercayaan | Dataset kalimat benar, false correction metric, dan no-correction saat tidak yakin |
| Naturalness dianggap sebagai error | Kalimat valid salah dilabeli | Pisahkan `error` dan `suggestion` |
| Kalimat ambigu dipaksa menjadi satu arti | Koreksi salah konteks | Tandai ambiguity dan minta konteks |
| Persona menimpa aturan tutor | Fitur inti tidak konsisten | Pisahkan instruksi inti dan persona; validasi input persona |
| Prioritas tidak konsisten | Temuan penting tidak terlihat di ringkasan | Evaluasi priority ranking terhadap dataset berlabel |
| Model kecil menghasilkan JSON tidak valid | Engine gagal memproses output | Schema validation, retry terbatas, dan fallback |
| Whisper menormalkan ucapan | Bukti kesalahan pengguna hilang | Simpan transkripsi mentah dan evaluasi verbatim retention |
| Beban CPU/RAM terlalu tinggi | Latency buruk atau proses gagal | Benchmark, model quantized, sidecar runtime, dan batas thread |
| TTS eksternal tidak tersedia | Respons suara gagal | Timeout, fallback, dan pesan kegagalan yang jelas |
| Knowledge tool lambat/gagal | Percakapan tertunda | Timeout, fallback, dan tool tidak wajib untuk turn biasa |

---

## 19. Keputusan yang Belum Final

Hal-hal berikut belum dikunci dan perlu diputuskan setelah eksperimen atau saat tahap implementasinya mendekat.

1. Framework backend final: Bun + ElysiaJS atau Go.
2. Spesifikasi server final.
3. Model LLM lokal dan quantization yang benar-benar kompatibel.
4. Provider LLM API yang digunakan untuk pengembangan awal.
5. Jumlah retry dan strategi fallback ketika output LLM tidak valid.
6. Metode dan rubrik final untuk menghitung correction priority.
7. Aturan confidence threshold; confidence belum boleh menjadi satu-satunya dasar penerimaan koreksi.
8. Referensi data JLPT dan cara memetakan kosakata/grammar ke level.
9. Apakah Persona Processor akan selalu berbasis template atau kelak memakai LLM untuk normalisasi.
10. Provider STT final, ukuran model, dan konfigurasi VAD.
11. Pilihan TTS final, termasuk hasil perbandingan edge-tts dan Kokoro untuk bahasa Jepang.
12. Provider knowledge search untuk Wikipedia dan web search.
13. Detail API/backend transport untuk client web dan voice streaming.
14. Kebijakan penyimpanan dan retensi data ketika voice pipeline diterapkan.

---

## 20. Fitur yang Ditunda

Fitur-fitur berikut belum menjadi bagian dari Language Tutor Engine v1:

- Voice input dan output.
- Pronunciation scoring atau feedback pelafalan.
- Percakapan full-duplex.
- Catatan koreksi melalui tombol **Cek Koreksi** pada UI.
- Learning analytics dan dashboard perkembangan.
- Vocabulary progress atau personal learning profile yang lebih lengkap.
- Fine-tuning model LLM atau Whisper.
- Kurikulum pembelajaran otomatis.
- Knowledge search yang lebih luas dan fitur berita real-time.
- Sistem multi-user atau skala komersial.
- Moderasi topik yang kompleks di luar guard dasar.

Penundaan bukan berarti semua fitur tersebut dibatalkan. Fitur tersebut akan dipertimbangkan setelah kebutuhan dan kualitas Engine v1 terbukti.

---

## 21. Prinsip Desain yang Perlu Dipertahankan

1. **Text-first:** kualitas Tutor Engine dibuktikan sebelum kompleksitas voice ditambahkan.
2. **Correction quality over correction quantity:** lebih baik tidak mengoreksi ketika tidak yakin daripada memberikan koreksi yang salah.
3. **Error is not suggestion:** kesalahan bahasa harus dipisahkan dari alternatif gaya dan naturalness.
4. **Engine is independent from presentation:** aturan tampilan tidak membatasi analisis atau penyimpanan.
5. **Persona is configurable, core policy is controlled:** pengguna dapat mengatur gaya tutor, tetapi tidak mengambil alih kebijakan inti.
6. **Provider independence:** Engine tidak bergantung pada satu vendor LLM atau runtime.
7. **Validate model output:** respons LLM selalu dianggap output eksternal yang harus divalidasi.
8. **Measure before optimizing:** keputusan performa dibuat berdasarkan benchmark, bukan asumsi.
9. **Keep the critical path simple:** modularitas digunakan untuk menjaga perubahan tetap terisolasi, bukan untuk menambah infrastruktur yang belum diperlukan.

---

## 22. Glosarium

| Istilah | Arti dalam konteks Langtutor |
|---|---|
| Language Tutor Engine | Komponen inti yang mengelola analisis bahasa dan balasan tutor |
| Turn | Satu siklus input pengguna dan respons tutor |
| Inline correction | Koreksi yang dihasilkan pada turn yang sama dengan pesan pengguna |
| Naturalness | Tingkat kealamian ungkapan dalam konteks tertentu |
| Register | Tingkat formalitas atau gaya bahasa |
| Ambiguity | Kondisi ketika makna belum dapat dipastikan dari konteks yang tersedia |
| Priority | Urutan kepentingan temuan koreksi |
| Severity | Klasifikasi sifat temuan: error, suggestion, atau ambiguous |
| Persona | Gaya komunikasi tutor yang diminta pengguna |
| Persona Processor | Modul yang mengolah deskripsi persona menjadi konfigurasi prompt |
| Prompt Builder | Modul yang menyusun instruksi dan konteks untuk LLM |
| LLM Provider | Abstraksi untuk mengakses model melalui API atau runtime lokal |
| STT | Speech-to-Text, mengubah ucapan menjadi teks |
| TTS | Text-to-Speech, mengubah teks menjadi suara |
| VAD | Voice Activity Detection, mendeteksi aktivitas/segmen suara |
| BYOK | Bring Your Own Key, pengguna menyediakan API key sendiri |
| Sidecar | Proses pendukung yang berjalan terpisah dari backend utama |

---

## 23. Status Dokumen

Dokumen ini adalah baseline rancangan Langtutor berdasarkan keputusan dan diskusi yang sudah dilakukan. Dokumen belum menjadi spesifikasi implementasi final untuk semua modul.

Ketika keputusan baru dibuat:

- Perbarui tabel keputusan pada Bagian 3.
- Perbarui kontrak domain jika struktur data berubah.
- Tandai keputusan lama yang digantikan agar tidak terjadi konflik dokumentasi.
- Bedakan keputusan final, rekomendasi, eksperimen, dan fitur yang ditunda.

**Prioritas kerja saat dokumen ini dibuat: merancang dan membangun Language Tutor Engine berbasis teks melalui CLI.**
