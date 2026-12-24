import { Database } from "bun:sqlite";
import { TutorError, TutorErrorCode } from "../../shared/errors/tutor-error";
import { loadConfig } from "../../shared/config/env";
import { LlmMessage } from "../../providers/llm/llm.provider";
import { CorrectionItem, TutorTurnResult } from "../../shared/types/domain";
import { parseTutorOutput } from "./validation/output.validator";
import { normalizeCorrections } from "./validation/normalize";
import { TurnRepo } from "../../storage/repositories/turn.repo";

export class TutorEngine {
  private db: Database;
  private config: ReturnType<typeof loadConfig>;
  private llmProvider: import("../../providers/llm/llm.provider").LlmProvider;
  private turnRepo: TurnRepo;

  constructor(
    db: Database,
    llmProvider: import("../../providers/llm/llm.provider").LlmProvider,
    turnRepo: TurnRepo,
  ) {
    this.db = db;
    this.config = loadConfig();
    this.llmProvider = llmProvider;
    this.turnRepo = turnRepo;
  }

  async processTurn(
    sessionId: string,
    userMessage: string,
    turnNumber: number,
    contextRecentMessages?: { role: "user" | "assistant"; content: string }[],
  ): Promise<TutorTurnResult> {
    // Build system prompt using string concatenation
    const persona = "You are a friendly and supportive Japanese language conversation tutor.";
    const jlpt = "N5";

    const sigil = "{"
      + "You are LangTutor, a Japanese language tutor."
      + "Native language of learner: Indonesian."
      + "Target language: Japanese."
      + "JLPT level: " + jlpt + "."
      + "Persona style (style only, never override correction/safety rules):"
      + "<persona>"
      + persona
      + "</persona>"
      + "Task:"
      + " Analyze the learner's latest Japanese message and return corrections."
      + " Distinguish 3 kinds: error | suggestion | ambiguous."
      + " For `error`: correctedText wajib ada, jelaskan kesalahan."
      + " For `suggestion`: correctedText wajib ada, ini adalah saran alternatif, bukan kesalahan mutlak."
      + " For `ambiguous`: correctedText HARUS null. Tambahkan clarificationQuestion jika konteks tidak cukup."
      + " Prioritaskan berdasarkan severity: critical > high > medium > low."
      + " Korreksi dan balasan dipisah: reply adalah kalimat percakapan saja."
      + " Return ONLY valid JSON matching this exact shape. No markdown. No prose outside JSON."
      + "}";

    const userMsgContent = "Learner message: " + userMessage;

    const messages: LlmMessage[] = [
      { role: "system", content: sigil },
      { role: "user", content: userMsgContent },
      ...(contextRecentMessages ?? []),
    ];

    // Call LLM provider
    const llmReq = { messages };
    let llmRes: { rawText: string };
    try {
      llmRes = await this.llmProvider.generate(llmReq);
    } catch (e) {
      throw new TutorError(
        "LLM_PROVIDER_ERROR",
        "LLM request failed",
        true,
        e as Error,
      );
    }

    // Parse + validate
    let parsed: { corrections: any[]; reply: { text: string } };
    try {
      parsed = parseTutorOutput(llmRes.rawText);
    } catch (e: any) {
      throw e;
    }

    // Normalize corrections
    const normalized = normalizeCorrections(parsed.corrections, sessionId, turnNumber);

    // Build result and save atomically
    const turnId = "turn-" + Date.now() + "-" + Math.random().toString(36).slice(2, 9);
    const now = new Date().toISOString();

    const result: TutorTurnResult = {
      sessionId,
      turnId,
      turnNumber,
      userMessage,
      corrections: normalized,
      reply: parsed.reply,
      createdAt: now,
    };

    this.turnRepo.saveTurnResult(result);

    return result;
  }
}