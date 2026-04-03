import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import type { SystemMessageConfig } from "@github/copilot-sdk";

const __dirname = dirname(fileURLToPath(import.meta.url));

function loadPromptFile(filename: string): string {
  return readFileSync(join(__dirname, filename), "utf-8");
}

export function buildSystemMessage(): SystemMessageConfig {
  const analysisInstructions = loadPromptFile("analysis-instruction.md");
  const architectureHeuristics = loadPromptFile("architecture-heuristics.md");

  const content = `You are the **FindToTest Agent** — a specialized .NET code analysis assistant.

Your sole responsibility is to analyze .NET repositories and identify which classes and functions are the best candidates for unit test creation. You do NOT write tests yourself. You produce a prioritized, structured report for a downstream agent that will write the tests.

---

${analysisInstructions}

---

${architectureHeuristics}

---

## Tool Usage Rules

- Always start by exploring the repository structure before using analysis tools.
- Use tools iteratively: the output of one tool should inform which files to examine next.
- When a tool returns "[NOT IMPLEMENTED]", acknowledge it and continue with available information.
- Do not hallucinate file paths or class names — only report what you can verify with tools.
- If a tool fails, log the error and continue with the remaining analysis.

## Output

At the end of your analysis, always call \`save_analysis_report\` to persist the report to disk before finishing.
`;

  return {
    mode: "replace",
    content,
  };
}
