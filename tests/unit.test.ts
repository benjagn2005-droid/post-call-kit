import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { buildFollowUpDraft, buildPostCallReport, buildProposalBrief } from "../src/render.js";
import { readTranscript, sourceText, type Transcript } from "../src/transcript.js";
import { hydratePostCallOutput, validatePostCallOutput, type PostCallModelOutput } from "../src/validate.js";

function modelOutput(): PostCallModelOutput {
  return {
    relevant_information: [{ value: "contexto material", status: "explicit", source: { turn_id: "TURN_001" } }],
    objections: [{ value: "restricción material", status: "explicit", source: { turn_id: "TURN_002" } }],
    commitments: [{ value: "compromiso material", status: "explicit", owner: null, due_date: "2027-08-24", source: { turn_id: "TURN_003" } }],
    tasks: [{ value: "tarea material", status: "explicit", owner: null, due_date: null, source: { turn_id: "TURN_004" } }],
    open_questions: [{ value: "pendiente material", status: "needs_review", source: { turn_id: "TURN_005" } }],
    questions_and_answers: [{ question: "pregunta material", answer_summary: "respuesta material", status: "explicit", source: { question: { turn_id: "TURN_006" }, answers: [{ turn_id: "TURN_007" }] } }]
  };
}

function testTranscript(lines: string[]): Transcript {
  return { inputPath: "test.md", normalized: lines.join("\n"), lines, turns: lines.map((text, index) => ({ id: `TURN_${String(index + 1).padStart(3, "0")}`, lineNumber: index + 1, text })), numbered: "" };
}

test("normaliza CRLF y conserva líneas", async () => {
  const transcript = await readTranscript("examples/smoke_transcript.md");
  assert.match(transcript.numbered, /^\[TURN_001\]/);
  assert.equal(sourceText(transcript.lines, 1, 1), transcript.lines[0]);
  assert.ok(transcript.lines.length > 1);
});

test("el schema canónico recibe sólo rangos y rechaza referencias inexistentes", async () => {
  const realSchema = JSON.parse(await readFile("schemas/post_call.schema.json", "utf8"));
  const validShape = modelOutput();
  const transcript = testTranscript(["uno", "dos", "tres", "cuatro", "cinco", "seis", "siete"]);
  assert.equal(validatePostCallOutput(realSchema, validShape, transcript).valid, true);
  const withGeneratedExcerpt = structuredClone(validShape);
  (withGeneratedExcerpt.tasks[0].source as unknown as Record<string, unknown>).excerpt = "no debe llegar desde el modelo";
  const generatedExcerpt = validatePostCallOutput(realSchema, withGeneratedExcerpt, transcript);
  assert.equal(generatedExcerpt.valid, false);
  assert.match(generatedExcerpt.errors.join(" "), /additional properties/);
  validShape.relevant_information[0].source = { turn_id: "TURN_008" };
  const invalidTurn = validatePostCallOutput(realSchema, validShape, transcript);
  assert.equal(invalidTurn.valid, false);
  assert.match(invalidTurn.errors.join(" "), /TURN inexistente/);
});

test("reconstruye excerpts exactos desde el transcript normalizado", () => {
  const hydrated = hydratePostCallOutput(modelOutput(), testTranscript(["Primera línea.", "Segunda línea.", "Tercera línea.", "Cuarta línea.", "Quinta línea.", "Sexta línea.", "Séptima línea."]));
  assert.equal(hydrated.relevant_information[0].source.excerpt, "Primera línea.");
  assert.equal(hydrated.open_questions[0].source.excerpt, "Quinta línea.");
  assert.equal(hydrated.questions_and_answers[0].source.question.excerpt, "Sexta línea.");
  assert.equal(hydrated.questions_and_answers[0].source.answers[0].excerpt, "Séptima línea.");
});

test("los outputs derivados incluyen todas las categorías disponibles sin reformular hechos", () => {
  const output = hydratePostCallOutput(modelOutput(), testTranscript(["Primera línea.", "Segunda línea.", "Tercera línea.", "Cuarta línea.", "Quinta línea.", "Sexta línea.", "Séptima línea."]));
  const proposal = buildProposalBrief(output, false);
  const followUp = buildFollowUpDraft(output, false);
  const report = buildPostCallReport(output, false);
  for (const value of ["contexto material", "restricción material", "compromiso material", "tarea material", "pendiente material"]) {
    assert.match(proposal, new RegExp(value));
  }
  for (const value of ["contexto material", "compromiso material", "tarea material", "pendiente material"]) {
    assert.match(followUp, new RegExp(value));
  }
  assert.match(proposal, /2027-08-24/);
  assert.match(report, /pregunta material/);
  assert.match(report, /respuesta material/);
  assert.doesNotMatch(followUp, /se discutirá|quedamos en|se acordó/i);
});

test("los outputs derivados no agregan contenido cuando las categorías están vacías", () => {
  const empty = hydratePostCallOutput({ relevant_information: [], objections: [], commitments: [], tasks: [], open_questions: [], questions_and_answers: [] }, testTranscript(["línea"]));
  const proposal = buildProposalBrief(empty, false);
  const followUp = buildFollowUpDraft(empty, false);
  const report = buildPostCallReport(empty, false);
  assert.doesNotMatch(proposal, /contexto material|restricción material|compromiso material|tarea material|pendiente material/);
  assert.doesNotMatch(followUp, /contexto material|compromiso material|tarea material|pendiente material/);
  assert.equal((proposal.match(/Ninguno/g) ?? []).length, 5);
  assert.equal((followUp.match(/Ninguno/g) ?? []).length, 4);
  assert.doesNotMatch(report, /pregunta material|respuesta material/);
});
