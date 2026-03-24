# Readme

## Introducción

Comandos para crear:

- `mkdir RepoAnalyzerAgent && cd RepoAnalyzerAgent`
- `npm init -y --init-type module`
- `npm init -y --init-type module`

### Mejoras futuras

En el futuro, mirar la carga de skills condicionalmente:
🧩 ¿Puedo cargar skills condicionalmente?
Sí, y es una estrategia muy potente.
Ejemplos:

- Si detectas un proyecto ASP.NET Core → cargas aspnet-heuristics.md.
- Si detectas EF Core → cargas efcore-rules.md.
- Si el repo tiene tests → cargas testing-guidelines.md.
Esto te permite tener un agente adaptativo.
