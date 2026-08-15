import OpenAI from "openai";
import type { Transcript } from "./transcript.js";
import type { PostCallModelOutput } from "./validate.js";

export interface ExtractOptions {
  apiKey: string;
  model: string;
  prompt: string;
  schema: Record<string, unknown>;
  language: string;
}

export interface ExtractResult {
  output: PostCallModelOutput;
  responseId: string | null;
  returnedModel: string | null;
}

export async function extractPostCall(transcript: Transcript, options: ExtractOptions): Promise<ExtractResult> {
  const client = new OpenAI({ apiKey: options.apiKey, maxRetries: 0, timeout: 120_000 });
  const response = await client.responses.create({
    model: options.model,
    store: false,
    max_output_tokens: 8_000,
    input: [
      { role: "system", content: `${options.prompt}\n\nIdioma de salida: ${options.language}.` },
      { role: "user", content: transcript.numbered }
    ],
    text: {
      format: {
        type: "json_schema",
        name: "post_call_extraction",
        strict: true,
        schema: options.schema
      }
    }
  });

  if (response.status !== "completed") {
    throw new Error(`La respuesta del modelo no se completó: ${response.status}.`);
  }
  if (!response.output_text) {
    throw new Error("El modelo no devolvió output estructurado.");
  }

  let output: unknown;
  try {
    output = JSON.parse(response.output_text);
  } catch {
    throw new Error("El modelo devolvió un JSON que no pudo parsearse.");
  }

  return {
    output: output as PostCallModelOutput,
    responseId: response.id ?? null,
    returnedModel: response.model ?? null
  };
}
