import { LlmMessage, LlmRequest, LlmResponse, LlmProvider } from "./llm.provider.ts";
import { loadConfig } from "../../shared/config/env";

export class OpenAiCompatibleProvider implements LlmProvider {
  baseUrl: string;
  apiKey: string;
  model: string;

  constructor() {
    const config = loadConfig();
    this.baseUrl = config.llmBaseUrl;
    this.apiKey = config.llmApiKey;
    this.model = config.llmModel;
  }

  async generate(req: LlmRequest): Promise<LlmResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const res = await fetch(`${this.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: this.model,
          messages: req.messages,
          temperature: 0.2,
        }),
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`LLM error: ${res.status}`);
      }
      const data = await res.json() as any;
      const rawText = data?.choices?.[0]?.message?.content;
      if (typeof rawText !== "string") {
        throw new Error("LLM response missing message content");
      }
      return { rawText };
    } catch (e: any) {
      if (e.name === "AbortError") {
        throw new Error("LLM request timed out");
      }
      throw new Error("LLM request failed");
    } finally {
      clearTimeout(timer);
    }
  }
}