# Find To Test Agent

Agente de Github copilot, que analiza repositorios .net, y busca clase y/o funciones candidatas a ser incluidas en un test


## Estructura del proyecto

```
RepoAnalyzerAgent/
├── src/
│   ├── index.ts               ← Punto de entrada. Configura y lanza la sesión del agente.
│   ├── ProcessReport.ts       ← Post-procesado del informe generado por el agente.
│   │
│   ├── agent/
│   │   └── sessions.ts        ← Utilidades de sesión (carga manual de skills desde disco).
│   │
│   ├── prompts/
│   │   ├── systemMessage.ts   ← Construye el system message que define el comportamiento del agente.
│   │   ├── skill.md           ← Skill de detección de patrones legacy (referencia/plantilla).
│   │   ├── analisys-instruction.md    ← Instrucciones adicionales de análisis.
│   │   └── architecture-heuristics.md ← Heurísticas para interpretar estructuras arquitectónicas.
│   │
│   └── tools/
│       ├── index.ts           ← Herramientas genéricas: listar ficheros, leer contenido, grep.
│       ├── dotnetSmells.ts    ← Herramientas de análisis estático específicas de .NET/C#.
│       ├── dotnetTools.ts     ← Herramienta para ejecutar `dotnet build` (requiere utils/exec).
│       └── reports.ts         ← Herramientas para extraer capítulos del informe y generar skills dinámicos.
│
├── skills/
│   └── severity-rules.json    ← Skills cargadas automáticamente por el SDK en la sesión (skillDirectories).
│
├── outSamples/                ← Salida generada: contextos arquitectónicos y ejemplos de respuesta.
│   └── architecture-context-<timestamp>.md
│
├── package.json
├── readme.md
└── agent.md                   ← Este fichero.
```

---

## Responsabilidades por directorio

### `src/`
Código fuente TypeScript. Todo el código de la aplicación vive aquí.

### `src/agent/`
Lógica relacionada con el ciclo de vida de la sesión del agente: inicialización, carga de contexto, gestión de estado entre turnos. Si en el futuro se añaden funciones como memoria entre sesiones o autenticación, van aquí.

### `src/prompts/`
Todo lo relacionado con los textos que recibe el modelo: system message, instrucciones de análisis, y heurísticas de dominio. Se mantiene separado del código para facilitar la iteración sin tocar lógica.

- **Ficheros `.md`** — Contenido de prompt puro. Sin lógica. Fáciles de editar y revisar en PR.


### `src/tools/`
Cada fichero agrupa herramientas (`defineTool`) con una responsabilidad cohesionada


### `skills/`
Archivos cargados automáticamente por el SDK al crear la sesión (`skillDirectories: ['./skills']`). Deben ser ficheros `.json` o `.md` con formato de skill reconocido por el SDK. Contienen reglas, umbrales o contexto permanente que el modelo debe conocer en cada sesión.

> **Diferencia con `src/prompts/`:** Los prompts son parte del código (versionados, construidos en tiempo de ejecución). Las skills son artefactos de configuración que el SDK inyecta de forma independiente.


