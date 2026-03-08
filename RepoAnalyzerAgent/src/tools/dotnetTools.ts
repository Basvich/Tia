import { execCommand } from "../utils/exec.js";

export const dotnetBuild = {
  description: "Ejecuta dotnet build y devuelve errores/warnings",
  parameters: {
    type: "object",
    properties: {
      projectPath: { type: "string" }
    },
    required: ["projectPath"]
  },
  handler: async ({ projectPath }: { projectPath: string }) => {
    const { stdout, stderr } = await execCommand(`dotnet build "${projectPath}"`);
    return { stdout, stderr };
  }
};
