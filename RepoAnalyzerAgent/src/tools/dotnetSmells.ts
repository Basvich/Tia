// src/tools/dotnetSmells.ts
import { defineTool } from '@github/copilot-sdk';
import fs from 'fs';
import path from 'path';
import { glob } from 'glob';

// Umbrales basados en métricas NDepend/estándar para C#
const THRESHOLDS = {
  GOD_CLASS_LINES: 500,        // >500 líneas → candidata a God Class
  GOD_CLASS_METHODS: 20,       // >20 métodos públicos
  GOD_CLASS_FIELDS: 15,        // >15 campos/propiedades
  HIGH_COUPLING_USINGS: 10,    // >10 namespaces distintos importados
  LONG_METHOD_LINES: 50,       // >50 líneas por método
};

export function buildDotnetTools(repoPath: string) {

  // 1. Inventario de solución (.sln / .csproj)
  const analyzeSolution = defineTool('analyze_solution_structure', {
    description: 'Lee los ficheros .sln y .csproj para mapear proyectos, referencias entre proyectos y paquetes NuGet',
    parameters: { type: 'object', properties: {}, required: [] },
    handler: async () => {
      console.debug(`Tool "analyze_solution_structure", Analizando estructura de solución en ${repoPath}`);
      const slnFiles = await glob('**/*.sln', { cwd: repoPath, ignore: ['**/bin/**', '**/obj/**'] });
      const csprojFiles = await glob('**/*.csproj', { cwd: repoPath, ignore: ['**/bin/**', '**/obj/**'] });

      const projects = await Promise.all(csprojFiles.map(async (f) => {
        const content = fs.readFileSync(path.join(repoPath, f), 'utf-8');
        // Extraer referencias a otros proyectos
        const projectRefs = [...content.matchAll(/<ProjectReference Include="([^"]+)"/g)]
          .map(m => path.basename(m[1], '.csproj'));
        // Extraer paquetes NuGet
        const nugetPackages = [...content.matchAll(/<PackageReference Include="([^"]+)"/g)]
          .map(m => m[1]);
        // Detectar target framework
        const tfm = content.match(/<TargetFramework(?:s)?>([^<]+)<\/TargetFramework/)?.[1] ?? 'unknown';

        return { project: path.basename(f, '.csproj'), path: f, targetFramework: tfm, projectRefs, nugetPackages };
      }));

      return { solutions: slnFiles, projects, totalProjects: projects.length };
    }
  });

  // 2. Detección de God Classes por métricas
  const detectGodClasses = defineTool('detect_god_classes', {
    description: 'Analiza todos los .cs para encontrar clases con exceso de líneas, métodos o propiedades',
    parameters: { type: 'object', properties: {}, required: [] },
    handler: async () => {
      console.debug(`Tool "detect_god_classes", Detectando God Classes en ${repoPath}`);
      const files = await glob('**/*.cs', { cwd: repoPath, ignore: ['**/bin/**', '**/obj/**', '**/*.Designer.cs', '**/*Migration*.cs'] });
      const candidates: object[] = [];

      for (const file of files) {
        const content = fs.readFileSync(path.join(repoPath, file), 'utf-8');
        const lines = content.split('\n');

        // Extraer nombre de clase
        const classMatch = content.match(/(?:public|internal)\s+(?:partial\s+)?class\s+(\w+)/);
        if (!classMatch) continue;

        const className = classMatch[1];
        const totalLines = lines.length;
        const publicMethods = (content.match(/\bpublic\s+(?!class|interface|enum|struct)[\w<>\[\]]+\s+\w+\s*\(/g) ?? []).length;
        const properties = (content.match(/\bpublic\s+[\w<>\[\]]+\s+\w+\s*\{/g) ?? []).length;
        const privateFields = (content.match(/\bprivate\s+(?:readonly\s+)?[\w<>\[\]]+\s+_?\w+\s*[;=]/g) ?? []).length;
        const distinctUsings = new Set(content.match(/^using\s+([\w.]+)/gm) ?? []).size;

        const isGodClass = totalLines > THRESHOLDS.GOD_CLASS_LINES
          || publicMethods > THRESHOLDS.GOD_CLASS_METHODS
          || (properties + privateFields) > THRESHOLDS.GOD_CLASS_FIELDS;

        if (isGodClass) {
          candidates.push({
            file, className, totalLines, publicMethods, properties, privateFields, distinctUsings,
            severity: totalLines > 1000 ? 'CRITICAL' : totalLines > 500 ? 'HIGH' : 'MEDIUM'
          });
        }
      }

      return {
        godClassCandidates: candidates.sort((a: any, b: any) => b.totalLines - a.totalLines),
        count: candidates.length
      };
    }
  });

  // 3. Violaciones de capas (lógica de negocio en Controllers / UI)
  const detectLayerViolations = defineTool('detect_layer_violations', {
    description: 'Detecta lógica de negocio en Controllers, Forms o Views en proyectos .NET',
    parameters: { type: 'object', properties: {}, required: [] },
    handler: async () => {
      console.debug(`Tool "detect_layer_violations", Detectando violaciones de capas en ${repoPath}`);
      const controllers = await glob('**/*Controller.cs', { cwd: repoPath, ignore: ['**/bin/**', '**/obj/**'] });
      const forms = await glob('**/*Form.cs', { cwd: repoPath, ignore: ['**/bin/**', '**/obj/**'] });
      const violations: object[] = [];

      const checkFile = (files: string[], layerType: string) => {
        for (const file of files) {
          const content = fs.readFileSync(path.join(repoPath, file), 'utf-8');
          const lines = content.split('\n').length;

          // SQL directa en controllers/forms
          const sqlMatches = (content.match(/new\s+SqlCommand|ExecuteReader|ExecuteNonQuery|\.Query\(/g) ?? []).length;
          // Lógica de negocio sospechosa: cálculos, validaciones complejas
          const businessLogicScore = (content.match(/if\s*\(|switch\s*\(|foreach\s*\(|\.Where\(|\.Select\(/g) ?? []).length;
          // Acceso directo a repositorios/DbContext
          const dataAccessMatches = (content.match(/new\s+\w+Repository|DbContext|\.SaveChanges\(\)/g) ?? []).length;

          if (lines > 150 || sqlMatches > 0 || dataAccessMatches > 2) {
            violations.push({
              file, layerType, lines,
              directSqlAccess: sqlMatches,
              dataAccessInstantiations: dataAccessMatches,
              businessLogicComplexity: businessLogicScore,
              severity: sqlMatches > 0 ? 'CRITICAL' : dataAccessMatches > 0 ? 'HIGH' : 'MEDIUM'
            });
          }
        }
      };

      checkFile(controllers, 'Controller (MVC/WebAPI)');
      checkFile(forms, 'WinForms');

      return { violations: violations.sort((a: any, b: any) => b.lines - a.lines), count: violations.length };
    }
  });

  // 4. Acoplamiento excesivo (namespaces importados y referencias circulares)
  const detectExcessiveCoupling = defineTool('detect_excessive_coupling', {
    description: 'Detecta clases con demasiados usings o dependencias directas via new (acoplamiento estático)',
    parameters: { type: 'object', properties: {}, required: [] },
    handler: async () => {
      console.debug(`Tool "detect_excessive_coupling", Detectando acoplamiento excesivo en ${repoPath}`);
      const files = await glob('**/*.cs', { cwd: repoPath, ignore: ['**/bin/**', '**/obj/**', '**/*.Designer.cs'] });
      const highCoupling: object[] = [];

      for (const file of files) {
        const content = fs.readFileSync(path.join(repoPath, file), 'utf-8');
        const usingLines = (content.match(/^using\s+[\w.]+;/gm) ?? []);
        const internalUsings = usingLines.filter(u => !u.match(/using System|using Microsoft/));
        // "new ConcreteClass()" como indicador de acoplamiento estático (no DI)
        const newInstantiations = (content.match(/=\s*new\s+[A-Z]\w+\s*\(/g) ?? []).length;

        if (internalUsings.length > THRESHOLDS.HIGH_COUPLING_USINGS || newInstantiations > 8) {
          highCoupling.push({
            file,
            internalNamespaceImports: internalUsings.length,
            staticInstantiations: newInstantiations,
            namespaces: internalUsings.map(u => u.replace('using ', '').replace(';', '')),
            severity: internalUsings.length > 15 ? 'CRITICAL' : 'HIGH'
          });
        }
      }

      return { highCouplingFiles: highCoupling.sort((a: any, b: any) => (b as any).internalNamespaceImports - (a as any).internalNamespaceImports), count: highCoupling.length };
    }
  });

  // 5. Detección de patrones de arquitectura (.NET-specific)
  const detectArchitecturePattern = defineTool('detect_architecture_pattern', {
    description: 'Identifica qué patrón arquitectónico usa el proyecto: MVC, Clean Architecture, N-Layer, CQRS, etc.',
    parameters: { type: 'object', properties: {}, required: [] },
    handler: async () => {
      console.debug(`Tool "detect_architecture_pattern", Detectando patrones de arquitectura en ${repoPath}`);
      const allFolders = fs.readdirSync(repoPath, { withFileTypes: true })
        .filter(d => d.isDirectory()).map(d => d.name.toLowerCase());

      interface ArchitecturePatterns {
        mvc: boolean;
        cleanArchitecture: boolean;
        nLayer: boolean;
        cqrs: boolean;
        ddd: boolean;
      }

      const patterns: ArchitecturePatterns = {
        mvc: allFolders.some(f => ['controllers', 'views', 'models'].includes(f)),
        cleanArchitecture: allFolders.some(f => ['domain', 'application', 'infrastructure', 'presentation'].includes(f)),
        nLayer: allFolders.some(f => ['dal', 'bll', 'ui', 'data', 'business', 'presentation'].includes(f)),
        cqrs: await glob('**/Commands/**/*.cs', { cwd: repoPath }).then((f: string | any[]) => f.length > 0),
        ddd: await glob('**/Aggregates/**/*.cs', { cwd: repoPath }).then((f: string | any[]) => f.length > 0),
      };

      const hasTests = await glob('**/*Test*.cs', { cwd: repoPath, ignore: ['**/bin/**'] }).then((f: string | any[]) => f.length);
      const hasInterfaces = await glob('**/I*.cs', { cwd: repoPath, ignore: ['**/bin/**'] }).then((f: string | any[]) => f.length);

      return { detectedPatterns: patterns, testFileCount: hasTests, interfaceFileCount: hasInterfaces, topFolders: allFolders.slice(0, 20) };
    }
  });

  return [analyzeSolution, detectGodClasses, detectLayerViolations, detectExcessiveCoupling, detectArchitecturePattern];
}
