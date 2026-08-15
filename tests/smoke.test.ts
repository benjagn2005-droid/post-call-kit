import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { runPipeline } from "../src/run.js";

test("smoke: CLI/API/schema/outputs/evidencia", { timeout: 180_000 }, async () => {
  assert.ok(process.env.OPENAI_API_KEY, "Falta OPENAI_API_KEY para el smoke real.");
  assert.ok(process.env.OPENAI_MODEL, "Falta OPENAI_MODEL para el smoke real.");
  const result = await runPipeline("examples/smoke_transcript.md");
  assert.equal(result.manifest.technical_validation.status, "pass");
  for (const name of ["01_context.md", "02_objections_commitments_tasks.md", "03_follow_up_draft.md", "04_proposal_brief.md", "POST_CALL_REPORT.md", "05_evidence.json", "06_raw_structured_output.json", "07_run_manifest.json"]) {
    assert.ok(existsSync(path.join(result.outputDir, name)), `Falta ${name}`);
  }
  const raw = JSON.parse(await readFile(path.join(result.outputDir, "06_raw_structured_output.json"), "utf8"));
  for (const group of [raw.commitments, raw.tasks]) {
    for (const item of group) {
      if (`${item.value} ${item.source.excerpt}`.toLowerCase().includes("whatsapp")) {
        assert.equal(item.due_date, null, "WhatsApp no debe recibir una fecha inventada.");
      }
    }
  }
  const outputNames = await readdir(result.outputDir);
  assert.ok(!outputNames.some((name) => name.startsWith(".env")), ".env no debe estar en outputs.");
});
