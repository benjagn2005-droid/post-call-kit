import { createHash, randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const semanticFiles = [
  "config/post_call.config.json",
  "schemas/post_call.schema.json",
  "prompts/extraction.md",
  "src/transcript.ts",
  "src/extract.ts",
  "src/validate.ts",
  "src/render.ts",
  "src/manifest.ts",
  "src/run.ts"
];

export function sha256(value: string | Buffer): string {
  return createHash("sha256").update(value).digest("hex");
}

export async function fileSha256(filePath: string): Promise<string> {
  return sha256(await readFile(filePath));
}

export function createRunId(now = new Date()): string {
  return `${now.toISOString().replace(/[-:.]/g, "").replace("Z", "Z")}-${randomBytes(4).toString("hex")}`;
}

export async function semanticHashes(rootDir: string): Promise<Record<string, string>> {
  const entries = await Promise.all(semanticFiles.map(async (relative) => [relative, await fileSha256(path.join(rootDir, relative))] as const));
  return Object.fromEntries(entries);
}

export function combinedHash(hashes: Record<string, string>): string {
  return sha256(Object.entries(hashes).sort(([a], [b]) => a.localeCompare(b)).map(([file, hash]) => `${file}:${hash}`).join("\n"));
}

export interface RunManifest {
  run_id: string;
  started_at: string;
  completed_at: string | null;
  input_path: string;
  input_sha256: string;
  requested_model: string;
  returned_model: string | null;
  response_id: string | null;
  model_parameters: Record<string, unknown>;
  hashes: Record<string, string>;
  combined_semantic_hash: string;
  command: string;
  technical_validation: { status: "pending" | "pass" | "fail"; errors: string[] };
  semantic_output_received: boolean;
  events: string[];
}
