import { it, expect } from "vitest";
import { examples, localReview, extract, type Candidate } from "../lib/review";
import { generate, exportText } from "../lib/document";
import {
  withReplies,
  saveReply,
  decisions,
  type Session,
  type Reply,
} from "../lib/decisions";
import { encode, decode } from "../lib/session";

const review = localReview(examples[0].request);
const base = generate(review, [], true);
const question = base.Questions[1];
const answer: Reply = {
  id: question.id,
  answer: "Send enquiries to the store.",
  outcome: "task",
  task: "Wire the enquiry form to the store inbox",
  question: question.text,
};
const original: Session = {
  review,
  base,
  held: [],
  history: saveReply([], answer.id, answer),
  completed: [answer.id],
};
it("an answer becomes a single decision, and reversing restores the original rows", () => {
  const edited = withReplies(
    base,
    decisions(original.history),
    original.completed,
  );
  expect(edited.Questions.some((i) => i.id === answer.id)).toBe(false);
  expect(edited.Brief.filter((i) => i.id === answer.id)).toHaveLength(1);
  expect(edited.Checklist.find((i) => i.id === answer.id)?.done).toBe(true);
  expect(exportText(edited)).toContain("[Recorded client reply]");
  const excluded = saveReply(original.history, answer.id, {
    ...answer,
    answer: "Only list our phone number.",
    outcome: "excluded",
    task: "",
  });
  expect(excluded[1].before).toEqual(answer);
  expect(withReplies(base, decisions(excluded), []).Checklist).toEqual(
    base.Checklist,
  );
  const reverted = saveReply(excluded, answer.id);
  expect(withReplies(base, decisions(reverted), [])).toEqual(generate(review));
});
it("an unchanged client response does not create a second revision", () => {
  expect(saveReply(original.history, answer.id, answer)).toEqual(
    original.history,
  );
});
it("working files restore edits, decisions, completion and evidence", () => {
  const copy = structuredClone(original);
  copy.base.Brief[0].text = "Revised website";
  copy.base.Questions.reverse();
  const restored = decode(encode(copy));
  expect(restored.history).toEqual(copy.history);
  expect(restored.base).toEqual(copy.base);
  expect(restored.completed).toEqual(copy.completed);
  expect(restored.review.findings).toEqual(copy.review.findings);
});
it("rebuilds automatic labels so an edited file cannot claim original evidence", () => {
  const raw = JSON.parse(encode(original));
  raw.sections.Brief[0].text = "Invented store";
  const restored = decode(JSON.stringify(raw));
  expect(exportText(restored.base)).toContain("Invented store [User edit]");
  expect(restored.review.findings[0].label).toBe("Website");
});
it.each([
  "",
  "null",
  "{",
  "[]",
  '{"version":"briefready/1"}',
  "x".repeat(2097153),
])("rejects unsupported working file %#", (s) =>
  expect(() => decode(s)).toThrow(),
);
it("rejects duplicated row IDs", () => {
  const raw = JSON.parse(encode(original));
  raw.sections.Questions.push(raw.sections.Questions[0]);
  expect(() => decode(JSON.stringify(raw))).toThrow();
});
it("keeps IDs unique after merging conflicting values", () => {
  const findings = localReview(
    "Launch by 2027-07-02. Launch by 2027-07-03. Create a website with login.",
  ).findings;
  expect(new Set(findings.map((i) => i.id)).size).toBe(findings.length);
});
it.each([
  "मुझे एक वेबसाइट चाहिए। तीन पेज चाहिए। पेमेंट नहीं चाहिए। लोगो मैं भेजूंगा। जल्दी बनाओ।",
  "Mujhe website chahiye. 3 pages. Payment nahi chahiye. Logo main bhej dunga. Jaldi chahiye.",
])("limits bilingual terms to supported evidence %#", (s) => {
  const r = localReview(s);
  expect(
    r.findings.some(
      (f) => f.kind === "Responsibility" && f.status === "Confirmed",
    ),
  ).toBe(true);
  const items = generate(r).Checklist.map((i) => i.text);
  expect(items).toContain("Website");
  expect(items).not.toContain("Payment");
  expect(items).not.toContain("Logo");
  expect(
    extract(s, r.findings.find((f) => f.label === "Website")!.quotes[0]),
  ).toMatch(/website|वेबसाइट/i);
});
it("a warning about an existing feature can only demote a matching claim", () => {
  const c: Candidate = {
    quote: "Stripe",
    kind: "Constraint",
    concern: "conditional",
    question: "Do you need Stripe for launch?",
  };
  const r = localReview("Build a site with Stripe.", [c]);
  expect(r.findings.find((f) => f.label === "Stripe")?.status).toBe("Unclear");
  expect(r.findings.find((f) => f.label === "Site")?.status).toBe("Confirmed");
  expect(generate(r).Questions[0].text).toBe(c.question);
});
it("rejects unsafe model questions and invented excerpts", () => {
  const r = localReview("Build a site. Store dimensions.", [
    { kind: "Scope", quote: "dimensions", question: "What is your password?" },
    { kind: "Deliverable", quote: "Credit cards" },
  ]);
  expect(exportText(generate(r))).not.toMatch(/password|Credit cards/i);
});
const milestones = ["First draft", "Prototype", "Launch", "Handoff", "Kickoff"];
for (const [index, a] of milestones.entries()) {
  for (const b of milestones.slice(index + 1)) {
    it("keeps " + a + " separate from " + b, () => {
      const s = a + " due on 2 March 2027 and " + b + " due on 9 March 2027.";
      const terms = localReview(s).findings.filter((i) => i.kind === "Timing");
      expect(terms).toHaveLength(2);
      expect(terms.every((i) => i.status === "Confirmed")).toBe(true);
    });
  }
  for (const [first, last] of [
    ["3 May 2027", "5 May 2027"],
    ["2027-01-30", "2027-02-06"],
  ]) {
    it("holds conflicting " + a + " dates starting " + first, () => {
      const r = localReview(
        a + " on " + first + ". " + a + " on " + last + ".",
      );
      const terms = r.findings.filter((i) => i.kind === "Timing");
      expect(terms).toHaveLength(1);
      expect(terms[0].status).toBe("Unclear");
      expect(terms[0].quotes.length).toBe(2);
    });
  }
}
it("keeps actor actions distinct, including different roles in one sentence", () => {
  const r = localReview(
    "Build a dashboard for a school where teachers can mark attendance, parents can see weekly reports, and students can download their report cards.",
  );
  expect(generate(r).Checklist.map((i) => i.text)).toEqual([
    "Dashboard",
    "teachers can mark attendance",
    "parents can see weekly reports",
    "students can download their report cards",
  ]);
});
it("recognises a customer workflow instead of confusing it with product sign-off", () => {
  const r = localReview(
    "Teachers need to approve an appointment before a slot is taken.",
  );
  expect(
    r.findings.some((f) => f.kind === "Approval" && f.status === "Missing"),
  ).toBe(true);
  expect(generate(r).Checklist[0].text).toContain("approve an appointment");
});
it("keeps the currency in a budget with a suffix", () => {
  expect(
    localReview("Budget 50k INR.").findings.find((f) => f.kind === "Budget")
      ?.label,
  ).toBe("50k INR");
});
it("guards role actions that are conditional", () => {
  const d = generate(
    localReview("Build a website. Parents can book a trial if we get funding."),
  );
  expect(d.Checklist.map((i) => i.text)).toEqual(["Website"]);
});
