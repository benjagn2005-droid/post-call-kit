# Configurarlo con un agente de código

Abrí este repo con Codex, Claude Code u otro agente y pedile que primero te entreviste para adaptar:

- el tipo de llamadas;
- las categorías que querés extraer;
- qué considerás una tarea y un compromiso;
- qué información alimenta una propuesta;
- el formato del follow-up;
- campos adicionales necesarios.

El agente debe preservar evidencia por línea, mantener schema y prompt separados, ejecutar el smoke test antes de una prueba real y explicar la revisión humana.

**No modificar la lógica para inventar información ausente en la llamada.** Si una fecha, owner, presupuesto, alcance o decisión no está sustentada, debe quedar en `null`, omitirse o marcarse `needs_review`.
