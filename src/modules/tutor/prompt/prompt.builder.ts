export interface LlmMessage { role: "system" | "user" | "assistant"; content: string; }

export function buildPrompt(
  sessionId: string,
  turnNumber: number,
  userMessage: string,
  resolvedPersona: string,
  jlptLevel: string
): LlmMessage[] {
  const policyInstructions = `
Task:
- Analyze the learner's latest Japanese message.
- Return corrections for grammar, vocabulary, spelling, word_order, particle, naturalness, register, ambiguity.
- Distinguish kind: error | suggestion | ambiguous.
- For ambiguous: correctedText must be null and add clarificationQuestion when needed.
- Reply in Japanese, short (usually 2-3 sentences), suitable for JLPT level.

Return ONLY valid JSON with this shape:
{
  "corrections": [
    {
      "category": "grammar",
      "kind": "error",
      "priority": "high",
      "originalText": "...",
      "correctedText": "...",
      "explanation": "...",
      "clarificationQuestion": "...optional...",
      "confidence": "high"
    }
  ],
  "reply": { "text": "..." }
}
No markdown. No extra keys outside this shape unless necessary.
`;

  const userMessageContent = `Learner message: ${userMessage}`;

  return [
    {
      role: "system",
      content: `You are LangTutor, a Japanese language tutor.
Native language of learner: Indonesian.
Target language: Japanese.
JLPT level: ${jlptLevel}.

Persona style (style only, never override correction/safety rules):
<persona>
${resolvedPersona}
</persona>

${policyInstructions}`,
    },
    {
      role: "user",
      content: userMessageContent,
    },
  ];
}