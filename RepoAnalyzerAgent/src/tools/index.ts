import { defineTool } from '@github/copilot-sdk';
import fs from 'fs';
import path from 'path';
import { glob } from 'glob';

export function buildTools(repoPath: string) {

  const listFilesByType = defineTool('list_files_by_type', {
    description: 'Lista todos los ficheros de una extensión dada en el repo, con su ruta relativa',
    parameters: {
      type: 'object',
      properties: {
        extension: { type: 'string', description: 'Ej: .cs, .ts, .java' },
        excludeDirs: { type: 'array', items: { type: 'string' } }
      },
      required: ['extension']
    },
    handler: async (args: { extension: string; excludeDirs?: string[] }) => {
      console.debug(`Tool "list_files_by_type", Listando ficheros con extensión ${args.extension} excluyendo dirs: ${args.excludeDirs?.join(', ')}`);
      const exclude = args.excludeDirs ?? ['node_modules', 'bin', 'obj', '.git'];
      const pattern = `**/*${args.extension}`;
      const files = await glob(pattern, { cwd: repoPath, ignore: exclude.map(d => `**/${d}/**`) });
      return { files, count: files.length };
    }
  });

  const readFileContent = defineTool('read_file_content', {
    description: 'Lee el contenido de un fichero del repositorio',
    parameters: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'Ruta relativa al repo' },
        maxLines: { type: 'number', description: 'Límite de líneas (default 500)' }
      },
      required: ['filePath']
    },
    handler: async (args: { filePath: string; maxLines?: number }) => {
      console.debug(`Tool "read_file_content", Leyendo fichero: ${args.filePath} con límite de líneas: ${args.maxLines ?? 500}`);
      const fullPath = path.join(repoPath, args.filePath);
      const content = fs.readFileSync(fullPath, 'utf-8');
      const lines = content.split('\n');
      const max = args.maxLines ?? 500;
      return {
        content: lines.slice(0, max).join('\n'),
        totalLines: lines.length,
        truncated: lines.length > max
      };
    }
  });

  const grepPattern = defineTool('grep_pattern', {
    description: 'Busca un patrón regex en todos los ficheros de una extensión. Útil para detectar code smells',
    parameters: {
      type: 'object',
      properties: {
        pattern: { type: 'string' },
        extension: { type: 'string' },
        description: { type: 'string', description: 'Qué code smell se está buscando' }
      },
      required: ['pattern', 'extension']
    },
    handler: async (args: { pattern: string; extension: string; description?: string }) => {
      console.debug(`Tool "grep_pattern", Buscando patrón: ${args.pattern} en ficheros con extensión: ${args.extension}`);
      const files = await glob(`**/*${args.extension}`, { cwd: repoPath, ignore: ['**/node_modules/**', '**/bin/**'] });
      const regex = new RegExp(args.pattern, 'gm');
      const matches: { file: string; lineNumber: number; line: string }[] = [];

      for (const file of files) {
        const content = fs.readFileSync(path.join(repoPath, file), 'utf-8');
        const lines = content.split('\n');
        lines.forEach((line, idx) => {
          if (regex.test(line)) matches.push({ file, lineNumber: idx + 1, line: line.trim() });
        });
      }
      return { smellType: args.description, matchCount: matches.length, matches: matches.slice(0, 50) };
    }
  });

  return [listFilesByType, readFileContent, grepPattern];
}
