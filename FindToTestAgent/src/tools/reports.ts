import { defineTool } from "@github/copilot-sdk";
import { z } from "zod";

const NOT_IMPLEMENTED = (toolName: string, args: unknown) =>
  ({
    textResultForLlm: `[NOT IMPLEMENTED] ${toolName} — args: ${JSON.stringify(args)}. This tool will be implemented in a future step.`,
    resultType: "success" as const,
  });

/**
 * Saves the final analysis report to disk.
 * Called at the end of the agent's analysis to persist results.
 */
export const saveAnalysisReportTool = defineTool("save_analysis_report", {
  description:
    "Save the final test candidate analysis report to disk as a Markdown file. Call this at the very end of the analysis after all candidates have been identified and prioritized. Returns the path to the saved file.",
  parameters: z.object({
    content: z
      .string()
      .describe(
        "The full Markdown content of the report. Must include summary, HIGH/MEDIUM/LOW priority sections, and per-candidate details."
      ),
    outputPath: z
      .string()
      .optional()
      .describe(
        "Output file path. If omitted, saves to './outSamples/analysis-report-<timestamp>.md' in the current working directory."
      ),
  }),
  handler: async (args) => NOT_IMPLEMENTED("save_analysis_report", args),
});

/**
 * Extracts the list of test candidates from a report.
 * Used by downstream agents (e.g. the test-writing agent) to consume the report
 * without parsing the full Markdown.
 */
export const extractCandidatesSectionTool = defineTool(
  "extract_candidates_section",
  {
    description:
      "Parse a test candidate report (Markdown) and extract a structured list of candidates. Returns a JSON array with each candidate's class name, method name, file path, priority, and reason. Designed to be consumed by the test-generation agent.",
    parameters: z.object({
      reportContent: z
        .string()
        .optional()
        .describe(
          "Raw Markdown content of the report to parse. If omitted, reads the most recent report from './outSamples/'."
        ),
      reportPath: z
        .string()
        .optional()
        .describe(
          "Path to a specific report file to parse. Takes precedence over reportContent if both are provided."
        ),
      priority: z
        .enum(["HIGH", "MEDIUM", "LOW", "ALL"])
        .optional()
        .default("ALL")
        .describe(
          "Filter candidates by priority level. Defaults to ALL (returns all priorities)."
        ),
    }),
    handler: async (args) => NOT_IMPLEMENTED("extract_candidates_section", args),
  }
);

export const reportTools = [saveAnalysisReportTool, extractCandidatesSectionTool];
