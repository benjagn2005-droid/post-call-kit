# Guía de uso: Post Call Kit

## Qué necesitás

- Una computadora con Node.js 20 o superior.
- Una cuenta de OpenAI con una API key y saldo/acceso al modelo que vayas a usar.
- Una transcripción de llamada en `.txt` o `.md`.
- Opcional: Codex o Claude Code para ayudarte a configurar o adaptar el proyecto.

## 1. Descargar el repositorio

Abrí PowerShell o Terminal y ejecutá:

```bash
git clone https://github.com/benjagn2005-droid/post-call-kit.git
cd post-call-kit
```

Si no usás Git, descargá el ZIP desde GitHub, extraelo y abrí una terminal dentro de la carpeta extraída.

## 2. Crear la configuración privada

En Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

En macOS/Linux:

```bash
cp .env.example .env
```

Abrí `.env` y completá estas dos líneas. No compartas ni subas este archivo a GitHub.

```dotenv
OPENAI_API_KEY=tu_clave_privada
OPENAI_MODEL=gpt-4o-mini
```

## 3. Instalar y comprobar

```bash
npm ci
npm run smoke
```

El smoke usa una transcripción de ejemplo. Si termina correctamente, la instalación básica está lista.

## 4. Procesar tu propia transcripción

Guardá la transcripción, por ejemplo, como `mis-llamadas/llamada-cliente.md`. Luego ejecutá:

```bash
npm run process -- mis-llamadas/llamada-cliente.md
```

El resultado aparecerá en `outputs/<run-id>/`. Abrí `POST_CALL_REPORT.md` y revisá las referencias a las líneas de la transcripción antes de usarlo.

## 5. Usarlo con Codex

1. Abrí Codex y seleccioná la carpeta `post-call-kit` como proyecto.
2. Pedile: “Leé `START_HERE.md` y `SETUP_WITH_AI.md`. No cambies código todavía. Ayudame a procesar `mis-llamadas/llamada-cliente.md`.”
3. Cuando Codex te confirme la configuración, pedile que ejecute el comando de procesamiento.
4. Revisá el reporte con él: fechas, personas responsables, compromisos, próximos pasos y cualquier `needs_review`.

Codex trabaja sobre los archivos de esa carpeta. No hace falta pegar toda la transcripción en el chat si ya la guardaste como archivo allí.

## 6. Usarlo con Claude Code

1. Abrí una terminal dentro de `post-call-kit`.
2. Ejecutá `claude` para abrir Claude Code en ese proyecto.
3. Pedile el mismo mensaje: “Leé `START_HERE.md` y `SETUP_WITH_AI.md`. No cambies código todavía. Ayudame a procesar `mis-llamadas/llamada-cliente.md`.”
4. Aprobá la ejecución del comando cuando Claude Code te la muestre y revisá el reporte final.

## Importante

Post Call Kit no escucha ni transcribe reuniones. Recibe una transcripción ya existente. El modelo puede equivocarse aunque el reporte pase la validación técnica: toda decisión, fecha, importe, responsable o compromiso debe comprobarse contra las líneas citadas.
