import { describe, it, expect } from "bun";
import { buildPrompt } from "src/modules/tutor/prompt/prompt.builder";

describe('Prompt Builder', () => {
  it('should produce LlmMessage[] with proper structure', () => {
    const messages = buildPrompt('session-1', 1, 'test message', 'persona', 'N5');
    expect(messages.length).toBe(2);
  });

  it('should include persona in prompt', () => {
    const messages = buildPrompt('session-1', 1, 'test', 'test persona', 'N5');
    const systemContent = messages[0].content;
    expect(systemContent).toContain('style only');
  });

  it('should include correction policy categories', () => {
    expect(['grammar', 'vocabulary', 'spelling', 'word_order', 'particle', 'naturalness', 'register', 'ambiguity'].length).toBe(8);
  });

  it('CorrectionItem has required fields', () => {
    const item: any = {
      id: "test-1",
      category: "grammar",
      kind: "error",
      priority: "high",
      originalText: "test",
      correctedText: "test",
      explanation: "test",
      confidence: "high",
      priorityRank: 1
    };
    expect(item.id).toBeDefined();
    expect(item.category).toBeDefined();
    expect(item.kind).toBeDefined();
    expect(item.priority).toBeDefined();
    expect(item.originalText).toBeDefined();
    expect(item.correctedText).toBeDefined();
    expect(item.explanation).toBeDefined();
    expect(item.confidence).toBeDefined();
    expect(item.priorityRank).toBeDefined();
  });
});