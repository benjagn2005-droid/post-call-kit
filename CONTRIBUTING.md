# Contributing

Thanks for improving Post Call Kit.

Before opening a pull request:

1. Do not add real call transcripts, API keys, generated reports, or personal data.
2. Keep every extracted claim traceable to transcript line references.
3. Do not change the schema and extraction prompt independently when their behavior is coupled.
4. Run `npm run typecheck`, `npm test`, and `npm run smoke`.
5. Explain the user-facing impact and any limitation in the pull request.

This project is intentionally conservative: missing information must remain absent, `null`, or marked for review rather than being invented.
