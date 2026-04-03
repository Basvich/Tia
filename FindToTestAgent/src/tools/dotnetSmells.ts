import { defineTool } from "@github/copilot-sdk";
import { z } from "zod";

const NOT_IMPLEMENTED = (toolName: string, args: unknown) =>
  ({
    textResultForLlm: `[NOT IMPLEMENTED] ${toolName} — args: ${JSON.stringify(args)}. This tool will be implemented in a future step.`,
    resultType: "success" as const,
  });

/**
 * Finds public methods that have no corresponding test method.
 * Compares public methods in source projects against test projects.
 */
export const findPublicMethodsWithoutTestsTool = defineTool(
  "find_public_methods_without_tests",
  {
    description:
      "Analyze a .NET project and find public methods that have no corresponding unit test. Compares source classes against test projects to identify coverage gaps. Returns a list of untested public methods with their file paths and class names.",
    parameters: z.object({
      projectPath: z
        .string()
        .describe(
          "Path to the .NET project directory or .csproj file to analyze."
        ),
      testProjectPath: z
        .string()
        .optional()
        .describe(
          "Optional path to the test project to cross-reference. If omitted, searches for test projects automatically."
        ),
    }),
    handler: async (args) => NOT_IMPLEMENTED("find_public_methods_without_tests", args),
  }
);

/**
 * Analyzes cyclomatic complexity of methods in a C# file.
 * High complexity (> 5) indicates methods that are harder to maintain and more error-prone.
 */
export const analyzeCyclomaticComplexityTool = defineTool(
  "analyze_cyclomatic_complexity",
  {
    description:
      "Analyze the cyclomatic complexity of all methods in a C# file. Returns each method with its complexity score. Methods with complexity > 5 are flagged as high-priority candidates for testing. Methods > 10 are flagged as critical.",
    parameters: z.object({
      filePath: z.string().describe("Path to the .cs file to analyze."),
      threshold: z
        .number()
        .optional()
        .default(5)
        .describe(
          "Complexity threshold above which methods are flagged. Defaults to 5."
        ),
    }),
    handler: async (args) => NOT_IMPLEMENTED("analyze_cyclomatic_complexity", args),
  }
);

/**
 * Finds God Classes — classes with too many responsibilities.
 * Large class size (methods, lines, dependencies) is a strong indicator of missing tests.
 */
export const findGodClassesTool = defineTool("find_god_classes", {
  description:
    "Find 'God Classes' in a .NET project — classes with too many public methods, too many lines of code, or too many dependencies. These are high-risk classes that strongly benefit from unit test coverage. Returns a list of offending classes sorted by severity.",
  parameters: z.object({
    projectPath: z
      .string()
      .describe("Path to the .NET project directory or .csproj file to analyze."),
    maxPublicMethods: z
      .number()
      .optional()
      .default(10)
      .describe(
        "Maximum number of public methods before a class is considered a God Class. Defaults to 10."
      ),
    maxLines: z
      .number()
      .optional()
      .default(300)
      .describe(
        "Maximum lines of code before a class is considered a God Class. Defaults to 300."
      ),
  }),
  handler: async (args) => NOT_IMPLEMENTED("find_god_classes", args),
});

/**
 * Finds classes with many injected dependencies that lack test coverage.
 * High dependency count = high coordination complexity = high test value.
 */
export const findUntestedDependenciesTool = defineTool(
  "find_untested_dependencies",
  {
    description:
      "Find classes in a .NET project that have many constructor-injected dependencies but no associated tests. Classes with 3 or more injected dependencies coordinate complex workflows and are prime candidates for integration-style unit tests.",
    parameters: z.object({
      projectPath: z
        .string()
        .describe("Path to the .NET project directory or .csproj file to analyze."),
      minDependencies: z
        .number()
        .optional()
        .default(3)
        .describe(
          "Minimum number of injected dependencies to flag a class. Defaults to 3."
        ),
    }),
    handler: async (args) => NOT_IMPLEMENTED("find_untested_dependencies", args),
  }
);

/**
 * Detects complex exception handling patterns in a C# file.
 * Nested try/catch, swallowed exceptions, and broad catch blocks are common bug sources.
 */
export const detectComplexExceptionHandlingTool = defineTool(
  "detect_complex_exception_handling",
  {
    description:
      "Analyze a C# file and detect complex or problematic exception handling patterns: nested try/catch blocks, catch-all Exception handlers, swallowed exceptions (empty catch), and re-thrown exceptions without context. Returns a list of methods with problematic patterns.",
    parameters: z.object({
      filePath: z.string().describe("Path to the .cs file to analyze."),
    }),
    handler: async (args) =>
      NOT_IMPLEMENTED("detect_complex_exception_handling", args),
  }
);

export const dotnetSmellsTools = [
  findPublicMethodsWithoutTestsTool,
  analyzeCyclomaticComplexityTool,
  findGodClassesTool,
  findUntestedDependenciesTool,
  detectComplexExceptionHandlingTool,
];
