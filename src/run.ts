import "dotenv/config";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { extractPostCall } from "./extract.js";
import { combinedHash, createRunId, fileSha256, semanticHashes, type RunManifest } from "./manifest.js";
import { renderOutputs } from "./render.js";
import { readTranscript } from "./transcript.js";
import { hydratePostCallOutput, validatePostCallOutput, type PostCallOutput } from "./validate.js";

interface AppConfig {
  language: string;
  outputDir: string;
  includeSourceExcerpts: boolean;
  includeFollowUpDraft: boolean;
  includeProposalBrief: boolean;
}

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function relativeForManifest(inputPath: string): string {
  const relative = path.relative(rootDir, path.resolve(inputPath));
  return relative && !relative.startsWith("..") && !path.isAbsolute(relative) ? relative.replaceAll("\\", "/") : path.basename(inputPath);
}

export async function runPipeline(inputPath: string, overrides: Partial<AppConfig> = {}): Promise<{ outputDir: string; output: PostCallOutput; manifest: RunManifest }> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const model = process.env.OPENAI_MODEL?.trim();
  if (!apiKey) throw new Error("Falta OPENAI_API_KEY. Copiá .env.example a .env y completala.");
  if (!model) throw new Error("Falta OPENAI_MODEL. Copiá .env.example a .env y completala.");

  const [configRaw, schemaRaw, prompt] = await Promise.all([
    readFile(path.join(rootDir, "config/post_call.config.json"), "utf8"),
    readFile(path.join(rootDir, "schemas/post_call.schema.json"), "utf8"),
    readFile(path.join(rootDir, "prompts/extraction.md"), "utf8")
  ]);
  const config = { ...(JSON.parse(configRaw) as AppConfig), ...overrides };
  const schema = JSON.parse(schemaRaw) as Record<string, unknown>;
  const transcript = await readTranscript(inputPath);
  const extractionSchema = bindTurnIds(schema, transcript.turns.map((turn) => turn.id));
  const runId = createRunId();
  const runOutputDir = path.resolve(rootDir, config.outputDir, runId);
  await mkdir(runOutputDir, { recursive: true });

  const hashes = await semanticHashes(rootDir);
  const manifest: RunManifest = {
    run_id: runId,
    started_at: new Date().toISOString(),
    completed_at: null,
    input_path: relativeForManifest(inputPath),
    input_sha256: await fileSha256(inputPath),
    requested_model: model,
    returned_model: null,
    response_id: null,
    model_parameters: { store: false, max_retries: 0, timeout_ms: 120000, max_output_tokens: 8000, text_format: "json_schema", strict: true },
    hashes,
    combined_semantic_hash: combinedHash(hashes),
    command: `npm run process -- ${relativeForManifest(inputPath)}`,
    technical_validation: { status: "pending", errors: [] },
    semantic_output_received: false,
    events: ["Input leído y normalizado.", "Manifest inicializado antes de la llamada API."]
  };

  try {
    const extraction = await extractPostCall(transcript, { apiKey, model, prompt, schema: extractionSchema, language: config.language });
    manifest.semantic_output_received = true;
    manifest.returned_model = extraction.returnedModel;
    manifest.response_id = extraction.responseId;
    manifest.events.push("Structured Output recibido.");
    const validation = validatePostCallOutput(schema, extraction.output, transcript);
    manifest.technical_validation = { status: validation.valid ? "pass" : "fail", errors: validation.errors };
    manifest.events.push(validation.valid ? "Validación técnica aprobada." : "Validación técnica fallida.");
    manifest.completed_at = new Date().toISOString();
    if (!validation.valid) throw new Error(`La salida no pasó la validación técnica: ${validation.errors.join(" | ")}`);
    const output = hydratePostCallOutput(extraction.output, transcript);
    await renderOutputs(runOutputDir, output, manifest, config);
    return { outputDir: runOutputDir, output, manifest };
  } catch (error) {
    manifest.completed_at = new Date().toISOString();
    manifest.technical_validation = { status: "fail", errors: [error instanceof Error ? error.message : "Error desconocido."] };
    manifest.events.push("La ejecución terminó con error técnico.");
    await writeFile(path.join(runOutputDir, "07_run_manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    throw error;
  }
}

function bindTurnIds(schema: Record<string, unknown>, turnIds: string[]): Record<string, unknown> {
  const bound = structuredClone(schema) as { $defs?: { source?: { properties?: Record<string, unknown> } } };
  const sourceProperties = bound.$defs?.source?.properties;
  if (!sourceProperties) throw new Error("El schema no contiene la definición de source.");
  sourceProperties.turn_id = { type: "string", enum: turnIds };
  return bound;
}

async function main(): Promise<void> {
  const inputPath = process.argv[2];
  if (!inputPath) throw new Error("Uso: npm run process -- ruta/a/transcripcion.md");
  const result = await runPipeline(inputPath);
  console.log(`Output generado en: ${result.outputDir}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
