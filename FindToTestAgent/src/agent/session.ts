import { approveAll, CopilotClient } from "@github/copilot-sdk";
import type { CopilotSession } from "@github/copilot-sdk";
import { buildSystemMessage } from "../prompts/systemMessage.js";
import { filesystemTools } from "../tools/index.js";
import { dotnetSmellsTools } from "../tools/dotnetSmells.js";
import { dotnetTools } from "../tools/dotnetTools.js";
import { reportTools } from "../tools/reports.js";

const ALL_TOOLS = [
  ...filesystemTools,
  ...dotnetSmellsTools,
  ...dotnetTools,
  ...reportTools,
];

/**
 * Creates and configures a Copilot agent session for .NET repository analysis.
 *
 * @param client - An already-started CopilotClient instance.
 * @param repoPath - Absolute path to the .NET repository to analyze.
 * @returns A configured CopilotSession ready to receive analysis prompts.
 */
export async function createAnalysisSession(
  client: CopilotClient,
  repoPath: string
): Promise<CopilotSession> {
  const session = await client.createSession({
    model: "gpt-4.1",
    // Tools available to the model during the analysis
    tools: ALL_TOOLS,

    // System message defines the agent's identity and analysis instructions
    systemMessage: buildSystemMessage(),

    // Skills loaded from disk — contain severity rules and domain knowledge
    // that the SDK injects into each session automatically
    skillDirectories: ["./skills"],

    // Permission handler — approve all tool invocations without prompting the user.
    // Replace with a custom handler in production if interactive confirmation is needed.
    onPermissionRequest: approveAll,

    // Set the repository path as the working directory so relative paths in tools
    // are resolved correctly against the target repo.
    workingDirectory: repoPath,
  });

  return session;
}
