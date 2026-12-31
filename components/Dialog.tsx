import { useEffect, useRef } from "react";
import { X } from "lucide-react";
export function Dialog({
  title,
  children,
  close,
}: {
  title: string;
  children: React.ReactNode;
  close: () => void;
}) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = el.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={el}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === el.current) close();
      }}
    >
      <div className="dialogIn">
        <div className="between">
          <h2 id="dialog-title">{title}</h2>
          <button className="icon" onClick={close} aria-label="Close dialog">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Privacy() {
  return (
    <div className="prose">
      <h3>Browser review</h3>
      <p>
        Your request and edits stay in this tab’s memory. Refreshing or closing
        the tab clears them. BriefReady has no accounts, project database or
        analytics.
      </p>
      <h3>Optional cloud review</h3>
      <p>
        When enabled, choosing Gemini sends the full request through this site
        to Google for extra source excerpts. Remove sensitive details first.
        Google may retain or review data, including for service improvement on
        unpaid tiers. See{" "}
        <a
          href="https://ai.google.dev/gemini-api/terms"
          target="_blank"
          rel="noreferrer"
        >
          Gemini API terms
        </a>
        .
      </p>
      <h3>Sharing</h3>
      <p>
        Only you decide what to copy, print or download. Those copies remain on
        your device. Nothing is sent to a client automatically.
      </p>
    </div>
  );
}
export function Guide() {
  return (
    <div className="prose">
      <h3>Start with a message</h3>
      <p>
        Paste one request or load an example. English works best. Common Hindi
        and Hinglish phrases are also recognised. Select Review request or
        Browser only. If Gemini is available, choose Review with Gemini and
        confirm to use it. Ctrl / Cmd + Enter runs the browser review.
      </p>
      <h3>Follow the evidence</h3>
      <p>
        Choose a quoted phrase to find it in the original. Flag anything that
        needs a second look. Only supported, unflagged work goes into the
        initial checklist.
      </p>
      <h3>Make it yours</h3>
      <p>
        Edit the brief, tick off deliverables and reorder questions. Your edits
        stay separate from the client’s words. In Questions, record a client
        reply and choose whether it adds work or excludes it. Changes shows the
        previous and current decision.
      </p>
      <h3>Keep a copy</h3>
      <p>
        Export a text draft or print a client copy. For your own use, save a
        working file and use Open review on an empty start screen to resume.
      </p>
    </div>
  );
}
