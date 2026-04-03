import { defineTool } from "@github/copilot-sdk";
import { z } from "zod";
import { spawn } from "child_process";
import { resolve as resolvePath, dirname, join } from "path";
import { promises as fs } from "fs";
import { XMLParser } from "fast-xml-parser";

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
  handler: async (args) => {
    try {
      const { projectPath, sourcePath, format = "cobertura", threshold = 80 } = args as any;
      if (!projectPath) {
        return {
          textResultForLlm: "[ERROR] 'projectPath' is required for get_code_coverage.",
          resultType: "failure" as const,
          error: "missing_argument:projectPath",
        };
      }

      const resolved = resolvePath(process.cwd(), projectPath);

      // Determine the directory to place results (under the project/solution folder)
      let baseDir = resolved;
      try {
        const st = await fs.lstat(resolved);
        if (!st.isDirectory()) baseDir = dirname(resolved);
      } catch {
        baseDir = dirname(resolved);
      }

      const outDir = join(baseDir, `coverage-results-${Date.now()}`);
      await fs.mkdir(outDir, { recursive: true });

      const collectArg = `--collect:"XPlat Code Coverage"`;
      const cmdArgs = ["test", resolved, collectArg, "--results-directory", outDir];

      const proc = spawn("dotnet", cmdArgs, { shell: true });

      let stdout = "";
      let stderr = "";
      proc.stdout?.on("data", (d) => (stdout += d.toString()));
      proc.stderr?.on("data", (d) => (stderr += d.toString()));

      const exitCode: number = await new Promise((resolve, reject) => {
        proc.on("error", (err) => reject(err));
        proc.on("close", (code) => resolve(code ?? 0));
      });

      // Recursively find coverage artifacts under outDir
      async function findCoverageFiles(dir: string): Promise<string[]> {
        const found: string[] = [];
        try {
          const entries = await fs.readdir(dir, { withFileTypes: true });
          for (const e of entries) {
            const full = join(dir, e.name);
            if (e.isDirectory()) {
              found.push(...(await findCoverageFiles(full)));
            } else {
              const n = e.name.toLowerCase();
              if (
                n.includes("coverage") ||
                n.endsWith(".lcov") ||
                n.endsWith(".info") ||
                n.endsWith(".json") ||
                n.endsWith(".xml")
              ) {
                found.push(full);
              }
            }
          }
        } catch {
          // ignore
        }
        return found;
      }

      const coveragePaths = await findCoverageFiles(outDir);

      const max = 20000;
      const truncate = (s: string) =>
        s.length > max ? s.slice(0, max) + `\n\n[Output truncated, total ${s.length} chars]` : s;

      const coverageFiles: Array<{ path: string; size: number; content: string }> = [];
      for (const p of coveragePaths) {
        try {
          const c = await fs.readFile(p, "utf-8");
          coverageFiles.push({ path: p, size: c.length, content: truncate(c) });
        } catch {
          coverageFiles.push({ path: p, size: 0, content: "[UNREADABLE]" });
        }
      }

      // Parse Cobertura XML (if present) to produce a structured coverage summary
      const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "" });

      const perFile: Array<{
        path: string;
        coveragePct: number | null;
        uncoveredLines: number[];
      }> = [];

      let overallCoverage: number | null = null;

      // Helper to read full file content for parsing (untruncated)
      async function readFull(p: string) {
        try {
          return await fs.readFile(p, "utf-8");
        } catch {
          return null;
        }
      }

      const parseAttrNum = (obj: any, keys: string[]) => {
        for (const k of keys) {
          if (obj && Object.prototype.hasOwnProperty.call(obj, k)) {
            const v = obj[k];
            const n = Number(v);
            if (!Number.isNaN(n)) return n;
          }
        }
        return null as number | null;
      };

      for (const cf of coverageFiles) {
        const full = await readFull(cf.path);
        if (!full) continue;
        if (!full.includes("<coverage")) continue;

        try {
          const obj = parser.parse(full);
          const cov = obj.coverage ?? obj.Coverage ?? obj;

          // Try to extract overall line-rate
          const overallLineRate = parseAttrNum(cov, ["line-rate", "line_rate", "lineRate"]);
          if (overallLineRate != null) {
            let oc = overallLineRate;
            if (oc <= 1) oc = oc * 100;
            overallCoverage = Math.round(oc * 100) / 100;
          }

          // Extract classes
          let classesArr: any[] = [];
          if (cov.packages && cov.packages.package) {
            const pkgs = Array.isArray(cov.packages.package) ? cov.packages.package : [cov.packages.package];
            for (const pkg of pkgs) {
              if (pkg.classes && pkg.classes.class) {
                const cls = pkg.classes.class;
                classesArr.push(...(Array.isArray(cls) ? cls : [cls]));
              } else if (pkg.class) {
                classesArr.push(...(Array.isArray(pkg.class) ? pkg.class : [pkg.class]));
              }
            }
          }

          if (!classesArr.length) {
            if (cov.classes && cov.classes.class) classesArr.push(...(Array.isArray(cov.classes.class) ? cov.classes.class : [cov.classes.class]));
            else if (cov.package && cov.package.classes && cov.package.classes.class) classesArr.push(...(Array.isArray(cov.package.classes.class) ? cov.package.classes.class : [cov.package.classes.class]));
          }

          // Parse each class entry
          for (const cls of classesArr) {
            const filename = cls.filename ?? cls["filename"] ?? cls.name ?? cls['@_filename'] ?? "";
            let coveragePct: number | null = null;
            const clsLineRate = parseAttrNum(cls, ["line-rate", "line_rate", "lineRate"]);
            if (clsLineRate != null) {
              let v = clsLineRate;
              if (v <= 1) v = v * 100;
              coveragePct = Math.round(v * 100) / 100;
            }

            const linesNode = cls.lines?.line ?? cls.line ?? null;
            const uncoveredLines: number[] = [];
            if (linesNode) {
              const linesArr = Array.isArray(linesNode) ? linesNode : [linesNode];
              let total = 0,
                covered = 0;
              for (const l of linesArr) {
                const hits = Number(l.hits ?? l["hits"] ?? l["@_hits"] ?? l["@hits"] ?? 0);
                const lineno = Number(l.number ?? l["number"] ?? l["@_number"] ?? l["@number"] ?? 0);
                total++;
                if (hits > 0) covered++;
                else if (!Number.isNaN(lineno)) uncoveredLines.push(lineno);
              }
              if (total > 0) coveragePct = Math.round(((covered / total) * 100) * 100) / 100;
            }

            perFile.push({ path: filename, coveragePct: coveragePct === undefined ? null : coveragePct, uncoveredLines: uncoveredLines.slice(0, 20) });
          }
        } catch (e) {
          // ignore parse errors, continue
        }
      }

      // Normalize perFile paths and compute below-threshold candidates
      const filesBelowThreshold = perFile.filter((f) => f.coveragePct !== null && f.coveragePct < threshold).map((f) => f.path);
      const candidates = perFile
        .filter((f) => f.coveragePct !== null && f.coveragePct < threshold)
        .sort((a, b) => (a.coveragePct ?? 0) - (b.coveragePct ?? 0))
        .slice(0, 25)
        .map((f) => ({ path: f.path, coveragePct: f.coveragePct, uncoveredLines: f.uncoveredLines }));

      const textLines = [] as string[];
      textLines.push(`${exitCode === 0 ? "Coverage collection finished" : "Coverage run finished (errors)"} for '${resolved}' (exit ${exitCode}).`);
      textLines.push(`Results directory: ${outDir}`);
      textLines.push(`Found coverage artifacts: ${coverageFiles.length}`);
      for (const f of coverageFiles) {
        textLines.push(`- ${f.path} (${f.size} bytes)`);
      }

      const text = `${textLines.join("\n")}\n\nSTDOUT:\n${truncate(stdout)}\n\nSTDERR:\n${truncate(stderr)}`;

      return {
        textResultForLlm: text,
        resultType: exitCode === 0 ? ("success" as const) : ("failure" as const),
        sessionLog: stdout + "\n" + stderr,
        toolTelemetry: { exitCode, format, threshold, coverageCount: coverageFiles.length },
        coverageFiles: coverageFiles.map((f) => ({ path: f.path, size: f.size })),
        coverageSummary: {
          overallCoverage,
          perFile,
          filesBelowThreshold,
        },
        candidates,
      } as any;
    } catch (err: any) {
      return {
        textResultForLlm: `[ERROR] get_code_coverage failed to start: ${String(err)}`,
        resultType: "failure" as const,
        error: String(err),
      };
    }
  },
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
