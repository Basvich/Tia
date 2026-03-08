# Legacy Detector Skill

Esta skill detecta y explica errores claros en código legacy.

## Capacidades

- Identificar bloques `catch {}` vacíos.
- Encontrar APIs deprecadas.
- Descubrir promesas sin `await`.
- Localizar código síncrono en rutas calientes.
- Detectar concatenación insegura de SQL.

## Instrucciones al agente

Cuando se encuentre un patrón problemático:
1. Analízalo.
2. Explica el riesgo.
3. Propón un fix seguro.
4. Si corresponde, genera un patch unificado (diff).

## Tools requeridas
- grep_pattern
- run_eslint
- apply_patch