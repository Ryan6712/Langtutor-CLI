export interface AppConfig {
  llmApiKey: string;
  llmBaseUrl: string;
  llmModel: string;
  dbPath: string;
}

export function loadConfig(): AppConfig {
  const llmApiKey = process.env.LLM_API_KEY?.trim();
  if (!llmApiKey) throw new Error("LLM_API_KEY is required");
  return {
    llmApiKey,
    llmBaseUrl: process.env.LLM_BASE_URL?.trim() || "https://api.openai.com/v1",
    llmModel: process.env.LLM_MODEL?.trim() || "gpt-4o-mini",
    dbPath: process.env.DB_PATH?.trim() || "./langtutor.db",
  };
}