import { readFile } from "node:fs/promises";
import path from "node:path";

export interface TranscriptTurn {
  id: string;
  lineNumber: number;
  text: string;
}

export interface Transcript {
  inputPath: string;
  normalized: string;
  lines: string[];
  turns: TranscriptTurn[];
  numbered: string;
}

export async function readTranscript(inputPath: string): Promise<Transcript> {
  const extension = path.extname(inputPath).toLowerCase();
  if (extension !== ".md" && extension !== ".txt") throw new Error("El input debe ser un archivo .md o .txt.");

  const bytes = await readFile(inputPath);
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error("El input debe estar codificado como UTF-8 válido.");
  }

  const normalized = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const lines = normalized.split("\n");
  const turns = lines.flatMap((line, index) => line.trim() ? [{ id: `TURN_${String(index + 1).padStart(3, "0")}`, lineNumber: index + 1, text: line }] : []);
  const numbered = turns.map((turn) => `[${turn.id}] ${turn.text}`).join("\n");
  return { inputPath, normalized, lines, turns, numbered };
}

export function sourceText(lines: string[], startLine: number, endLine: number): string {
  return lines.slice(startLine - 1, endLine).join("\n");
}
