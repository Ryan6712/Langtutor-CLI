# Langtutor — Language Tutor Contract

**Versi:** 0.1 (Draft)  
**Status:** Draft untuk diskusi teknis  
**Fokus:** Text-first Language Tutor Engine, CLI sebagai interface pertama  
**Bahasa awal:** Indonesian → Japanese

> Dokumen ini mendefinisikan kontrak data dan tanggung jawab antara Session, Tutor Engine, Correction Engine, Persona Processor, Prompt Builder, LLM Provider, dan interface. Kontrak dibuat netral terhadap framework backend maupun provider/model LLM.

---

## 1. Tujuan

Language Tutor Contract menjadi kesepakatan bentuk data yang digunakan ketika satu turn percakapan diproses.

Kontrak ini harus mendukung:

1. Session dengan bahasa native, target language, level JLPT, dan persona tutor.
2. Input teks pengguna untuk satu turn.
3. Analisis seluruh temuan koreksi tanpa batas jumlah pada level Engine.
4. Pembedaan kesalahan objektif, saran naturalness/register, dan kalimat ambigu.
5. Balasan tutor dalam bahasa target, dengan kompleksitas yang disesuaikan dengan level JLPT.
6. Penyimpanan semua hasil koreksi berdasarkan turn.
7. Penggunaan ulang hasil yang sama oleh CLI dan web UI.
8. Pengembangan voice pipeline di masa depan tanpa mengubah kontrak inti percakapan.

## 2. Prinsip Desain

- **Text-first:** kontrak awal menerima teks, bukan audio.
- **One user message = one tutor turn:** setiap pesan pengguna dianalisis dan menghasilkan satu hasil turn.
- **Analyze all, display by policy:** Engine tidak membatasi jumlah temuan. Interface menentukan berapa banyak yang ditampilkan.
- **Priority-based:** setiap temuan yang valid diberi prioritas agar interface dapat memilih temuan terpenting.
- **Error ≠ suggestion:** kesalahan bahasa harus dibedakan dari saran agar kalimat lebih natural.
- **Ambiguity is valid output:** jika konteks tidak cukup, Engine boleh meminta klarifikasi daripada menebak koreksi.
- **Persona does not override tutor rules:** persona memengaruhi gaya komunikasi, bukan menghapus kewajiban koreksi atau mengubah kontrak output.
- **Provider-independent:** domain contract tidak bergantung pada bentuk API dari vendor LLM.
- **Persist before presentation:** hasil turn dan semua koreksi disimpan; tampilan boleh menyaring hasil tanpa menghapus data.

## 3. Batas Lingkup v0.1

### Termasuk

- Session configuration.
- Input teks dan konteks percakapan.
- Persona input dan hasil normalisasinya.
- Koreksi grammar, vocabulary, spelling, word order, particle, naturalness, register, dan ambiguity.
- Tutor reply.
- Priority ranking.
- Penyimpanan correction items per turn.
- CLI output untuk melihat seluruh hasil.

### Belum termasuk

- Speech-to-text (STT), text-to-speech (TTS), streaming audio, dan interrupt.
- Pronunciation assessment.
- Web UI dan tombol **Cek Koreksi**.
- Halaman catatan/riwayat koreksi.
- Profil pembelajaran lintas session dan learning analytics.
- Tool calling / pencarian Wikipedia atau internet.
- Penentuan level JLPT otomatis atau placement test.
- Sistem latihan, kurikulum, dan progress tracking.

---

## 4. Domain Types — **Source of Truth for Active Sprint**
> **Catatan:** Istilah di bawah adalah *active contract*.  
> Jika ada perbedaan dengan `LANGTUTOR_TECHNICAL_DESIGN.md`, Dokumen ini (v0.1) yang mengikat.  
> Rincian perbedaan: lihat tabel "Mapping istilah" di bawah.

| Istilah | Dari Kontrak ini | Dari Technical Design | Catatan |
|---|---|---|---|
| `category` | ✅ | `type` | Kita gunakan `category`. |
| `kind` | ✅ | `severity` | Kita gunakan `kind`. |
| `originalText` | ✅ | `original` | Kita gunakan `originalText`. |
| `correctedText` | ✅ (nullable) | `corrected` | Kita gunakan `correctedText`. |
| `explanation` | ✅ | — | Tersebut. |
| `priorityRank` | ✅ | `priorityRank` | Sama. |
| `confidence` | ✅ | `confidence` | Sama. |
| `category` enum | fixed list 8 | bisa lebih luas | kita stabilkan ke 8 ini. |

Klausa: `error/suggestion/ambiguous` didefinisikan di sini; tidak boleh dioverride di code lain tanpa update kontrak.

---

## 5. Session configuration (unchanged section)

### 4.1 Primitive types

```ts
export type LanguageCode = "id" | "ja" | "en";

export type JLPTLevel = "N5" | "N4" | "N3" | "N2" | "N1";

export type SessionStatus = "active" | "completed" | "archived";

export type CorrectionCategory =
  | "grammar"
  | "vocabulary"
  | "spelling"
  | "word_order"
  | "particle"
  | "naturalness"
  | "register"
  | "ambiguity";

// Menggambarkan sifat temuan, bukan tingkat kepentingannya.
export type CorrectionKind =
  | "error"       // Kesalahan bahasa yang perlu diperbaiki.
  | "suggestion"  // Bentuk awal masih dapat diterima, tetapi ada alternatif.
  | "ambiguous";  // Makna/konteks belum cukup untuk menentukan koreksi.

export type CorrectionPriority =
  | "critical"
  | "high"
  | "medium"
  | "low";

export type ConfidenceLevel = "low" | "medium" | "high";
```

`LanguageCode` saat ini dibatasi ke bahasa yang pernah dibahas dalam rancangan Langtutor. Implementasi dapat memperluasnya ketika dukungan bahasa lain benar-benar ditambahkan.

### 4.2 Session configuration

Konfigurasi pembelajaran dan persona ditetapkan ketika session dibuat. Untuk v0.1, konfigurasi ini dianggap tetap selama session berlangsung.

```ts
export interface SessionConfig {
  nativeLanguage: LanguageCode;
  targetLanguage: LanguageCode;
  jlptLevel: JLPTLevel;

  // Opsional. Jika tidak diberikan, gunakan defaultPersona dari code.
  personaInput?: string;

  // Persona final yang dipakai Prompt Builder setelah default/override diterapkan.
  resolvedPersona: string;
}

export interface TutorSession {
  id: string;
  status: SessionStatus;
  config: SessionConfig;
  createdAt: string;
}

// Contoh lokasi konsep; nilai aktual ditentukan oleh aplikasi.
const DEFAULT_TUTOR_PERSONA =
  "You are a friendly and supportive Japanese language conversation tutor.";

function resolvePersona(userPersona?: string): string {
  const customPersona = userPersona?.trim();
  return customPersona && customPersona.length > 0
    ? customPersona
    : DEFAULT_TUTOR_PERSONA;
}
```

Catatan:

- `personaInput` bersifat opsional dan menyimpan teks asli pengguna jika diberikan.
- Aplikasi memiliki `DEFAULT_TUTOR_PERSONA` di code sebagai persona bawaan.
- Saat session dibuat, aplikasi memilih persona final: gunakan input pengguna jika ada dan tidak kosong; jika tidak, gunakan default.
- `resolvedPersona` adalah persona final yang diteruskan ke Prompt Builder/LLM. Input pengguna menggantikan default, bukan digabung otomatis dengannya.
- Pemilihan default/override ini adalah logika aplikasi yang deterministik; tidak membutuhkan panggilan LLM tambahan.
- Untuk v0.1, persona dapat berupa instruksi teks. Normalisasi menjadi atribut seperti tone/formality/humor dapat dipertimbangkan kemudian, tetapi bukan syarat kontrak awal.
- `createdAt` menggunakan ISO 8601 string pada batas API/CLI. Database boleh menggunakan tipe tanggal internal.

### 4.3 Conversation context

Context dikirim ke Tutor Engine agar LLM dapat memahami percakapan sebelumnya. Jangan mengirim seluruh riwayat tanpa batas; implementasi nantinya dapat menggunakan recent turns dan rolling summary.

```ts
export interface ConversationMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ConversationContext {
  recentMessages: ConversationMessage[];
  summary?: string;
}
```

Koreksi pada turn sebelumnya boleh disimpan sebagai data tersendiri. Belum diputuskan apakah seluruh koreksi sebelumnya ikut dimasukkan ke prompt atau hanya ringkasan kesalahan yang berulang.

---

## 5. Tutor Input Contract

Satu pesan pengguna menjadi satu permintaan pemrosesan.

```ts
export interface TutorInput {
  sessionId: string;
  turnId: string;
  turnNumber: number;
  userMessage: string;
  context: ConversationContext;
}
```

Tanggung jawab pemanggil (CLI/backend service):

- Memastikan session tersedia dan berstatus `active`.
- Mengambil konfigurasi session yang benar.
- Membuat `turnId` dan `turnNumber`.
- Mengirim pesan pengguna yang tidak kosong.
- Menyediakan konteks percakapan yang relevan.

Tutor Engine tidak perlu menerima ulang `nativeLanguage`, `targetLanguage`, `jlptLevel`, atau persona dalam setiap request jika semuanya sudah bisa diambil dari session. Engine menerima session/configuration snapshot sebagai dependency atau melalui application service.

---

## 6. Correction Result Contract

### 6.1 Correction item

```ts
export interface CorrectionItem {
  id: string;
  category: CorrectionCategory;
  kind: CorrectionKind;
  priority: CorrectionPriority;

  // Potongan teks pengguna yang menjadi dasar temuan.
  originalText: string;

  // null untuk temuan ambigu atau jika koreksi tidak dapat dipastikan.
  correctedText: string | null;

  // Penjelasan menggunakan bahasa target dengan kompleksitas sesuai JLPT.
  explanation: string;

  // Diisi jika tutor membutuhkan informasi tambahan dari pengguna.
  clarificationQuestion?: string;

  // Estimasi keyakinan model; bukan bukti bahwa koreksi pasti benar.
  confidence: ConfidenceLevel;

  // Posisi setelah ranking. Dimulai dari 1.
  priorityRank: number;
}
```

### 6.2 Aturan validasi correction item

| Kondisi | Aturan |
|---|---|
| `kind = error` | `correctedText` wajib berisi koreksi yang diajukan. |
| `kind = suggestion` | `correctedText` berisi alternatif; penjelasan harus menyebut bahwa ini saran, bukan kesalahan mutlak. |
| `kind = ambiguous` | `correctedText` harus `null`; `clarificationQuestion` harus tersedia bila konteks tambahan memang dibutuhkan. |
| `category = ambiguity` | Umumnya dipasangkan dengan `kind = ambiguous`. |
| Semua jenis | `originalText` tidak boleh kosong dan harus berasal dari pesan pengguna. |
| Semua jenis | `priorityRank` harus unik dalam satu turn. |

Catatan: kategori `ambiguity` dan `kind = ambiguous` saling berkaitan tetapi tidak identik. Misalnya, temuan grammar dapat ditandai ambigu jika konteks yang dibutuhkan untuk memilih bentuk yang benar belum tersedia. Aturan finalnya perlu diuji dengan dataset.

### 6.3 Priority guideline awal

| Priority | Panduan |
|---|---|
| `critical` | Kesalahan berpotensi mengubah makna secara signifikan atau menghambat pemahaman. |
| `high` | Kesalahan bahasa penting yang sebaiknya diperbaiki lebih dahulu, misalnya bentuk grammar, particle, atau vocabulary yang keliru. |
| `medium` | Kesalahan atau pilihan yang kurang tepat tetapi tidak terlalu mengganggu pemahaman. |
| `low` | Saran naturalness, variasi ungkapan, atau penyempurnaan kecil. |

Prioritas tidak boleh ditentukan hanya dari kategori. Kesalahan particle tidak otomatis selalu `high`, dan naturalness tidak otomatis selalu `low`; dampak terhadap makna dan konteks tetap perlu diperhatikan.

Ranking sebaiknya stabil: urutkan dari prioritas tertinggi, lalu pertimbangkan dampak terhadap makna, relevansi dengan level belajar, dan confidence. Jika dua item setara, urutan kemunculan dalam pesan dapat menjadi tie-breaker.

---

## 7. Tutor Reply Contract

```ts
export interface TutorReply {
  text: string;
}
```

Aturan awal:

- Balasan menggunakan bahasa target, yaitu bahasa Jepang pada konfigurasi pertama.
- Balasan conversational dan umumnya sekitar 2–3 kalimat.
- Kompleksitas kosakata dan grammar disesuaikan dengan JLPT level session.
- Persona mengatur tone, tingkat formalitas, humor, dan gaya interaksi.
- Persona tidak boleh menghilangkan kewajiban koreksi inline.
- Jika input ambigu dan menghambat pemahaman, tutor dapat memasukkan pertanyaan klarifikasi secara natural ke dalam reply.

Batas 2–3 kalimat merupakan pedoman produk, bukan aturan kaku untuk semua keadaan. Misalnya, pertanyaan klarifikasi singkat mungkin hanya membutuhkan satu kalimat.

---

## 8. Full Tutor Turn Result

Ini adalah hasil utama yang dikembalikan oleh Tutor Engine kepada application layer.

```ts
export interface TutorTurnResult {
  sessionId: string;
  turnId: string;
  turnNumber: number;

  userMessage: string;
  corrections: CorrectionItem[];
  reply: TutorReply;

  createdAt: string;
}
```

Ketentuan:

- `corrections` berisi semua temuan yang lolos validasi; tidak ada batas jumlah pada level Engine.
- `corrections` sudah memiliki `priorityRank`.
- `reply` selalu merupakan balasan conversational tutor, bukan gabungan seluruh catatan koreksi.
- Hasil ini menjadi sumber data yang sama untuk penyimpanan, CLI, dan web UI.

---

## 9. Display Policy — Bukan Bagian dari Tutor Engine

Strategi yang disepakati adalah **Priority-Based**.

| Interface | Kebijakan tampilan |
|---|---|
| CLI awal | Dapat menampilkan seluruh correction items. |
| Web conversation (future) | Menampilkan maksimal 5 item teratas berdasarkan `priorityRank`. |
| Cek Koreksi (future) | Mengambil dan menampilkan seluruh correction items untuk `turnId` terkait. |

Contoh fungsi presentasi:

```ts
export function selectVisibleCorrections(
  corrections: CorrectionItem[],
  limit = 5,
): CorrectionItem[] {
  return [...corrections]
    .sort((a, b) => a.priorityRank - b.priorityRank)
    .slice(0, limit);
}
```

Fungsi tersebut milik presentation/application layer, bukan Correction Engine. Jangan melakukan `slice(0, 5)` sebelum hasil disimpan.

Fitur **Cek Koreksi** belum termasuk implementasi v0.1. Namun, penyimpanan berdasarkan `turnId` harus memungkinkan fitur ini ditambahkan tanpa meminta LLM menganalisis ulang pesan.

---

## 10. Application Flow

```mermaid
sequenceDiagram
    participant CLI
    participant Session as Session Service
    participant Engine as Tutor Engine
    participant Persona as Persona Processor
    participant Prompt as Prompt Builder
    participant LLM as LLM Provider
    participant Validator as Output Validator
    participant Store as Turn/Correction Store

    CLI->>Session: Get active session
    Session-->>CLI: Session + config + persona
    CLI->>Engine: TutorInput + session snapshot
    Engine->>Persona: Load normalized persona config
    Persona-->>Engine: PersonaConfig
    Engine->>Prompt: Build prompt from config + context
    Prompt-->>Engine: LLM messages/instructions
    Engine->>LLM: Generate structured tutor output
    LLM-->>Engine: Raw model output
    Engine->>Validator: Parse and validate output
    Validator-->>Engine: Validated corrections + reply
    Engine->>Store: Save turn and all corrections
    Store-->>Engine: Persisted result
    Engine-->>CLI: TutorTurnResult
    CLI->>CLI: Render reply + all corrections
```

Catatan:

- Diagram ini menunjukkan alur konseptual. Implementasi boleh menyatukan beberapa class/service selama tanggung jawabnya tetap terpisah.
- Persona resolution dilakukan saat session dibuat: default dari code digunakan kecuali pengguna memberikan persona sendiri.
- `resolvedPersona` disimpan sebagai bagian dari snapshot konfigurasi session agar tidak berubah di tengah session.
- Belum diperlukan Persona Processor berbasis LLM. Jika kelak ada normalisasi persona yang lebih kompleks, hasilnya harus tetap dibatasi oleh aturan inti tutor.
- Prompt Builder menyusun instruksi dari konfigurasi session, `resolvedPersona`, correction policy, conversation context, dan output contract.
- LLM Provider hanya menangani komunikasi dengan model. Ia tidak menentukan aturan domain penyimpanan atau tampilan.
- Jika output invalid, application layer perlu menangani kegagalan parsing/validasi, misalnya dengan satu kali retry terkontrol atau mengembalikan error. Kebijakan retry final belum ditentukan.

---

## 11. LLM Structured Output (Internal Contract)

LLM diharapkan mengembalikan data yang dapat dipetakan menjadi bentuk berikut. Ini adalah bentuk output model, bukan DTO yang langsung dipercaya tanpa validasi.

```json
{
  "corrections": [
    {
      "category": "grammar",
      "kind": "error",
      "priority": "high",
      "originalText": "昨日、学校に行く。",
      "correctedText": "昨日、学校に行った。",
      "explanation": "昨日のことなので、過去形を使います。",
      "confidence": "high"
    },
    {
      "category": "naturalness",
      "kind": "suggestion",
      "priority": "low",
      "originalText": "昨日、学校に行った。",
      "correctedText": "昨日、学校へ行ったよ。",
      "explanation": "友達との会話では、この表現も自然です。",
      "confidence": "medium"
    }
  ],
  "reply": {
    "text": "そうなんだ！学校で何をしたの？"
  }
}
```

Perlu diperhatikan:

- `id`, `priorityRank`, `sessionId`, `turnId`, `turnNumber`, dan timestamp dibuat oleh aplikasi, bukan LLM.
- Backend harus memvalidasi enum, field wajib, tipe data, dan batas panjang.
- Jangan menganggap klaim `confidence` atau `priority` dari model selalu benar.
- Backend dapat menormalisasi priority/ranking setelah output model diterima.
- Output mentah model sebaiknya tersedia di debug log lokal selama pengembangan, tetapi jangan menyimpan API key atau data rahasia di log.

---

## 12. Error Contract

Untuk CLI v0.1, kegagalan sebaiknya dibedakan agar debugging tidak menebak-nebak sumber masalah.

```ts
export type TutorErrorCode =
  | "SESSION_NOT_FOUND"
  | "SESSION_NOT_ACTIVE"
  | "INVALID_TUTOR_INPUT"
  | "LLM_PROVIDER_ERROR"
  | "LLM_TIMEOUT"
  | "LLM_INVALID_OUTPUT"
  | "OUTPUT_VALIDATION_FAILED"
  | "PERSISTENCE_ERROR";

export interface TutorError {
  code: TutorErrorCode;
  message: string;
  retryable: boolean;
}
```

Error dari provider sebaiknya dipetakan ke error domain/application yang stabil. CLI boleh menampilkan detail teknis tambahan dalam mode debug.

---

## 13. Persistence Minimum

Tabel/entitas minimal yang didukung kontrak ini:

### Session

- `id`
- `status`
- `native_language`
- `target_language`
- `jlpt_level`
- `persona_input`
- `persona_config`
- `created_at`

### Turn

- `id`
- `session_id`
- `turn_number`
- `user_message`
- `tutor_reply`
- `created_at`

### Correction

- `id`
- `turn_id`
- `category`
- `kind`
- `priority`
- `original_text`
- `corrected_text`
- `explanation`
- `clarification_question`
- `confidence`
- `priority_rank`

Saran constraint/index:

- Unique `(session_id, turn_number)`.
- Index `turn_id` pada Correction agar seluruh koreksi satu turn mudah diambil.
- Foreign key Correction → Turn dan Turn → Session.
- Simpan semua correction items dalam transaksi yang sama dengan turn result jika memungkinkan, agar hasil satu turn tidak tersimpan sebagian.

---

## 14. CLI Output Contract

CLI awal harus dapat menampilkan:

1. Informasi session aktif: bahasa, target, JLPT, dan persona.
2. Pesan pengguna.
3. Semua correction items, diurutkan berdasarkan `priorityRank`.
4. Tutor reply.
5. Status penyimpanan turn.

Mode debug (opsional saat development):

- Final prompt/messages yang dikirim ke LLM.
- Raw LLM response.
- Parsed output.
- Hasil validasi.
- Durasi LLM dan total durasi turn.

Jangan mencampur debug output dengan kontrak response domain. Debug adalah fasilitas CLI/development.

---

## 15. Draft Acceptance Criteria

Kontrak v0.1 dianggap siap dipakai untuk implementasi ketika:

- [ ] Session dapat dibuat dengan native language, target language, JLPT level, dan persona input.
- [ ] Persona input dapat dinormalisasi menjadi PersonaConfig.
- [ ] TutorInput dapat memuat pesan, session, turn identity, dan conversation context.
- [ ] TutorTurnResult memiliki corrections dan reply yang terpisah.
- [ ] CorrectionItem membedakan error, suggestion, dan ambiguous.
- [ ] CorrectionItem memiliki category, priority, confidence, dan priorityRank.
- [ ] Correction Engine tidak menerapkan batas maksimal jumlah temuan.
- [ ] Semua hasil koreksi dapat disimpan dan diambil berdasarkan turnId.
- [ ] CLI dapat menampilkan seluruh koreksi dan balasan tutor.
- [ ] Output dari LLM divalidasi sebelum dipetakan menjadi TutorTurnResult.
- [ ] Strategy menampilkan maksimal lima koreksi hanya berada di presentation layer untuk web UI mendatang.

---

## 16. Hal yang Belum Diputuskan

Bagian ini sengaja dibiarkan terbuka. Jangan menganggapnya sebagai keputusan final.

1. **Bahasa penjelasan koreksi:** rancangan saat ini menggunakan bahasa target (Jepang) dengan kompleksitas sesuai JLPT. Apakah penjelasan boleh memakai bahasa Indonesia ketika konsep terlalu sulit dijelaskan pada level Jepang pengguna?
3. **Jumlah correction item untuk satu potongan teks:** satu kalimat dapat menghasilkan beberapa temuan yang tumpang tindih. Belum ditentukan apakah item harus digabung atau boleh terpisah.
4. **Ambiguous output:** belum final apakah pertanyaan klarifikasi hanya muncul pada `TutorReply`, hanya `CorrectionItem.clarificationQuestion`, atau keduanya.
5. **Confidence dan priority:** belum diputuskan apakah sepenuhnya dihasilkan LLM lalu dinormalisasi backend, atau dihitung sebagian dengan aturan deterministik.
6. **Conversation context:** belum ditentukan jumlah recent messages dan kapan rolling summary dibuat.
7. **Retry/fallback:** belum ditentukan jumlah retry ketika JSON dari LLM invalid dan apa respons fallback-nya.
7. **Persona validation:** batas panjang, sanitasi, dan aturan penolakan untuk input persona yang ekstrem/perintah yang bertentangan perlu ditentukan.

---

## 17. Keputusan yang Sudah Disepakati

| Area | Keputusan |
|---|---|
| Produk awal | AI language tutor, voice-first sebagai arah produk, tetapi Engine dikembangkan text-first |
| Bahasa awal | Native Indonesian, target Japanese |
| Level belajar | JLPT N5–N1 |
| Koreksi | Inline pada setiap turn |
| Cakupan koreksi | Grammar, vocabulary, spelling, word order, naturalness, ambiguity; ditambah particle dan register untuk bahasa Jepang |
| Naturalness | Balanced; saran naturalness dibedakan dari kesalahan |
| Ambiguity | Tandai dan minta konteks jika perlu |
| Persona | Opsional per session; default disimpan sebagai konstanta/variabel di code dan dioverride oleh input pengguna jika tersedia; persona final dikirim ke LLM |
| Persona boundary | Tidak boleh mengubah aturan inti tutor |
| Correction display | Priority-Based |
| Batas Engine | Tidak dibatasi jumlah correction items |
| Web display mendatang | Maksimal 5 koreksi teratas |
| Koreksi lain | Tetap disimpan |
| Correction notes | Fitur mendatang melalui tombol Cek Koreksi; mengambil hasil tersimpan, bukan analisis ulang |
| Interface awal | CLI |
| Reply tutor | Umumnya 2–3 kalimat dalam bahasa target, disesuaikan JLPT dan persona |

---

**Arah berikutnya:** setelah bagian yang masih terbuka diputuskan, kontrak ini dapat dibekukan sebagai `Tutor Contract v1` dan diturunkan menjadi schema runtime, test fixtures, serta implementasi CLI.
