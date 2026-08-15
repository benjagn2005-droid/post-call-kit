import Ajv2020 from "ajv/dist/2020.js";
import type { ErrorObject } from "ajv";
import type { Transcript } from "./transcript.js";

export type ExtractionStatus = "explicit" | "needs_review";

export interface SourceRef {
  turn_id: string;
}

export interface Source extends SourceRef {
  start_line: number;
  end_line: number;
  excerpt: string;
}

export interface ModelEvidenceItem {
  value: string;
  status: ExtractionStatus;
  source: SourceRef;
}

export interface EvidenceItem extends Omit<ModelEvidenceItem, "source"> {
  source: Source;
}

export interface ModelActionItem extends ModelEvidenceItem {
  owner: string | null;
  due_date: string | null;
}

export interface ActionItem extends Omit<ModelActionItem, "source"> {
  source: Source;
}

export interface ModelQuestionAnswer {
  question: string;
  answer_summary: string | null;
  status: ExtractionStatus;
  source: { question: SourceRef; answers: SourceRef[] };
}

export interface QuestionAnswer extends Omit<ModelQuestionAnswer, "source"> {
  source: { question: Source; answers: Source[] };
}

export interface PostCallModelOutput {
  relevant_information: ModelEvidenceItem[];
  objections: ModelEvidenceItem[];
  commitments: ModelActionItem[];
  tasks: ModelActionItem[];
  open_questions: ModelEvidenceItem[];
  questions_and_answers: ModelQuestionAnswer[];
}

export interface PostCallOutput {
  relevant_information: EvidenceItem[];
  objections: EvidenceItem[];
  commitments: ActionItem[];
  tasks: ActionItem[];
  open_questions: EvidenceItem[];
  questions_and_answers: QuestionAnswer[];
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

interface AjvValidator {
  (value: unknown): boolean;
  errors?: ErrorObject[] | null;
}

interface AjvInstance {
  compile(schema: object): AjvValidator;
}

const AjvConstructor = Ajv2020 as unknown as new (options: { allErrors: boolean; strict: boolean }) => AjvInstance;

export function validatePostCallOutput(schema: object, value: unknown, transcript: Transcript): ValidationResult {
  const ajv = new AjvConstructor({ allErrors: true, strict: false });
  const validate = ajv.compile(schema);
  const errors = validate(value) ? [] : formatAjvErrors(validate.errors ?? []);
  if (errors.length > 0) return { valid: false, errors };

  for (const source of collectSourceRefs(value as PostCallModelOutput)) {
    if (!transcript.turns.some((turn) => turn.id === source.turn_id)) errors.push(`TURN inexistente: ${source.turn_id}.`);
  }

  return { valid: errors.length === 0, errors };
}

export function hydratePostCallOutput(value: PostCallModelOutput, transcript: Transcript): PostCallOutput {
  const hydrateSource = (source: SourceRef): Source => {
    const turn = transcript.turns.find((candidate) => candidate.id === source.turn_id);
    if (!turn) throw new Error(`TURN inexistente: ${source.turn_id}.`);
    return { ...source, start_line: turn.lineNumber, end_line: turn.lineNumber, excerpt: turn.text };
  };
  const hydrateItem = (item: ModelEvidenceItem): EvidenceItem => ({ ...item, source: hydrateSource(item.source) });
  const hydrateAction = (item: ModelActionItem): ActionItem => ({ ...item, source: hydrateSource(item.source) });

  return {
    relevant_information: value.relevant_information.map(hydrateItem),
    objections: value.objections.map(hydrateItem),
    commitments: value.commitments.map(hydrateAction),
    tasks: value.tasks.map(hydrateAction),
    open_questions: value.open_questions.map(hydrateItem),
    questions_and_answers: value.questions_and_answers.map((item) => ({
      ...item,
      source: { question: hydrateSource(item.source.question), answers: item.source.answers.map(hydrateSource) }
    }))
  };
}

export function collectSourceRefs(value: PostCallModelOutput): SourceRef[] {
  return [
    ...value.relevant_information.map((item) => item.source),
    ...value.objections.map((item) => item.source),
    ...value.commitments.map((item) => item.source),
    ...value.tasks.map((item) => item.source),
    ...value.open_questions.map((item) => item.source),
    ...value.questions_and_answers.flatMap((item) => [item.source.question, ...item.source.answers])
  ];
}

function formatAjvErrors(errors: ErrorObject[]): string[] {
  return errors.map((error) => `${error.instancePath || "/"} ${error.message ?? "inválido"}`);
}
