const [command, ...args] = process.argv.slice(2);

async function main() {
  if (!command || command === "help") {
    console.log(`LangTutor CLI

Commands:
  session:create --jlpt N5 [--persona "..."]
  chat --session <sessionId>
  help`);
    return;
  }
  console.log("Unknown command:", command);
  process.exitCode = 1;
}

main().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});