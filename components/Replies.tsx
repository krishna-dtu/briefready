import { useState } from "react";
import { MessageSquareText, RotateCcw } from "lucide-react";
import {
  type Reply,
  type Change,
  type Outcome,
  placement,
  changeSummary,
} from "../lib/decisions";
import { Dialog } from "./Dialog";
export function ReplyEditor({
  id,
  question,
  current,
  close,
  apply,
}: {
  id: string;
  question: string;
  current?: Reply;
  close: () => void;
  apply: (value?: Reply) => void;
}) {
  const [answer, write] = useState(current?.answer ?? ""),
    [outcome, set] = useState<Outcome>(current?.outcome ?? "brief"),
    [task, change] = useState(current?.task ?? "");
  const [confirm, reopen] = useState(false);
  const invalid =
    !answer.trim() ||
    answer.length > 1400 ||
    (outcome === "task" && (!task.trim() || task.length > 240));
  if (confirm)
    return (
      <Dialog title="Reopen this question?" close={close}>
        <p>
          Your previous reply stays in Changes. The linked decision returns to
          the review and any task from this reply comes off the checklist.
        </p>
        <div className="actions">
          <button className="secondary" onClick={() => reopen(false)}>
            Cancel
          </button>
          <button className="primary" onClick={() => apply()}>
            Reopen question
          </button>
        </div>
      </Dialog>
    );
  return (
    <Dialog
      title={current ? "Update reply" : "Record client reply"}
      close={close}
    >
      <p className="replyPrompt">{question}</p>
      <label className="caption" htmlFor="reply">
        Client’s answer
      </label>
      <textarea
        id="reply"
        className="edit response"
        value={answer}
        onChange={(e) => write(e.target.value)}
        placeholder="Enter the response you received…"
      />
      {answer.length > 1400 && (
        <p role="alert">Use 1,400 characters or fewer.</p>
      )}
      <fieldset className="choice">
        <legend>How should this change the scope?</legend>
        {(["brief", "task", "excluded"] as const).map((k) => (
          <label key={k}>
            <input
              name="outcome"
              type="radio"
              value={k}
              checked={outcome === k}
              onChange={() => set(k)}
            />
            {placement[k]}
          </label>
        ))}
      </fieldset>
      {outcome === "task" && (
        <>
          <label className="caption" htmlFor="task">
            Agreed deliverable
          </label>
          <input
            id="task"
            className="task"
            value={task}
            onChange={(e) => change(e.target.value)}
            placeholder="Name the work the client agreed to"
          />
          {task.length > 240 && (
            <p role="alert">Use 240 characters or fewer.</p>
          )}
        </>
      )}
      <p className="hint">
        This closes the question and labels the answer as a reply you recorded.
        Leave it open if the client is unsure.
      </p>
      <div className="actions">
        {current && (
          <button className="link" onClick={() => reopen(true)}>
            <RotateCcw />
            Reopen
          </button>
        )}
        <button className="secondary" onClick={close}>
          Cancel
        </button>
        <button
          className="primary"
          disabled={invalid}
          onClick={() =>
            apply({
              id,
              question,
              answer: answer.trim(),
              outcome,
              task: outcome === "task" ? task.trim() : "",
            })
          }
        >
          Update brief
        </button>
      </div>
    </Dialog>
  );
}
export function ChangeLog({
  history,
  close,
  revise,
}: {
  history: Change[];
  close: () => void;
  revise: (id: string) => void;
}) {
  return (
    <Dialog title="Changes to scope" close={close}>
      <p>
        Each saved reply records a decision. The original request stays intact.
      </p>
      {!history.length && (
        <p>Go to Questions and choose Record reply to start.</p>
      )}
      {[...history].reverse().map(({ id, before, after }, i) => (
        <section key={history.length - i} className="changeLog">
          <div className="label">
            Revision {history.length - i} ·{" "}
            {!after ? "Reopened" : !before ? "Answered" : "Revised"}
          </div>
          <strong>{(after || before)?.question}</strong>
          <div className="before">
            <span>Before</span>
            {changeSummary(before)}
          </div>
          <div className="after">
            <span>After</span>
            {changeSummary(after)}
          </div>
          {after &&
            !history.slice(history.length - i).some((ev) => ev.id === id) && (
              <button className="link" onClick={() => revise(id)}>
                <MessageSquareText />
                Review reply
              </button>
            )}
        </section>
      ))}
    </Dialog>
  );
}
