import { defineTool } from "@github/copilot-sdk";
import { z } from "zod";
import { spawn } from "child_process";
import { resolve as resolvePath } from "path";

const NOT_IMPLEMENTED = (toolName: string, args: unknown) =>
  ({
    textResultForLlm: `[NOT IMPLEMENTED] ${toolName} — args: ${JSON.stringify(args)}. This tool will be implemented in a future step.`,
    resultType: "success" as const,
  });

/**
 * Runs `dotnet build` on a solution or project and returns the result.
 * Used to verify the project compiles before running deeper analysis.
 */
export const dotnetBuildTool = defineTool("dotnet_build", {
  description:
    "Run `dotnet build` on a .NET solution or project. Returns the build output including any compilation errors or warnings. Use this at the start of analysis to verify the project compiles cleanly.",
  parameters: z.object({
    solutionPath: z
      .string()
      .describe(
        "Path to the .sln or .csproj file to build. Can also be a directory containing a single solution."
      ),
    configuration: z
      .enum(["Debug", "Release"])
      .optional()
      .default("Debug")
      .describe("Build configuration. Defaults to Debug."),
  }),
  handler: async (args) => {
    try {
      const { solutionPath, configuration = "Debug" } = args as any;
      if (!solutionPath) {
        return {
          textResultForLlm: "[ERROR] 'solutionPath' is required for dotnet_build.",
          resultType: "failure" as const,
          error: "missing_argument:solutionPath",
        };
      }

      const resolved = resolvePath(process.cwd(), solutionPath);
      const cmdArgs = ["build", resolved, "-c", configuration];

      const proc = spawn("dotnet", cmdArgs, { shell: true });

      let stdout = "";
      let stderr = "";

      proc.stdout?.on("data", (d) => {
        stdout += d.toString();
      });
      proc.stderr?.on("data", (d) => {
        stderr += d.toString();
      });

      const exitCode: number = await new Promise((resolve, reject) => {
        proc.on("error", (err) => reject(err));
        proc.on("close", (code) => resolve(code ?? 0));
      });

      const max = 20000;
      const truncate = (s: string) =>
        s.length > max ? s.slice(0, max) + `\n\n[Output truncated, total ${s.length} chars]` : s;

      const text = `${exitCode === 0 ? "Build succeeded" : "Build failed"} for '${resolved}' (exit code ${exitCode}).\n\nSTDOUT:\n${truncate(stdout)}\n\nSTDERR:\n${truncate(stderr)}`;

      return {
        textResultForLlm: text,
        resultType: exitCode === 0 ? ("success" as const) : ("failure" as const),
        sessionLog: stdout + "\n" + stderr,
        toolTelemetry: { exitCode, configuration },
      };
    } catch (err: any) {
      return {
        textResultForLlm: `[ERROR] dotnet_build failed to start: ${String(err)}`,
        resultType: "failure" as const,
        error: String(err),
      };
    }
  },
});

/**
 * Runs `dotnet test` on a test project and returns pass/fail results.
 * Used to understand what tests already exist and their current state.
 */
export const dotnetTestTool = defineTool("dotnet_test", {
  description:
    "Run `dotnet test` on a .NET test project. Returns test results including passed, failed, and skipped counts. Use this to understand the current test suite state before analysis.",
  parameters: z.object({
    projectPath: z
      .string()
      .describe("Path to the test .csproj file or directory containing test projects."),
    filter: z
      .string()
      .optional()
      .describe(
        "Optional test filter expression (e.g. 'FullyQualifiedName~OrderTests'). See dotnet test --filter documentation."
      ),
    noBuild: z
      .boolean()
      .optional()
      .default(false)
      .describe(
        "If true, skip building before running tests (useful if dotnet_build was already called). Defaults to false."
      ),
  }),
  handler: async (args) => {
    try {
      const { projectPath, filter, noBuild = false } = args as any;
      if (!projectPath) {
        return {
          textResultForLlm: "[ERROR] 'projectPath' is required for dotnet_test.",
          resultType: "failure" as const,
          error: "missing_argument:projectPath",
        };
      }

      const resolved = resolvePath(process.cwd(), projectPath);
      const cmdArgs: string[] = ["test", resolved];
      if (noBuild) cmdArgs.push("--no-build");
      if (filter) cmdArgs.push("--filter", String(filter));

      const proc = spawn("dotnet", cmdArgs, { shell: true });

      let stdout = "";
      let stderr = "";

      proc.stdout?.on("data", (d) => {
        stdout += d.toString();
      });
      proc.stderr?.on("data", (d) => {
        stderr += d.toString();
      });

      const exitCode: number = await new Promise((resolve, reject) => {
        proc.on("error", (err) => reject(err));
        proc.on("close", (code) => resolve(code ?? 0));
      });

      // Try to parse test counts from stdout
      const parseNumber = (regexes: RegExp[]) => {
        for (const r of regexes) {
          const m = stdout.match(r);
          if (m && m[1]) return Number(m[1]);
        }
        return null as number | null;
      };

      const passed = parseNumber([/Passed\s*:\s*(\d+)/i, /Passed!.*Passed:\s*(\d+)/i, /passed\s*:\s*(\d+)/i]);
      const failed = parseNumber([/Failed\s*:\s*(\d+)/i, /failed\s*:\s*(\d+)/i]);
      const skipped = parseNumber([/Skipped\s*:\s*(\d+)/i, /skipped\s*:\s*(\d+)/i]);
      const total = parseNumber([/Total\s*:\s*(\d+)/i, /Total tests\s*:\s*(\d+)/i, /Total:\s*(\d+)/i]);

      const max = 20000;
      const truncate = (s: string) =>
        s.length > max ? s.slice(0, max) + `\n\n[Output truncated, total ${s.length} chars]` : s;

      const summary = [] as string[];
      summary.push(`${exitCode === 0 ? "Tests passed" : "Tests finished (failures)"} for '${resolved}' (exit code ${exitCode}).`);
      if (passed !== null || failed !== null || skipped !== null || total !== null) {
        summary.push(`Summary: Passed=${passed ?? "?"}, Failed=${failed ?? "?"}, Skipped=${skipped ?? "?"}, Total=${total ?? "?"}`);
      }

      const text = `${summary.join(" ")}\n\nSTDOUT:\n${truncate(stdout)}\n\nSTDERR:\n${truncate(stderr)}`;

      return {
        textResultForLlm: text,
        resultType: exitCode === 0 ? ("success" as const) : ("failure" as const),
        sessionLog: stdout + "\n" + stderr,
        toolTelemetry: { exitCode, passed, failed, skipped, total, noBuild, filter },
      };
    } catch (err: any) {
      return {
        textResultForLlm: `[ERROR] dotnet_test failed to start: ${String(err)}`,
        resultType: "failure" as const,
        error: String(err),
      };
    }
  },
});

/**
 * Runs code coverage analysis using dotnet-coverage or coverlet.
 * Returns per-file and per-method coverage percentages.
 *
 * Implementation note: Will support both dotnet-coverage (Microsoft, no extra deps)
 * and coverlet (generates Cobertura XML, more flexible). Tool to decide format
 * at implementation time based on what's available in the project.
 */
export const getCodeCoverageTool = defineTool("get_code_coverage", {
  description:
    "Run code coverage analysis on a .NET project using dotnet-coverage or coverlet (whichever is available). Returns coverage percentages per class and per method, highlighting which code paths have zero coverage. This is the most direct signal for identifying test candidates.",
  parameters: z.object({
    projectPath: z
      .string()
      .describe(
        "Path to the test project (.csproj) that will be run to generate coverage data."
      ),
    sourcePath: z
      .string()
      .optional()
      .describe(
        "Path to the source project to measure coverage for. If omitted, covers the entire solution."
      ),
    format: z
      .enum(["cobertura", "lcov", "json"])
      .optional()
      .default("cobertura")
      .describe("Output format for coverage data. Defaults to cobertura (XML)."),
    threshold: z
      .number()
      .min(0)
      .max(100)
      .optional()
      .default(80)
      .describe(
        "Coverage percentage below which a class is flagged as a test candidate. Defaults to 80%."
      ),
  }),
  handler: async (args) => NOT_IMPLEMENTED("get_code_coverage", args),
});

/**
 * Finds all test projects in a .NET solution.
 * Returns project names, paths, and the test framework used (xUnit, NUnit, MSTest).
 */
export const findTestProjectsTool = defineTool("find_test_projects", {
  description:
    "Find all test projects in a .NET solution. Returns each test project's name, path, and the testing framework it uses (xUnit, NUnit, or MSTest). Use this at the start of analysis to understand what testing infrastructure already exists.",
  parameters: z.object({
    solutionPath: z
      .string()
      .describe(
        "Path to the .sln file or root directory of the solution to search for test projects."
      ),
  }),
  handler: async (args) => NOT_IMPLEMENTED("find_test_projects", args),
});

export const dotnetTools = [
  dotnetBuildTool,
  dotnetTestTool,
  getCodeCoverageTool,
  findTestProjectsTool,
];
