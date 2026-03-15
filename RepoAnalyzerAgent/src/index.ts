import { CopilotClient, defineTool } from "@github/copilot-sdk";
import { buildTools } from './tools';
import { buildSystemMessage } from './prompts/systemMessage';
import { buildDotnetTools } from "./tools/dotnetSmells";
import { loadSkills } from "./agent/sessions";
import ProcessReport from "./ProcessReport";



async function runAnalysis(repoPath: string) {

    const tools = [...buildTools(repoPath), ...buildDotnetTools(repoPath)];

    const client = new CopilotClient();
    const session = await client.createSession({
        model: "gpt-4.1",
        streaming: true,
        tools: tools,
        systemMessage:{ content: buildSystemMessage() },
        skillDirectories: ['./skills'],
        onPermissionRequest: async (request) => {
            return { kind: "approved" }
        }
    });

    session.on("assistant.message_delta", (event) => {
        process.stdout.write(event.data.deltaContent);
    });

    session.on("session.idle", () => {
        console.log(); // New line when done
    });
   

    /* const skills = await loadSkills();
    for (const skill of skills) {
        await session.send({
            role: "system",
            content: skill
        });
    } */


    const response = await session.sendAndWait({
        prompt: `Analiza el repositorio ubicado en: ${repoPath}. 
             Produce el informe arquitectónico completo siguiendo la estructura definida.`
    });

    await ProcessReport(session, response?.data.content);

    await client.stop();
}



const repoPath = process.argv[2];
if (!repoPath) {
    console.error('Uso: npx tsx src/index.ts <ruta-repo>');
    process.exit(1);
}
runAnalysis(repoPath).catch(err => {
    console.error(err);
    process.exit(1);
});



