import { processTurn } from "../src/modules/tutor/tutor.engine";
import { openDb } from "../src/storage/db";
import { Database } from "bun:sqlite";
import { TutorTurnResult, CorrectionItem } from "../src/shared/types/domain";
import { SessionRepo } from "../src/storage/repositories/session.repo";

describe('Chat Flow - 3 rounds in 1 session', () => {
  let db: Database;

  beforeAll(() => {
    // Ensure DB is clean
    try { require('fs').unlinkSync('./langtutor.db'); } catch (e) {}
  });

  it('should handle 3 consecutive turns in 1 session without UNIQUE constraint errors', async () => {
    // Open DB with migration
    db = openDb('./langtutor.db');
    const sessionRepo = new SessionRepo(db);
    
    // Create a session
    const session: any = {
      id: 'test-session-123',
      status: 'active',
      config: {
        nativeLanguage: 'id',
        targetLanguage: 'ja',
        jlptLevel: 'N5',
        personaInput: undefined,
        resolvedPersona: 'Test Tutor'
      },
      createdAt: new Date().toISOString()
    };
    
    sessionRepo.create(session);

    // Run 3 turns
    for (let i = 1; i <= 3; i++) {
      const result: TutorTurnResult = await processTurn(
        session.id,
        `Message ke-${i} tentang grammatik`,
        i
      );

      // Verify result structure
      expect(result).toBeDefined();
      expect(result.turnId).toBeDefined();
      expect(result.userMessage).toBe(`Message ke-${i} tentang grammatik`);
      expect(result.reply).toBeDefined();
      expect(result.reply.text).toBeDefined();
      expect(result.corrections).toBeDefined();
      expect(result.corrections.length).toBeGreaterThan(0);

      // Verify each turn has unique ID
      expect(result.turnId).not.toBeNull();
    }

    // Verify DB has exactly 3 turns
    const turns = db.query('SELECT * FROM turns').all();
    expect(turns.length).toBe(3);

    // Verify each turn has different turnNumber
    const turnNumbers = turns.map(t => t.turn_number);
    expect(new Set(turnNumbers).size).toBe(3); // all unique

    // Verify corrections exist for each turn
    const corrections = db.query('SELECT * FROM corrections').all();
    expect(corrections.length).toBe(3);

    // Each correction should have a unique turn_id
    const uniqueTurnIds = new Set(corrections.map(c => c.turn_id));
    expect(uniqueTurnIds.size).toBe(3);

    db.close();

    // Clean up
    try { require('fs').unlinkSync('./langtutor.db'); } catch (e) {}
  });
});