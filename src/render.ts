import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { RunManifest } from "./manifest.js";
import type { ActionItem, EvidenceItem, PostCallOutput, QuestionAnswer, Source } from "./validate.js";

export interface RenderConfig {
  includeSourceExcerpts: boolean;
  includeFollowUpDraft: boolean;
  includeProposalBrief: boolean;
}

function sourceLabel(source: Source, includeExcerpt: boolean): string {
  const range = `L${source.start_line}-L${source.end_line}`;
  return includeExcerpt ? `${range}: ${source.excerpt}` : range;
}

function itemsMarkdown(items: EvidenceItem[], includeExcerpt: boolean): string {
  if (items.length === 0) return "- Ninguno.\n";
  return items.map((item) => `- **${item.status}** — ${item.value}\n  - Fuente: ${sourceLabel(item.source, includeExcerpt)}`).join("\n") + "\n";
}

function actionsMarkdown(items: ActionItem[], includeExcerpt: boolean): string {
  if (items.length === 0) return "- Ninguno.\n";
  return items.map((item) => `- **${item.status}** — ${item.value}\n  - Owner: ${item.owner ?? "null"}\n  - Fecha: ${item.due_date ?? "null"}\n  - Fuente: ${sourceLabel(item.source, includeExcerpt)}`).join("\n") + "\n";
}

function questionsAndAnswersMarkdown(items: QuestionAnswer[], includeExcerpt: boolean): string {
  if (items.length === 0) return "- Ninguna.\n";
  return items.map((item) => {
    const answers = item.source.answers.map((source) => sourceLabel(source, includeExcerpt)).join(" | ") || "Sin respuesta suficiente.";
    return `- **Pregunta:** ${item.question}\n  - **Respuesta:** ${item.answer_summary ?? "Pendiente de revisión."}\n  - Estado: ${item.status}\n  - Fuente pregunta: ${sourceLabel(item.source.question, includeExcerpt)}\n  - Fuentes respuesta: ${answers}`;
  }).join("\n") + "\n";
}

export function buildFollowUpDraft(output: PostCallOutput, includeExcerpt: boolean): string {
  return `# Borrador de seguimiento\n\n**Estado: borrador. Requiere revisión humana antes de envío.**\n\n## Resumen / contexto relevante\n\n${itemsMarkdown(output.relevant_information, includeExcerpt)}\n## Lo acordado\n\n${actionsMarkdown(output.commitments, includeExcerpt)}\n## Próximos pasos\n\n${actionsMarkdown(output.tasks, includeExcerpt)}\n## Pendientes por definir\n\n${itemsMarkdown(output.open_questions, includeExcerpt)}`;
}

export function buildProposalBrief(output: PostCallOutput, includeExcerpt: boolean): string {
  return `# Insumos para propuesta\n\n**Estado: borrador. No es una propuesta comercial final.**\n\n## Contexto / situación actual\n\n${itemsMarkdown(output.relevant_information, includeExcerpt)}\n## Restricciones / preocupaciones\n\n${itemsMarkdown(output.objections, includeExcerpt)}\n## Compromisos\n\n${actionsMarkdown(output.commitments, includeExcerpt)}\n## Próximas acciones\n\n${actionsMarkdown(output.tasks, includeExcerpt)}\n## Pendientes por definir\n\n${itemsMarkdown(output.open_questions, includeExcerpt)}`;
}

export function buildPostCallReport(output: PostCallOutput, includeExcerpt: boolean): string {
  return `# Reporte post-llamada\n\n**Estado: borrador. Requiere revisión humana antes de uso externo.**\n\n## Qué quiere conseguir\n\n${itemsMarkdown(output.relevant_information, includeExcerpt)}\n## Preguntas y respuestas\n\n${questionsAndAnswersMarkdown(output.questions_and_answers, includeExcerpt)}\n## Requerimientos / preferencias\n\n${itemsMarkdown(output.relevant_information, includeExcerpt)}\n## Qué quedó acordado\n\n${actionsMarkdown(output.commitments, includeExcerpt)}\n## Qué falta definir\n\n${itemsMarkdown(output.open_questions, includeExcerpt)}\n## Próximos pasos\n\n${actionsMarkdown(output.tasks, includeExcerpt)}\n## Información para preparar la propuesta\n\n${buildProposalBrief(output, includeExcerpt)}`;
}

export async function renderOutputs(outputDir: string, output: PostCallOutput, manifest: RunManifest, config: RenderConfig): Promise<void> {
  await mkdir(outputDir, { recursive: true });
  const evidence = {
    canonical_extraction: output,
    derived_output_sources: {
      proposal_brief: ["relevant_information", "objections", "commitments", "tasks", "open_questions"],
      follow_up_draft: ["relevant_information", "commitments", "tasks", "open_questions"],
      post_call_report: ["relevant_information", "questions_and_answers", "commitments", "tasks", "open_questions", "objections"]
    }
  };

  await Promise.all([
    writeFile(path.join(outputDir, "01_context.md"), `# Contexto relevante\n\n${itemsMarkdown(output.relevant_information, config.includeSourceExcerpts)}\n# Preguntas abiertas\n\n${itemsMarkdown(output.open_questions, config.includeSourceExcerpts)}`, "utf8"),
    writeFile(path.join(outputDir, "02_objections_commitments_tasks.md"), `# Objeciones / preocupaciones\n\n${itemsMarkdown(output.objections, config.includeSourceExcerpts)}\n# Compromisos\n\n${actionsMarkdown(output.commitments, config.includeSourceExcerpts)}\n# Tareas\n\n${actionsMarkdown(output.tasks, config.includeSourceExcerpts)}`, "utf8"),
    writeFile(path.join(outputDir, "03_follow_up_draft.md"), config.includeFollowUpDraft ? buildFollowUpDraft(output, config.includeSourceExcerpts) : "# Borrador de seguimiento\n\nDesactivado por configuración.\n", "utf8"),
    writeFile(path.join(outputDir, "04_proposal_brief.md"), config.includeProposalBrief ? buildProposalBrief(output, config.includeSourceExcerpts) : "# Insumos para propuesta\n\nDesactivado por configuración.\n", "utf8"),
    writeFile(path.join(outputDir, "POST_CALL_REPORT.md"), buildPostCallReport(output, config.includeSourceExcerpts), "utf8"),
    writeFile(path.join(outputDir, "05_evidence.json"), `${JSON.stringify(evidence, null, 2)}\n`, "utf8"),
    writeFile(path.join(outputDir, "06_raw_structured_output.json"), `${JSON.stringify(output, null, 2)}\n`, "utf8"),
    writeFile(path.join(outputDir, "07_run_manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8")
  ]);
}
