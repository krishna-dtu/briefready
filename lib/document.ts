import type { Finding, Review, Kind } from "./review";
export type Item = {
  id: string;
  text: string;
  original?: string;
  done?: boolean;
  reply?: boolean;
  group: string;
  sourceIds: string[];
};
export type Section = "Brief" | "Checklist" | "Questions";
export type Draft = Record<Section, Item[]>;
const roles: Record<Kind, string> = {
  Project: "Project",
  Deliverable: "Deliverables",
  Constraint: "Requirements",
  Timing: "Schedule",
  Budget: "Budget",
  Responsibility: "Responsibilities",
  Approval: "Acceptance",
  Scope: "Scope",
  Style: "Design direction",
  Exclusion: "Exclusions",
};
function item(f: Finding, text: string, group: string): Item {
  return { id: f.id, text, original: text, group, sourceIds: [f.id] };
}
const clean = (s: string) => s.replace(/\s+/g, " ").trim();
export function generate(
  review: Review,
  held: string[] = [],
  pool = false,
): Draft {
  const known = review.findings.filter(
    (f) => f.status === "Confirmed" && !held.includes(f.id),
  );
  const open = review.findings.filter(
    (f) => f.status !== "Confirmed" || held.includes(f.id),
  );
  const ordered = Object.keys(roles) as Kind[];
  const facts = known.sort(
    (a, b) => ordered.indexOf(a.kind) - ordered.indexOf(b.kind),
  );
  const Brief = facts.map((f) => item(f, f.label, roles[f.kind]));
  const Checklist = facts
    .filter(
      (f) =>
        ["Project", "Deliverable", "Scope"].includes(f.kind) ||
        f.label === "Mobile-compatible layout" ||
        /responsive|mobile[- ]friendly/i.test(f.label),
    )
    .map((f) => item(f, f.label, "Deliverables"));
  const Questions: Item[] = [];
  const seen = new Set<string>();
  for (const f of [...open].sort((a, b) => a.priority - b.priority)) {
    const hold = held.includes(f.id);
    const tag = hold
      ? "Review requested"
      : f.status === "Missing"
        ? f.label
        : f.kind + " · " + f.label;
    Brief.push(item(f, tag + " — To be confirmed", "Open decisions"));
    let q =
      f.question || "Can you confirm whether “" + f.label + "” is required?";
    if (hold)
      Brief[Brief.length - 1] = item(
        f,
        f.label + " — To be confirmed",
        "Open decisions",
      );
    const k =
      !hold && f.kind === "Timing" && f.priority !== 0
        ? "timing"
        : clean(q.toLowerCase());
    if (seen.has(k) || (!pool && Questions.length >= 7)) continue;
    seen.add(k);
    Questions.push(item(f, q, hold ? "Review" : f.kind));
  }
  return { Brief, Checklist, Questions };
}
// Preserve manual edits and positions while changing what is considered safe.
// An item that moves from confirmed to open must never keep its old assertion.
export function reconcile(previous: Draft, next: Draft, before: Draft): Draft {
  const result: Draft = { Brief: [], Checklist: [], Questions: [] };
  for (const section of Object.keys(result) as Section[]) {
    const base = before[section],
      fresh = next[section];
    for (const old of previous[section]) {
      if (old.original === undefined) {
        result[section].push(old);
        continue;
      }
      const replacement = fresh.find((i) => i.id === old.id);
      if (replacement && replacement.group === old.group)
        result[section].push(old);
    }
    for (const row of fresh) {
      if (!base.some((i) => i.id === row.id && i.group === row.group))
        result[section].push(row);
    }
  }
  return result;
}
export function isPersonal(i: Item) {
  return !i.reply && (i.original === undefined || i.original !== i.text);
}
export function format(section: Section, items: Item[]) {
  if (section === "Brief") {
    const fields = new Map<string, string[]>();
    for (const item of items) {
      const rows = fields.get(item.group) ?? [];
      rows.push(
        item.text +
          (item.reply
            ? " [Recorded client reply]"
            : isPersonal(item)
              ? " [User edit]"
              : ""),
      );
      fields.set(item.group, rows);
    }
    return [...fields]
      .map(
        ([name, rows]) =>
          name + "\n" + rows.map((row) => "• " + row).join("\n"),
      )
      .join("\n\n");
  }
  const entries = items.map((i, j) => {
    const label = i.reply
      ? " [Recorded client reply]"
      : isPersonal(i)
        ? " [User edit]"
        : "";
    if (section === "Checklist")
      return (i.done ? "[x] " : "[ ] ") + i.text + label;
    return j + 1 + ". " + i.text;
  });
  return entries.join("\n");
}
export function exportText(d: Draft) {
  return [
    "PROJECT BRIEF · DRAFT FOR REVIEW",
    format("Brief", d.Brief) || "No brief entries.",
    "DELIVERABLES",
    format("Checklist", d.Checklist) || "No deliverables selected.",
    "QUESTIONS FOR THE CLIENT",
    format("Questions", d.Questions) || "No open questions.",
  ].join("\n\n");
}
