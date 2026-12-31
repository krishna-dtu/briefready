import { z } from "zod";
import { generate, type Section, type Draft } from "./document";
import { kinds, localReview, problem } from "./review";
import { type Session, LOG_LIMIT, decisions, saveReply } from "./decisions";
// Working files carry only untrusted text and choices. Rebuild original
// claims, quotes, identifiers, status and source positions from the input.
const plain = z
  .string()
  .max(6000)
  .refine((t) => t.trim().length > 0);
const key = z.string().regex(/^[fm][0-9]{1,8}$/);
const entry = z
  .object({ id: key, text: plain, done: z.boolean().optional() })
  .strict();
const step = z
  .object({
    id: key,
    after: z
      .object({
        question: plain,
        answer: z.string().trim().min(1).max(1400),
        outcome: z.enum(["brief", "excluded", "task"]),
        task: z.string().max(240),
      })
      .strict()
      .optional(),
  })
  .strict();
const schema = z
  .object({
    version: z.literal("briefready/2.1"),
    source: plain,
    candidates: z
      .array(
        z
          .object({
            quote: z.string().min(1).max(180),
            kind: z.enum(kinds),
            concern: z
              .enum(["conditional", "clarify", "context", "requirement"])
              .optional(),
            question: z.string().max(210).optional(),
          })
          .strict(),
      )
      .max(40),
    held: z.array(key).max(2000),
    completed: z.array(key).max(LOG_LIMIT),
    sections: z
      .object({
        Brief: z.array(entry).max(2400),
        Checklist: z.array(entry).max(2400),
        Questions: z.array(entry).max(2400),
      })
      .strict(),
    changes: z.array(step).max(LOG_LIMIT),
  })
  .strict();
export const FILE_LIMIT = 2 * 1024 * 1024;
export function encode(session: Session) {
  const { review, base, history, held, completed } = session;
  const rows = (s: Section) =>
    base[s].map(({ id, text, done }) => ({ id, text, done }));
  const body = {
    version: "briefready/2.1",
    source: review.source,
    candidates: review.candidates ?? [],
    held,
    completed,
    sections: {
      Brief: rows("Brief"),
      Checklist: rows("Checklist"),
      Questions: rows("Questions"),
    },
    changes: history.map(({ id, after }) => ({
      id,
      after: after
        ? {
            question: after.question,
            answer: after.answer,
            outcome: after.outcome,
            task: after.task,
          }
        : undefined,
    })),
  };
  const json = JSON.stringify(body);
  if (new TextEncoder().encode(json).byteLength > FILE_LIMIT)
    throw Error("Working file too large");
  schema.parse(body);
  return json;
}
export function decode(json: string): Session {
  if (json.length > FILE_LIMIT) throw Error();
  const state = schema.parse(JSON.parse(json));
  if (problem(state.source)) throw Error();
  const review = localReview(state.source, state.candidates);
  review.note = [
    "Opened from a working file. Check the original and any recorded replies before sharing.",
    review.note,
  ]
    .filter(Boolean)
    .join(" ");
  const { held, completed } = state;
  const known = new Map(review.findings.map((f) => [f.id, f]));
  if (held.some((id) => known.get(id)?.status !== "Confirmed")) throw Error();
  const template = generate(review, held, true);
  const base: Draft = { Brief: [], Checklist: [], Questions: [] };
  const custom = new Set<string>();
  for (const s of Object.keys(base) as Section[]) {
    const seen = new Set<string>(),
      ref = new Map(template[s].map((i) => [i.id, i]));
    for (const row of state.sections[s]) {
      if (seen.has(row.id)) throw Error();
      seen.add(row.id);
      const original = ref.get(row.id);
      if (row.id.startsWith("m")) {
        if (custom.has(row.id)) throw Error();
        custom.add(row.id);
        base[s].push({ ...row, group: "Note", sourceIds: [] });
      } else if (original) base[s].push({ ...original, ...row });
      else throw Error();
    }
  }
  let history: Session["history"] = [];
  for (const { id, after } of state.changes) {
    const f = known.get(id);
    if (!id.startsWith("m") && !f) throw Error();
    if (after && (after.outcome === "task" ? !after.task.trim() : !!after.task))
      throw Error();
    history = saveReply(history, id, after ? { ...after, id } : undefined);
  }
  for (const id of decisions(history).keys()) {
    if (id.startsWith("m") && !base.Questions.some((i) => i.id === id))
      throw Error();
    if (known.get(id)?.status === "Confirmed" && !held.includes(id))
      throw Error();
  }
  return { review, base, held, history, completed };
}
