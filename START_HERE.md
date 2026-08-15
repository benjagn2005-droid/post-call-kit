# Empezá acá

## Qué hace

Recibe una transcripción `.md` o `.txt` y arma un paquete post-llamada con contexto, objeciones, compromisos, tareas, borrador de seguimiento, insumos para propuesta y referencias a la conversación.

## Qué no hace

No escucha llamadas, no transcribe audio, no envía mensajes, no actualiza CRM ni reemplaza tu revisión.

## Requisitos

Node.js 20 o superior, npm y una API key de OpenAI con acceso al modelo que elijas.

## Configuración

En PowerShell:

```powershell
Copy-Item .env.example .env
```

En macOS/Linux:

```bash
cp .env.example .env
```

Editá `.env` y completá `OPENAI_API_KEY` y `OPENAI_MODEL`. Nunca compartas ese archivo ni lo subas a Git.

Después instalá dependencias:

```bash
npm ci
```

## Procesar una transcripción

Colocá tu archivo donde prefieras y ejecutá:

```bash
npm run process -- ruta/a/tu_transcripcion.md
```

Los resultados aparecen en `outputs/<run-id>/`. Antes de usar cualquier resultado fuera de este repo, revisá datos personales, owners, fechas, alcance, precios y toda información marcada `needs_review`.
