import { openDb } from "../storage/db";
import { loadConfig } from "../shared/config/env";
import * as readline from "node:readline";
import { Database } from "bun:sqlite";
import { SessionRepo } from "../storage/repositories/session.repo";
import { SessionService } from "../modules/session/session.service";
import { resolvePersona } from "../modules/session/persona";

const [command, ...args] = process.argv.slice(2);

function getFlagValue(flag, args) {
  const exact = args.find((a) => a.startsWith(flag + "="));
  if (exact) return exact.split("=")[1];
  const idx = args.indexOf(flag);
  return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : undefined;
}

async function main() {
  if (!command || command === "help") {
    console.log(`LangTutor CLI

Commands:
  session:create --jlpt N5 [--persona "..."]
  chat --session <sessionId>
  help`);
    return;
  }

  if (command === "session:create") {
    const jlpt = getFlagValue("--jlpt", args) || "N5";
    const persona = getFlagValue("--persona", args);

    const config = loadConfig();
    const db = openDb(config.dbPath);
    const repo = new SessionRepo(db);
    const service = new SessionService(repo, db);
    const session = service.create(jlpt, persona);

    console.log(`Session created
id: ${session.id}
native: ${session.config.nativeLanguage}
target: ${session.config.targetLanguage}
jlpt: ${session.config.jlptLevel}
persona: ${session.config.resolvedPersona}`);

    db.close();
    return;
  }

  if (command === "chat") {
    const sessionIdArg = getFlagValue("--session", args);

    const config = loadConfig();
    const db = openDb(config.dbPath);
    const repo = new SessionRepo(db);
    const session = repo.findById(sessionIdArg!);

    if (!session) {
      console.error("Session not found");
      process.exit(1);
    }

    console.log(`Session loaded
id: ${session.id}
native: ${session.config.nativeLanguage}
target: ${session.config.targetLanguage}
jlpt: ${session.config.jlptLevel}
persona: ${session.config.resolvedPersona}`);

    db.close();
    return;
  }

  console.log("Unknown command:", command);
  process.exitCode = 1;
}

main().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});