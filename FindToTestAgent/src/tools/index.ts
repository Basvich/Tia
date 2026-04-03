import { defineTool } from "@github/copilot-sdk";
import { z } from "zod";

const NOT_IMPLEMENTED = (toolName: string, args: unknown) =>
  ({
    textResultForLlm: `[NOT IMPLEMENTED] ${toolName} — args: ${JSON.stringify(args)}. This tool will be implemented in a future step.`,
    resultType: "success" as const,
  });

/**
 * Lists files in a directory, optionally filtered by a glob pattern.
 * Useful for exploring the repository structure.
 */
export const listFilesTool = defineTool("list_files", {
  description:
    "List files in a directory. Optionally filter by a glob pattern (e.g. '*.cs', '**/*.csproj'). Returns a flat list of relative file paths.",
  parameters: z.object({
    dir: z.string().describe("Absolute or relative path to the directory to list."),
    pattern: z
      .string()
      .optional()
      .describe("Optional glob pattern to filter results (e.g. '*.cs', '**/*.csproj')."),
  }),
  handler: async (args) => NOT_IMPLEMENTED("list_files", args),
});

/**
 * Reads the full content of a single file.
 */
export const readFileTool = defineTool("read_file", {
  description:
    "Read the full content of a file. Use this to inspect source code, project files, or configuration files. Returns the raw text content.",
  parameters: z.object({
    path: z.string().describe("Absolute or relative path to the file to read."),
  }),
  handler: async (args) => NOT_IMPLEMENTED("read_file", args),
});

/**
 * Searches for a text pattern across files in a directory.
 */
export const grepSearchTool = defineTool("grep_search", {
  description:
    "Search for a text pattern (plain text or regex) across files in a directory. Returns matching lines with file paths and line numbers. Use this to find patterns like 'public class', 'async Task', 'throw new', etc.",
  parameters: z.object({
    pattern: z.string().describe("Text pattern or regex to search for."),
    dir: z.string().describe("Directory to search in (searched recursively)."),
    fileGlob: z
      .string()
      .optional()
      .describe("Optional glob to restrict which files are searched (e.g. '*.cs')."),
    isRegex: z
      .boolean()
      .optional()
      .default(false)
      .describe("If true, treat the pattern as a regular expression."),
  }),
  handler: async (args) => NOT_IMPLEMENTED("grep_search", args),
});

/**
 * Finds files by name pattern anywhere under a directory.
 */
export const findFilesTool = defineTool("find_files", {
  description:
    "Find files by name pattern anywhere under a directory. Returns a list of matching absolute paths. Use this to locate .sln, .csproj, or specific source files.",
  parameters: z.object({
    namePattern: z
      .string()
      .describe(
        "Pattern to match against file names (e.g. '*.sln', '*.csproj', '*Controller.cs')."
      ),
    dir: z.string().describe("Root directory to search from (searched recursively)."),
  }),
  handler: async (args) => NOT_IMPLEMENTED("find_files", args),
});

export const filesystemTools = [listFilesTool, readFileTool, grepSearchTool, findFilesTool];
