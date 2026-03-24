# RepoAnalyzerAgent

Agente de GitHub Copilot que analiza repositorios .NET legacy y produce informes arquitectónicos accionables: detecta code smells, violaciones de capas, God Classes y genera propuestas de refactorización priorizadas.

---

## Cómo funciona

```
npx tsx src/index.ts <ruta-al-repositorio>
```

El agente crea una sesión con el modelo `gpt-4.1` via `@github/copilot-sdk`, inyecta el system message y las skills, invoca herramientas para explorar el repositorio (listar ficheros, leer código, hacer grep de patrones) y devuelve un informe Markdown estructurado. Al finalizar, extrae el capítulo "MAPA ARQUITECTÓNICO" del informe y lo guarda como un archivo de contexto en `outSamples/`.

---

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

- **`systemMessage.ts`** — El único fichero `.ts` del directorio; construye el prompt programáticamente si necesita interpolación de variables. Para texto estático preferir `.md`.
- **Ficheros `.md`** — Contenido de prompt puro. Sin lógica. Fáciles de editar y revisar en PR.

### `src/tools/`
Cada fichero agrupa herramientas (`defineTool`) con una responsabilidad cohesionada:

| Fichero | Responsabilidad |
|---|---|
| `index.ts` | Herramientas de exploración genérica: listar ficheros, leer contenido, grep de patrones. |
| `dotnetSmells.ts` | Análisis estático de .NET: God Classes, violaciones de capas, acoplamiento, métodos largos. |
| `dotnetTools.ts` | Ejecución de comandos .NET (`dotnet build`, etc.). Requiere `src/utils/exec.ts`. |
| `reports.ts` | Procesado del informe de salida: extracción de capítulos y persistencia de skills dinámicos. |

Añadir una nueva familia de herramientas (p. ej. análisis de Java, o de seguridad) implica crear un nuevo fichero `<dominio>Tools.ts` y registrarlo en `index.ts`.

### `skills/`
Archivos cargados automáticamente por el SDK al crear la sesión (`skillDirectories: ['./skills']`). Deben ser ficheros `.json` o `.md` con formato de skill reconocido por el SDK. Contienen reglas, umbrales o contexto permanente que el modelo debe conocer en cada sesión.

> **Diferencia con `src/prompts/`:** Los prompts son parte del código (versionados, construidos en tiempo de ejecución). Las skills son artefactos de configuración que el SDK inyecta de forma independiente.

### `outSamples/`
Directorio de salida. Los ficheros aquí son generados automáticamente por `generateDynamicSkill` en `src/tools/reports.ts`. No editar manualmente. Puede añadirse al `.gitignore` en proyectos productivos, o mantenerse para depuración y ejemplos.

---

## Dónde añadir cada tipo de componente

| Quiero añadir... | Lo pongo en... |
|---|---|
| Una nueva herramienta de análisis genérica | `src/tools/index.ts` |
| Herramientas específicas de un ecosistema (Java, Python...) | `src/tools/<ecosistema>Smells.ts` |
| Una heurística o regla nueva para el modelo | `skills/` (como `.json`) o `src/prompts/` (como `.md`) |
| Lógica de post-procesado del informe | `src/ProcessReport.ts` o una nueva herramienta en `src/tools/reports.ts` |
| Configuración del comportamiento del agente | `src/prompts/systemMessage.ts` |
| Utilidad de sistema (exec, fs helpers...) | `src/utils/` (directorio a crear si no existe) |
| Tipos e interfaces compartidas | `src/types/` (directorio a crear si no existe) |

---

## Convenciones

- **Tools**: se definen con `defineTool` del SDK. Cada tool tiene `description`, `parameters` (JSON Schema) y `handler`. El `description` es lo que lee el modelo para decidir cuándo invocarla; debe ser conciso y preciso.
- **Herramientas no registradas con `defineTool`** (como las de `reports.ts`): son utilidades internas llamadas directamente desde `ProcessReport.ts`, no expuestas al modelo.
- **Logs de depuración**: usar `console.debug(...)` con un prefijo `Tool "<nombre>"` para poder filtrarlos fácilmente.
- **Umbrales y constantes**: definir en el fichero de tools correspondiente como constantes con nombre (ver `THRESHOLDS` en `dotnetSmells.ts`). No usar números mágicos inline.
- **Idioma**: comentarios y nombres de variables en inglés o español de forma consistente dentro de cada fichero. El contenido de los prompts puede estar en el idioma del usuario objetivo.

---

## Extensión del agente

### Añadir soporte a un nuevo ecosistema (ej. Java/Maven)
1. Crear `src/tools/javaSmells.ts` con las herramientas específicas.
2. Exportar una función `buildJavaTools(repoPath)` siguiendo el mismo patrón que `buildDotnetTools`.
3. Registrarla en `src/index.ts` junto a las demás.
4. Añadir las heurísticas de dominio relevantes en `src/prompts/`.

### Añadir skills condicionales (según tecnología detectada)
El SDK soporta inyección dinámica de contenido de skill via `session.send({ role: "system", content: ... })`. La función `loadSkills` en `src/agent/sessions.ts` es el punto de extensión natural para ello: detectar la tecnología del repo y cargar solo las skills relevantes.

### Añadir un nuevo capítulo al informe
1. Definir la sección en el system message (`src/prompts/systemMessage.ts`).
2. Si requiere post-procesado, añadir la llamada correspondiente en `src/ProcessReport.ts`.
