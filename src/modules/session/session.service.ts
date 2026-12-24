export function resolvePersona(userPersona?: string): string {
  const trimmed = userPersona?.trim();
  return trimmed ? trimmed : "You are a friendly and supportive Japanese language conversation tutor.";
}

export class SessionService {
  create(jlptLevel: string, persona?: string) {
    // Session creation logic
    return {
      id: "mock-id",
      config: {
        nativeLanguage: "id",
        targetLanguage: "ja",
        jlptLevel: jlptLevel,
        resolvedPersona: resolvePersona(persona)
      }
    };
  }
}