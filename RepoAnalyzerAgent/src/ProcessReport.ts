import { CopilotSession } from "@github/copilot-sdk";
import { extractMarkdownChapter, generateDynamicSkill } from "./tools/reports";



async function ProcessReport(session: CopilotSession, report: string | undefined) {
  if (!report) {
    console.error("No se recibió ningún informe para procesar.");
    return;
  }
  // Por defecto, extraemos el capítulo "MAPA ARQUITECTÓNICO"
  const result = await extractMarkdownChapter.handler({ report, chapterName: "MAPA ARQUITECTÓNICO"});
  if ("chapter" in result && result.chapter) {
    await generateDynamicSkill.handler({ chapterContent: result.chapter });
  }

}

export default ProcessReport;