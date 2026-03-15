import fs from "fs/promises";
import path from "path";

/**
 * Herramientas para procesar informes arquitectónicos generados por el agente analizador.
 * Estas herramientas permiten extraer información relevante del informe y generar skills dinámicos
 * que pueden ser utilizados por el agente para mejorar su comprensión del contexto arquitectónico.
 */
export const extractMarkdownChapter = {
  description: "Extrae un capítulo específico de un informe Markdown dado el nombre del capítulo (por ejemplo, 'MAPA ARQUITECTÓNICO').",
  parameters: {
    type: "object",
    properties: {
      report: { type: "string" },
      chapterName: { type: "string", description: "Nombre del capítulo a extraer, por ejemplo: 'MAPA ARQUITECTÓNICO'" }
    },
    required: ["report", "chapterName"]
  },
  handler: async ({ report, chapterName }: { report: string, chapterName: string }) => {
    const lines = report.split("\n");
    // Buscar el encabezado de nivel 3 que contenga el nombre del capítulo
    const chapterRegex = new RegExp(`^### \\d+\\. \\s*${chapterName.replace(/[.*+?^${}()|[\\]\\]/g, '\\$&')}`, 'i');
    const startIndex = lines.findIndex(l => chapterRegex.test(l.trim()));

    if (startIndex === -1) {
      return { chapter: null, error: `Capítulo '${chapterName}' no encontrado` };
    }

    // Buscar el siguiente encabezado de nivel 3
    let endIndex = lines.length;
    const nextChapterRegex = /^### \d+\./;
    for (let i = startIndex + 1; i < lines.length; i++) {
      if (nextChapterRegex.test(lines[i].trim())) {
        endIndex = i;
        break;
      }
    }

    const chapter = lines.slice(startIndex, endIndex).join("\n");
    return { chapter };
  }
};

export const generateDynamicSkill = {
  description: "Genera un skill dinámico basado en el capítulo arquitectónico",
  parameters: {
    type: "object",
    properties: {
      chapterContent: { type: "string" }
    },
    required: ["chapterContent"]
  },
  handler: async ({ chapterContent }: { chapterContent: string }) => {
    const skillDir = path.join(process.cwd(), "skills", "generated");
    await fs.mkdir(skillDir, { recursive: true });

    const filename = `architecture-context-${Date.now()}.md`;
    const fullPath = path.join(skillDir, filename);

    const content = `---
name: "architecture-context"
description: "Contexto arquitectónico generado automáticamente por el agente analizador"
version: "1.0"
category: "context"
priority: 1
generated: true
timestamp: "${new Date().toISOString()}"
---

# Contexto arquitectónico detectado

${chapterContent}
`;
    await fs.writeFile(fullPath, content, "utf8");
    return { saved: fullPath };
  }
};


//const reportTools = [extractMarkdownChapter, generateDynamicSkill];

//export default reportTools;

