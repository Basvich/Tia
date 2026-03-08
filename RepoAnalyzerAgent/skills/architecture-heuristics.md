# Heurísticas de arquitectura

- Un controlador no debe contener lógica de negocio.
- Un servicio no debe acceder directamente a la base de datos si existe una capa de repositorios.
- Las clases con más de 300 líneas deben revisarse.
- Los métodos con más de 40 líneas son candidatos a refactorización.
- Evita dependencias circulares entre proyectos.