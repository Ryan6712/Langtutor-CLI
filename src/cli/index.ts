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

    console.log("session:create called with jlpt=" + jlpt + ", persona=" + persona);
    return;
  }

  console.log("Unknown command:", command);
  process.exitCode = 1;
}

main().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});