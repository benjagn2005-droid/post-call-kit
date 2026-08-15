import "dotenv/config";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { combinedHash, fileSha256, semanticHashes } from "../src/manifest.js";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const freezePath = path.join(rootDir, "evaluation", "semantic_freeze.json");
const gatePath = path.join(rootDir, "evaluation", "pre_real_gate.json");
const runtimeDirectories = ["prompts", "schemas", "src", "config", "scripts"];

async function snapshot(): Promise<void> {
  const model = process.env.OPENAI_MODEL?.trim();
  if (!model) throw new Error("Falta OPENAI_MODEL para congelar el modelo.");
  const hashes = await semanticHashes(rootDir);
  const record = { created_at: new Date().toISOString(), requested_model: model, hashes, combined_semantic_hash: combinedHash(hashes) };
  await writeFile(freezePath, `${JSON.stringify(record, null, 2)}\n`, "utf8");
  console.log(`Freeze guardado en: ${path.relative(rootDir, freezePath)}`);
}

async function verify(inputArgument: string | undefined, referenceArgument: string | undefined): Promise<void> {
  const inputRelativePath = safeRelativePath(inputArgument, "--input");
  const referenceRelativePath = safeRelativePath(referenceArgument, "--reference");
  if (inputRelativePath === referenceRelativePath) throw new Error("La fixture y la referencia humana deben ser archivos distintos.");

  const inputPath = path.join(rootDir, inputRelativePath);
  const referencePath = path.join(rootDir, referenceRelativePath);
  const [freeze, inputText, referenceText] = await Promise.all([
    readFile(freezePath, "utf8").then((raw) => JSON.parse(raw) as { requested_model: string; hashes: Record<string, string>; combined_semantic_hash: string }),
    readFile(inputPath, "utf8"),
    readFile(referencePath, "utf8")
  ]);
  const model = process.env.OPENAI_MODEL?.trim();
  const hashes = await semanticHashes(rootDir);
  const mismatches = Object.keys(hashes).filter((file) => hashes[file] !== freeze.hashes[file]);
  const runtimeLeakMatches = await findRuntimeLeaks(inputRelativePath, referenceRelativePath, inputText, referenceText);
  const record = {
    verified_at: new Date().toISOString(),
    requested_model: model ?? null,
    freeze_model: freeze.requested_model,
    model_matches: model === freeze.requested_model,
    combined_semantic_hash: combinedHash(hashes),
    freeze_combined_semantic_hash: freeze.combined_semantic_hash,
    changed_files: mismatches,
    input_path: inputRelativePath,
    input_sha256: await fileSha256(inputPath),
    reference_path: referenceRelativePath,
    reference_sha256: await fileSha256(referencePath),
    runtime_leak_matches: runtimeLeakMatches,
    pass: model === freeze.requested_model && mismatches.length === 0 && runtimeLeakMatches.length === 0
  };
  await writeFile(gatePath, `${JSON.stringify(record, null, 2)}\n`, "utf8");
  if (!record.pass) throw new Error("El gate pre-real falló. Revisá evaluation/pre_real_gate.json.");
  console.log(`Gate pre-real aprobado: ${path.relative(rootDir, gatePath)}`);
}

function safeRelativePath(argument: string | undefined, option: string): string {
  if (!argument) throw new Error(`Falta ${option}.`);
  const candidate = path.resolve(rootDir, argument);
  const relative = path.relative(rootDir, candidate).replaceAll("\\", "/");
  if (!relative || relative.startsWith("../") || path.isAbsolute(relative)) throw new Error(`${option} debe estar dentro del proyecto.`);
  return relative;
}

async function findRuntimeLeaks(inputRelativePath: string, referenceRelativePath: string, inputText: string, referenceText: string): Promise<Array<{ candidate: string; files: string[] }>> {
  const runtimeFiles = (await Promise.all(runtimeDirectories.map((directory) => collectFiles(path.join(rootDir, directory))))).flat();
  runtimeFiles.push(path.join(rootDir, "package.json"));
  const contents = await Promise.all(runtimeFiles.map(async (file) => ({ file: path.relative(rootDir, file).replaceAll("\\", "/"), text: await readFile(file, "utf8") })));
  const candidates = [...new Set([
    inputRelativePath,
    referenceRelativePath,
    path.basename(inputRelativePath),
    path.basename(referenceRelativePath),
    ...distinctiveLines(inputText),
    ...distinctiveLines(referenceText)
  ])];
  return candidates.flatMap((candidate) => {
    const files = contents.filter((entry) => entry.text.includes(candidate)).map((entry) => entry.file);
    return files.length ? [{ candidate, files }] : [];
  });
}

function distinctiveLines(text: string): string[] {
  return text.split(/\r?\n/).map((line) => line.trim()).filter((line) => line.length >= 32);
}

async function collectFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async (entry) => {
    const candidate = path.join(directory, entry.name);
    return entry.isDirectory() ? collectFiles(candidate) : [candidate];
  }));
  return nested.flat();
}

const [command, ...argumentsList] = process.argv.slice(2);
const inputIndex = argumentsList.indexOf("--input");
const referenceIndex = argumentsList.indexOf("--reference");
const inputArgument = inputIndex >= 0 ? argumentsList[inputIndex + 1] : undefined;
const referenceArgument = referenceIndex >= 0 ? argumentsList[referenceIndex + 1] : undefined;

if (command === "snapshot") snapshot().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
else if (command === "verify") verify(inputArgument, referenceArgument).catch((error) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
else { console.error("Uso: tsx scripts/freeze.ts <snapshot|verify> [--input ruta --reference ruta]"); process.exitCode = 1; }
