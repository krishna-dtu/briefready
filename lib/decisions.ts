import type { Draft, Item } from "./document";
import type { Review } from "./review";

export type Outcome = "brief" | "task" | "excluded";
export type Reply = {
  id: string;
  question: string;
  answer: string;
  outcome: Outcome;
  task: string;
};
export type Change = { id: string; before?: Reply; after?: Reply };
export type Session = {
  review: Review;
  base: Draft;
  held: string[];
  history: Change[];
  completed: string[];
};
export const placement: Record<Outcome, string> = {
  brief: "Brief only",
  task: "Brief and checklist",
  excluded: "Out of scope",
};
export const LOG_LIMIT = 100;
export const replyLabel = "Client reply · recorded by you";

export function decisions(history: Change[]) {
  const result = new Map<string, Reply>();
  for (const event of history) {
    if (event.after) result.set(event.id, event.after);
    else result.delete(event.id);
  }
  return result;
}

export function saveReply(
  history: Change[],
  id: string,
  after?: Reply,
): Change[] {
  const before = decisions(history).get(id);
  if (!after && !before) return history;
  if (
    after &&
    before &&
    after.answer === before.answer &&
    after.task === before.task &&
    after.outcome === before.outcome
  )
    return history;
  return [...history, { id, before, after }];
}

// Render a derived draft. Reopening a decision exposes the same question,
// position and manual edits, even after the client changes an answer twice.
export function withReplies(
  base: Draft,
  replies: Map<string, Reply>,
  completed: string[],
): Draft {
  const facts: Item[] = [],
    tasks: Item[] = [];
  const open = (i: Item) => !replies.has(i.id);
  for (const r of replies.values()) {
    const row = {
      id: r.id,
      sourceIds: [],
      reply: true,
      group:
        r.outcome === "excluded" ? "Out of scope" : "Recorded client replies",
      text: r.question + "\n" + r.answer,
    };
    facts.push(row);
    if (r.outcome === "task")
      tasks.push({
        ...row,
        text: r.task,
        done: completed.includes(r.id),
        group: "Deliverables",
      });
  }
  const remaining = base.Brief.filter(open);
  return {
    Brief: [
      ...remaining.filter((i) => i.group !== "Open decisions"),
      ...facts,
      ...remaining.filter((i) => i.group === "Open decisions"),
    ],
    Checklist: [...base.Checklist.filter(open), ...tasks],
    Questions: base.Questions.filter(open).slice(0, 7),
  };
}
export function triggerQuestion(review: Review, base: Draft, id: string) {
  const linked = base.Questions.find((i) => i.id === id);
  if (linked) return linked.text;
  const finding = review.findings.find((i) => i.id === id);
  return (
    finding?.question ||
    "Should we include “" +
      (finding?.label || "this item") +
      "” in the first delivery?"
  );
}
export function changeSummary(reply: Reply | undefined) {
  return !reply
    ? "Open question"
    : placement[reply.outcome] +
        " · " +
        reply.answer +
        (reply.task ? "\nDeliverable · " + reply.task : "");
}
