import { ReplyEditor, ChangeLog } from "./Replies";
import {
  decisions,
  withReplies,
  triggerQuestion,
  saveReply,
  placement,
  LOG_LIMIT,
  type Reply,
  type Session,
} from "../lib/decisions";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  MessageSquareText,
  History,
  Archive,
  ArrowDown,
  ArrowUp,
  ArrowRight,
  Check,
  CheckCircle2,
  CircleDashed,
  CircleHelp,
  Copy,
  Download,
  Flag,
  Plus,
  Printer,
  Undo2,
  Trash2,
  Pencil,
  FilePlus2,
} from "lucide-react";
import { extract, type Review, type Span, type Status } from "../lib/review";
import {
  generate,
  reconcile,
  format,
  type Item,
  type Section,
  isPersonal,
  exportText,
} from "../lib/document";
import { Dialog } from "./Dialog";

const tabs = ["Findings", "Brief", "Checklist", "Questions"] as const;
const notes = {
  Brief: "Check the scope and open decisions before sharing.",
  Checklist:
    "Only confirmed work is included automatically. Tick items as you finish them.",
  Questions:
    "Start with the decisions that affect the scope. Edit the wording and order before sending.",
};
const names = {
  Brief: "brief entry",
  Checklist: "deliverable",
  Questions: "question",
};
type Modal =
  | { type: "copy"; value: string }
  | { type: "reply"; id: string }
  | { type: "history" }
  | { type: "export" }
  | { type: "edit"; section: Section; item?: Item }
  | { type: "flag"; id: string };
function Tool({
  label,
  run,
  disable,
  children,
}: {
  label: string;
  run: () => void;
  disable?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      className="icon"
      title={label}
      aria-label={label}
      disabled={disable}
      onClick={run}
    >
      {children}
    </button>
  );
}
export function Workspace({
  review,
  session,
  onNew,
  onEdit,
}: {
  review: Review;
  session?: Session;
  onNew: () => void;
  onEdit: () => void;
}) {
  const [current, select] = useState<(typeof tabs)[number]>("Findings");
  const [held, setHeld] = useState<string[]>(session?.held ?? []);
  const [base, setBase] = useState(
    () => session?.base ?? generate(review, [], true),
  );
  const [history, changeHistory] = useState<Session["history"]>(
    session?.history ?? [],
  );
  const [completed, complete] = useState<string[]>(session?.completed ?? []);
  const replies = useMemo(() => decisions(history), [history]);
  const draft = useMemo(
    () => withReplies(base, replies, completed),
    [base, replies, completed],
  );
  const [saveIssue, setSaveIssue] = useState("");
  const [expanded, expand] = useState(false);
  const [picked, pick] = useState<Span | null>(null);
  const [modal, setModal] = useState<Modal | null>(null);
  const [editing, edit] = useState("");
  const [notice, tell] = useState("");
  const [undo, setUndo] = useState<{ section: Section; items: Item[] } | null>(
    null,
  );
  const id = useRef(
      Math.max(
        0,
        ...Object.values(base)
          .flat()
          .map((i) => (i.id.startsWith("m") ? Number(i.id.slice(1)) : 0)),
        ...history.map((e) =>
          e.id.startsWith("m") ? Number(e.id.slice(1)) : 0,
        ),
      ),
    ),
    title = useRef<HTMLHeadingElement>(null),
    results = useRef<HTMLElement>(null),
    original = useRef<HTMLElement>(null),
    quote = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => tell(""), 3200);
    return () => clearTimeout(t);
  }, [notice]);
  function highlight(p: Span, el: HTMLButtonElement) {
    quote.current = el;
    pick(p);
    requestAnimationFrame(() => {
      const block = original.current!,
        mark = block.querySelector("mark")!;
      const holder = mark.parentElement!;
      holder.scrollTop = mark.offsetTop - holder.clientHeight / 3;
      if (matchMedia("(max-width: 820px)").matches)
        block.scrollIntoView({ block: "start" });
      mark.focus({ preventScroll: true });
    });
  }
  function switchTab(tab: (typeof tabs)[number]) {
    select(tab);
    pick(null);
    setUndo(null);
    requestAnimationFrame(() => {
      if (results.current!.getBoundingClientRect().top < 0)
        results.current!.scrollIntoView({ block: "start" });
    });
  }
  const close = () => setModal(null);
  function toggle(key: string, confirmed = false) {
    const adding = !held.includes(key);
    if (
      !confirmed &&
      Object.values(draft).some((items) =>
        items.some((i) => i.id === key && (isPersonal(i) || i.done)),
      )
    ) {
      setModal({ type: "flag", id: key });
      return;
    }
    const next = adding ? [...held, key] : held.filter((k) => k !== key);
    setBase(
      reconcile(
        base,
        generate(review, next, true),
        generate(review, held, true),
      ),
    );
    setHeld(next);
    setUndo(null);
    close();
    tell(
      adding
        ? "Flagged for review. Draft updated."
        : "Restored to confirmed. Draft updated.",
    );
  }
  function update(section: Section, items: Item[], remember = false) {
    setUndo(remember ? { section, items: base[section] } : null);
    setBase({ ...base, [section]: items });
  }
  function move(section: Section, index: number, direction: number) {
    const items = [...base[section]];
    const a = items.indexOf(draft[section][index]),
      b = items.indexOf(draft[section][index + direction]);
    if (a < 0 || b < 0) return;
    [items[a], items[b]] = [items[b], items[a]];
    update(section, items);
  }
  function change(section: Section, item?: Item) {
    edit(item?.text ?? "");
    setModal({ type: "edit", section, item });
  }
  function save() {
    if (modal?.type !== "edit" || !editing.trim() || editing.length > 6000)
      return;
    const { section, item } = modal;
    const text = editing.trim();
    update(
      section,
      item
        ? base[section].map((i) => (i.id === item.id ? { ...i, text } : i))
        : [
            ...base[section],
            { id: "m" + ++id.current, text, group: "Note", sourceIds: [] },
          ],
      true,
    );
    close();
  }
  async function copy(section: Section) {
    const value = format(section, draft[section]);
    try {
      await navigator.clipboard.writeText(value);
      tell(section + " copied.");
    } catch {
      setModal({ type: "copy", value });
    }
  }
  function record(key: string, value?: Reply) {
    const prev = replies.get(key);
    const nextHistory = saveReply(history, key, value);
    if (nextHistory.length > LOG_LIMIT) {
      tell(
        "This review has 100 revisions. Export the draft to continue in a new review.",
      );
      close();
      return;
    }
    if (!value || prev?.task !== value.task || prev?.answer !== value.answer)
      complete(completed.filter((i) => i !== key));
    changeHistory(nextHistory);
    setUndo(null);
    close();
    pick(null);
    tell(value ? "Reply saved. Brief updated." : "Decision reopened.");
  }
  function check(item: Item) {
    if (item.reply)
      complete(
        item.done
          ? completed.filter((k) => k !== item.id)
          : [...completed, item.id],
      );
    else
      update(
        "Checklist",
        base.Checklist.map((i) =>
          i === item ? { ...i, done: !item.done } : i,
        ),
      );
  }
  async function saveWorkingFile() {
    setSaveIssue("");
    try {
      const { encode } = await import("../lib/session");
      download(
        encode({ review, held, base, history, completed }),
        "briefready-review.json",
        "application/json",
      );
    } catch {
      setSaveIssue(
        "Could not save this review. Download the text draft or print a copy instead.",
      );
    }
  }
  function download(
    body = exportText(draft),
    file = "project-brief.txt",
    mime = "text/plain;charset=utf-8",
  ) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([body], { type: mime }));
    link.download = file;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    close();
  }
  const byStatus = (s: Status) =>
    review.findings.filter(
      (f) =>
        !replies.has(f.id) &&
        (held.includes(f.id) ? "Unclear" : f.status) === s,
    );
  const selected = (s: Span) =>
    picked && s.start === picked.start && s.end === picked.end;
  const sections = ["Brief", "Checklist", "Questions"] as const;
  const end = current === "Questions";
  const next = tabs[tabs.indexOf(current) + 1];
  return (
    <>
      <main className="work">
        <div className="worktop between">
          <h1 ref={title} tabIndex={-1}>
            Brief review<span>.</span>
          </h1>
          <div className="tools">
            <button className="secondary" onClick={onNew}>
              <FilePlus2 />
              New request
            </button>
            <button
              className="primary"
              onClick={() => setModal({ type: "export" })}
            >
              <Download />
              Export draft
            </button>
          </div>
        </div>
        {review.note && (
          <p className="warning" role="status">
            {review.note}
          </p>
        )}
        <div className="columns">
          <aside ref={original} className="original">
            <div className="between">
              <h2>Client request</h2>
              <button className="link" onClick={onEdit}>
                <Pencil />
                Edit
              </button>
            </div>
            <p className="source">
              {picked ? (
                <>
                  {review.source.slice(0, picked.start)}
                  <mark tabIndex={-1}>{extract(review.source, picked)}</mark>
                  {review.source.slice(picked.end)}
                </>
              ) : (
                review.source
              )}
            </p>
            {picked && (
              <button
                className="link back"
                onClick={() => {
                  quote.current?.scrollIntoView({ block: "center" });
                  quote.current?.focus();
                  pick(null);
                }}
              >
                Return to finding <ArrowDown />
              </button>
            )}
            <div className="under">
              {review.mode === "gemini"
                ? "Reviewed with " +
                  (review.modelName ?? "Gemini") +
                  (review.usedFallback ? " (backup model)" : "")
                : "Browser review"}
              <span aria-hidden="true"> · </span>Cleared on refresh
            </div>
            <div className="revisionBar">
              <button
                className="link"
                onClick={() => setModal({ type: "history" })}
              >
                <History />
                Changes{history.length ? " (" + history.length + ")" : ""}
              </button>
              <button
                className="link"
                onClick={() => setModal({ type: "export" })}
              >
                <Archive />
                Save review
              </button>
            </div>
          </aside>
          <section
            className="results"
            aria-label="Review and draft"
            ref={results}
          >
            <nav aria-label="Sections" className="tabs">
              {tabs.map((t) => (
                <button
                  key={t}
                  aria-current={t === current ? "page" : undefined}
                  onClick={() => switchTab(t)}
                >
                  {t}
                </button>
              ))}
            </nav>
            {!!replies.size && (
              <div className="answered">
                <button
                  aria-expanded={expanded}
                  className="between"
                  onClick={() => expand(!expanded)}
                >
                  <span>
                    <CheckCircle2 />
                    {replies.size} {replies.size === 1 ? "reply" : "replies"}{" "}
                    recorded
                  </span>
                  <span>{expanded ? "Hide replies" : "View replies"}</span>
                </button>
                {expanded &&
                  Array.from(replies.values()).map((r) => (
                    <article key={r.id}>
                      <strong>{r.question}</strong>
                      <p>{r.answer}</p>
                      <div className="between">
                        <span>{placement[r.outcome]}</span>
                        <button
                          className="link"
                          onClick={() => setModal({ type: "reply", id: r.id })}
                        >
                          Review reply
                        </button>
                      </div>
                    </article>
                  ))}
              </div>
            )}
            {current === "Findings" ? (
              <>
                <p className="intro">
                  Select a quote to find it in the request. Flag a finding to
                  keep it out of the agreed scope.
                </p>
                <div className="jump">
                  {(["Confirmed", "Unclear", "Missing"] as Status[]).map(
                    (s) => (
                      <button
                        key={s}
                        onClick={() => {
                          const group = document.getElementById(
                            "section-" + s,
                          )!;
                          group.scrollIntoView({ block: "start" });
                          group.focus({ preventScroll: true });
                        }}
                      >
                        {byStatus(s).length} {s.toLowerCase()}
                        <ArrowDown />
                      </button>
                    ),
                  )}
                </div>
                {(["Confirmed", "Unclear", "Missing"] as Status[]).map(
                  (status) => {
                    const items = byStatus(status);
                    const Icon =
                      status === "Confirmed"
                        ? CheckCircle2
                        : status === "Unclear"
                          ? CircleHelp
                          : CircleDashed;
                    return (
                      <section
                        key={status}
                        id={"section-" + status}
                        tabIndex={-1}
                        className={"group " + status}
                      >
                        <h2>
                          <Icon />
                          {status}
                          <span>{items.length}</span>
                        </h2>
                        {!items.length && (
                          <p className="muted">
                            No {status.toLowerCase()} items found.
                          </p>
                        )}
                        {items.map((f) => {
                          const flagged = held.includes(f.id);
                          const isActive = f.quotes.some(selected);
                          return (
                            <article
                              key={f.id}
                              className={
                                "finding" + (isActive ? " chosen" : "")
                              }
                            >
                              <div className="findingBody">
                                <div className="label">
                                  {f.kind}
                                  {flagged && " · Flagged"}
                                </div>
                                <strong>{f.label}</strong>
                                {f.quotes.length > 0 && (
                                  <div className="quotes">
                                    {f.quotes.slice(0, 5).map((q, n) => (
                                      <button
                                        className={selected(q) ? "active" : ""}
                                        key={n}
                                        title="Show in original"
                                        onClick={(e) =>
                                          highlight(q, e.currentTarget)
                                        }
                                      >
                                        “{extract(review.source, q)}”
                                      </button>
                                    ))}
                                    {f.quotes.length > 5 && (
                                      <small>
                                        + {f.quotes.length - 5} more excerpts
                                      </small>
                                    )}
                                  </div>
                                )}
                                {(flagged || f.reason) &&
                                  status !== "Missing" && (
                                    <p>
                                      {flagged
                                        ? "You flagged this for clarification."
                                        : f.reason}
                                    </p>
                                  )}
                                {status === "Missing" && <p>{f.question}</p>}
                                {status !== "Confirmed" && (
                                  <button
                                    className="record"
                                    onClick={() =>
                                      setModal({ type: "reply", id: f.id })
                                    }
                                  >
                                    <MessageSquareText />
                                    Record reply
                                  </button>
                                )}
                              </div>
                              {f.status === "Confirmed" &&
                                (flagged ? (
                                  <button
                                    className="link"
                                    onClick={() => toggle(f.id)}
                                  >
                                    <Undo2 /> Restore
                                  </button>
                                ) : (
                                  <Tool
                                    label={"Flag " + f.label}
                                    run={() => toggle(f.id)}
                                  >
                                    <Flag />
                                  </Tool>
                                ))}
                            </article>
                          );
                        })}
                      </section>
                    );
                  },
                )}
              </>
            ) : (
              <>
                <p className="intro">
                  {end
                    ? "Copy the questions to your client. When they respond, record a reply to update the brief."
                    : notes[current]}
                </p>
                <div className="between docbar">
                  <h2>
                    {current === "Brief"
                      ? "Project brief"
                      : current === "Checklist"
                        ? "Deliverables"
                        : "Client questions"}
                  </h2>
                  <button
                    className="link"
                    disabled={!draft[current].length}
                    onClick={() => void copy(current)}
                  >
                    <Copy /> Copy {current.toLowerCase()}
                  </button>
                </div>
                {current === "Checklist" && !!draft.Checklist.length && (
                  <p className="progress">
                    {draft.Checklist.filter((v) => v.done).length} of{" "}
                    {draft.Checklist.length} complete
                  </p>
                )}
                {draft[current].length === 0 && (
                  <div className="empty">
                    {current === "Checklist"
                      ? "No work has been confirmed here. Check the findings or add a deliverable."
                      : current === "Questions"
                        ? "No questions here. You can add one below."
                        : "No brief entries left. Add a note below."}
                  </div>
                )}
                {draft[current].map((item, n) => {
                  const personal = isPersonal(item);
                  return (
                    <article key={item.id} className={"row " + current}>
                      {current === "Checklist" && (
                        <input
                          type="checkbox"
                          aria-label={"Complete " + item.text}
                          checked={Boolean(item.done)}
                          onChange={() => check(item)}
                        />
                      )}
                      {current === "Questions" && (
                        <div className="number">{n + 1}.</div>
                      )}
                      <div className="findingBody">
                        {(current === "Brief" || personal || item.reply) && (
                          <div className="label">
                            {current === "Brief" ? item.group : ""}
                            {item.reply && (
                              <em>
                                {current === "Brief" ? " · " : ""}
                                {item.group === "Recorded client replies"
                                  ? "Entered by you"
                                  : "Recorded reply"}
                              </em>
                            )}
                            {personal && (
                              <em>
                                {current === "Brief" ? " · " : ""}User edit
                              </em>
                            )}
                          </div>
                        )}
                        <div className={item.done ? "done" : ""}>
                          {item.text}
                        </div>
                        {current === "Questions" && (
                          <button
                            className="record"
                            onClick={() =>
                              setModal({ type: "reply", id: item.id })
                            }
                          >
                            <MessageSquareText />
                            Record reply
                          </button>
                        )}
                        {item.reply && (
                          <button
                            className="record"
                            onClick={() =>
                              setModal({ type: "reply", id: item.id })
                            }
                          >
                            Review reply
                          </button>
                        )}
                        {!personal &&
                          !item.reply &&
                          current !== "Questions" &&
                          review.findings
                            .find((f) => f.id === item.id)
                            ?.quotes.slice(0, 1)
                            .map((q) => (
                              <button
                                key={q.start}
                                className="sourceLink"
                                onClick={(e) => highlight(q, e.currentTarget)}
                              >
                                View source
                              </button>
                            ))}
                      </div>
                      {!item.reply && (
                        <div className="rowTools">
                          {current === "Questions" && (
                            <>
                              <Tool
                                label={"Move question " + (n + 1) + " up"}
                                disable={!n}
                                run={() => move(current, n, -1)}
                              >
                                <ArrowUp />
                              </Tool>
                              <Tool
                                label={"Move question " + (n + 1) + " down"}
                                disable={n === draft[current].length - 1}
                                run={() => move(current, n, 1)}
                              >
                                <ArrowDown />
                              </Tool>
                            </>
                          )}
                          <Tool
                            label={"Edit " + names[current] + " " + (n + 1)}
                            run={() => change(current, item)}
                          >
                            <Pencil />
                          </Tool>
                          <Tool
                            label={"Remove " + names[current] + " " + (n + 1)}
                            run={() =>
                              update(
                                current,
                                base[current].filter((i) => i !== item),
                                true,
                              )
                            }
                          >
                            <Trash2 />
                          </Tool>
                        </div>
                      )}
                    </article>
                  );
                })}
                <div className="between rowEnd">
                  <button
                    className="link"
                    disabled={end && draft.Questions.length >= 7}
                    onClick={() => change(current)}
                  >
                    <Plus />
                    Add {names[current]}
                  </button>
                  {undo && (
                    <button
                      className="link"
                      onClick={() => update(undo.section, undo.items)}
                    >
                      <Undo2 /> Undo
                    </button>
                  )}
                </div>
                {end && draft.Questions.length >= 7 && (
                  <p className="muted">
                    Up to seven questions are shown at once.{" "}
                    {base.Questions.filter((q) => !replies.has(q.id)).length > 7
                      ? "Answer or remove one to bring the next decision into view."
                      : "Answer or remove one to make room for another."}
                  </p>
                )}
              </>
            )}
            <div className="advance">
              {end ? (
                <button
                  className="primary"
                  onClick={() => setModal({ type: "export" })}
                >
                  Export draft <Download />
                </button>
              ) : (
                <button className="secondary" onClick={() => switchTab(next)}>
                  View {next.toLowerCase()} <ArrowRight />
                </button>
              )}
            </div>
          </section>
        </div>
        <div className={notice ? "toast" : ""} role="status">
          {notice && (
            <>
              <Check />
              {notice}
            </>
          )}
        </div>
      </main>
      {modal?.type === "reply" && (
        <ReplyEditor
          id={modal.id}
          question={
            replies.get(modal.id)?.question ??
            triggerQuestion(review, base, modal.id)
          }
          current={replies.get(modal.id)}
          close={close}
          apply={(v) => record(modal.id, v)}
        />
      )}
      {modal?.type === "history" && (
        <ChangeLog
          history={history}
          close={close}
          revise={(key) => setModal({ type: "reply", id: key })}
        />
      )}
      {modal?.type === "edit" && (
        <Dialog
          title={(modal.item ? "Edit " : "Add ") + names[modal.section]}
          close={close}
        >
          <p>
            Changes apply only to this section. Your wording will be marked as a
            user edit here.
          </p>
          <textarea
            className="edit"
            aria-label="Draft wording"
            value={editing}
            onChange={(e) => edit(e.target.value)}
          />
          {editing.length > 6000 && (
            <p role="alert">Keep this item under 6,001 characters.</p>
          )}
          <div className="actions">
            <button className="secondary" onClick={close}>
              Cancel
            </button>
            <button
              className="primary"
              disabled={!editing.trim() || editing.length > 6000}
              onClick={save}
            >
              Save changes
            </button>
          </div>
        </Dialog>
      )}
      {modal?.type === "copy" && (
        <Dialog title="Copy manually" close={close}>
          <p>
            Your browser blocked direct copying. Select the text and copy it
            manually.
          </p>
          <textarea
            className="edit"
            aria-label="Copy text"
            readOnly
            onFocus={(e) => e.target.select()}
            value={modal.value}
          />
        </Dialog>
      )}
      {modal?.type === "flag" && (
        <Dialog title="Rebuild this finding?" close={close}>
          <p>
            This resets changes and completion marks for this finding. Other
            entries stay as they are.
          </p>
          <div className="actions">
            <button className="secondary" onClick={close}>
              Cancel
            </button>
            <button className="primary" onClick={() => toggle(modal.id, true)}>
              Continue
            </button>
          </div>
        </Dialog>
      )}
      {modal?.type === "export" && (
        <Dialog title="Export draft" close={close}>
          <p>
            Includes your current brief, deliverables and questions. The
            original message is left out. Check the wording before you share.
          </p>
          <div className="actions">
            <button
              className="secondary"
              onClick={() => {
                close();
                setTimeout(() => window.print(), 100);
              }}
            >
              <Printer />
              Print / PDF
            </button>
            <button className="primary" onClick={() => download()}>
              <Download />
              Download .txt
            </button>
          </div>
          <section className="workfile">
            <h3>Continue later</h3>
            <p>
              Save a private working file with the original message, your edits
              and reply history. Open it on the start screen to resume. Keep it
              separate from the client copy.
            </p>
            <button className="link" onClick={saveWorkingFile}>
              <Archive />
              Save working file (.json)
            </button>
            {saveIssue && <p role="alert">{saveIssue}</p>}
          </section>
        </Dialog>
      )}
      <article className="print">
        <h1>Project brief</h1>
        <p>Draft for review</p>
        {sections.map((s) => (
          <section key={s}>
            <h2>
              {s === "Brief"
                ? "Scope and open decisions"
                : s === "Questions"
                  ? "Questions for the client"
                  : "Deliverables"}
            </h2>
            <p>{format(s, draft[s]) || "No entries."}</p>
          </section>
        ))}
      </article>
    </>
  );
}
