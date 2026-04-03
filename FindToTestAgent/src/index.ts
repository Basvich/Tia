import { resolve } from "path";
import { CopilotClient } from "@github/copilot-sdk";
import { createAnalysisSession } from "./agent/session.js";

async function runAnalysis(repoPath: string): Promise<void> {
  const absoluteRepoPath = resolve(repoPath);
  console.log(`[FindToTest] Starting analysis of: ${absoluteRepoPath}`);

  const client = new CopilotClient();
  await client.start();

  try {
    const session = await createAnalysisSession(client, absoluteRepoPath);

    const prompt = `Analyze the .NET repository located at: ${absoluteRepoPath}

Your goal is to identify the classes and functions that most need unit tests. Follow your analysis workflow:
1. Explore the repository structure and locate all .sln and .csproj files.
2. Find existing test projects to understand current coverage.
3. Run build and coverage analysis if possible.
4. Use static analysis tools to find untested public methods, high-complexity methods, God Classes, and complex exception handling.
5. Prioritize candidates based on the severity rules and architecture heuristics in your skills.
6. Produce a structured Markdown report and save it with save_analysis_report.

Begin now.`;

    console.log("[FindToTest] Sending analysis prompt to agent...");
    const result = await session.sendAndWait({ prompt });

    if (result) {
      console.log("\n[FindToTest] Analysis complete.");
      console.log("─".repeat(60));
      console.log(result.data.content);
    } else {
      console.warn("[FindToTest] Session ended without a final message.");
    }

    await session.disconnect();
  } finally {
    await client.stop();
  }
}

// ─── Entry point ────────────────────────────────────────────────────────────

const repoPath = process.argv[2];

if (!repoPath) {
  console.error("Usage: npx tsx src/index.ts <path-to-dotnet-repo>");
  process.exit(1);
}

runAnalysis(repoPath).catch((err) => {
  console.error("[FindToTest] Fatal error:", err);
  process.exit(1);
});