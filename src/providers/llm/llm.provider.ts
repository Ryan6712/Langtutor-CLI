export interface LlmMessage { role: "system" | "user" | "assistant"; content: string; }
export interface LlmRequest { messages: LlmMessage[]; }
export interface LlmResponse { rawText: string; }
export interface LlmProvider { generate(req: LlmRequest): Promise<LlmResponse>; }