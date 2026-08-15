# Post Call Kit

Post Call Kit is a local, auditable CLI that turns a `.md` or `.txt` call transcript into a structured, traceable post-call package.

`transcript -> numbered lines -> structured extraction -> validation -> report + evidence`

It does not record meetings, transcribe audio, send emails, or create tasks in other systems. Review every output before acting on it.

## Quick start

Requires Node.js 20+ and an OpenAI API key.

```bash
git clone https://github.com/benjagn2005-droid/post-call-kit.git
cd post-call-kit
cp .env.example .env
npm ci
```

On Windows PowerShell, use this command instead of `cp`:

```powershell
Copy-Item .env.example .env
```

Open `.env` and add an API key and a model name, for example:

```dotenv
OPENAI_API_KEY=your_key_here
OPENAI_MODEL=gpt-4o-mini
```

Then process a transcript:

```bash
npm run process -- examples/smoke_transcript.md
```

Each run is saved in `outputs/<run-id>/`. The input transcript may contain confidential information; only submit information you are authorized to send to your chosen model provider.

## Use it with Codex or Claude Code

Clone the repository, open that folder as the project, and ask the agent to read `START_HERE.md` and `SETUP_WITH_AI.md` before changing anything. Give it the path to your transcript and ask it to run the command, then review the generated report with you.

The complete Spanish step-by-step guide is available as [Word document](docs/Guia-de-uso-Post-Call-Kit.docx) and [Markdown](docs/Guia-de-uso-Post-Call-Kit.md).

## Safety and quality

- Do not commit `.env`, API keys, real transcripts, or generated reports.
- A schema-valid output can still be wrong. Check source references, dates, names, commitments, and items marked `needs_review`.
- When the call does not support a fact, leave it absent, `null`, or marked for review; never invent it.

## Development

```bash
npm run typecheck
npm test
npm run smoke
```

## License

MIT. You may use, modify, distribute, and commercialize this project subject to the terms in [LICENSE](LICENSE).
