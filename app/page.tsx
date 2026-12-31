"use client";
import type { Session } from "../lib/decisions";
import { cloudMessage } from "../lib/cloud-status";
import { useState, useEffect, useRef } from "react";
import {
  FolderOpen,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Clipboard,
  LockKeyhole,
  ShieldCheck,
  X,
  LoaderCircle,
} from "lucide-react";
import { Flight, Logo, Sketch } from "../components/Illustrations";
import { Dialog, Guide, Privacy } from "../components/Dialog";
import { Workspace } from "../components/Workspace";
import { examples, localReview, LIMIT, problem, Review } from "../lib/review";
export default function Page() {
  const [source, setSource] = useState(""),
    [error, setError] = useState("");
  const [review, setReview] = useState<Review | null>(null);
  const [info, setInfo] = useState<
    "guide" | "privacy" | "new" | "replace" | "clear" | "cloud" | "edit" | null
  >(null);
  const [online, setOnline] = useState(false),
    [busy, setBusy] = useState(false);
  const [session, resume] = useState<Session>();
  const file = useRef<HTMLInputElement>(null);
  async function openFile(f?: File) {
    if (!f) return;
    const before = field.current?.value;
    try {
      const { decode, FILE_LIMIT } = await import("../lib/session");
      if (f.size > FILE_LIMIT || !f.name.toLowerCase().endsWith(".json"))
        throw Error();
      const opened = decode(await f.text());
      if (before !== field.current?.value || current.current) return;
      resume(opened);
      update(opened.review.source);
      setReview(opened.review);
      window.scrollTo(0, 0);
    } catch {
      setError(
        "Choose a valid BriefReady 2.1 working file (.json, up to 2 MB). Your message is unchanged.",
      );
    }
  }
  const [example, setExample] = useState(0);
  const field = useRef<HTMLTextAreaElement>(null);
  const current = useRef<AbortController | null>(null);
  useEffect(() => {
    fetch("/api/health", { cache: "no-store" })
      .then((r) => r.json())
      .then((r) => setOnline(r.cloudAvailable === true))
      .catch(() => {});
    return () => current.current?.abort();
  }, []);
  function focus() {
    requestAnimationFrame(() => field.current?.focus({ preventScroll: true }));
  }
  function update(s: string) {
    setSource(s);
    setError("");
  }
  function replace(s: string) {
    setInfo(null);
    update(s);
    focus();
  }
  function reset(edit = false) {
    resume(undefined);
    setReview(null);
    setInfo(null);
    update(edit ? source : "");
    window.scrollTo(0, 0);
    focus();
  }
  function sample(i: number) {
    if (source.trim() && !examples.some((e) => e.request === source)) {
      setExample(i);
      setInfo("replace");
      return;
    }
    replace(examples[i].request);
    field.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }
  async function paste() {
    try {
      const s = await navigator.clipboard.readText();
      if (!s.trim()) throw Error();
      replace(s);
    } catch {
      setError(
        "Clipboard unavailable or empty. Paste directly into the box with Ctrl / Cmd + V or a long press.",
      );
      focus();
    }
  }
  function validRequest() {
    const warning = problem(source);
    if (warning) {
      setError(warning);
      focus();
      return false;
    }
    return true;
  }
  async function run(useGemini = false) {
    if (busy || current.current || !validRequest()) return;
    const result = localReview(source);
    let next = result;
    if (online && useGemini) {
      const ctrl = new AbortController();
      current.current = ctrl;
      setBusy(true);
      let issue: unknown;
      const timer = setTimeout(() => ctrl.abort("timeout"), 35000);
      try {
        const r = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ source, consent: true }),
          signal: ctrl.signal,
        });
        if (!r.ok) {
          issue = (await r.json().catch(() => null))?.code;
          throw Error();
        }
        const data = await r.json();
        if (!Array.isArray(data.items)) throw Error();
        next = {
          ...localReview(source, data.items),
          mode: "gemini",
          modelName:
            data.model === "gemini-helium"
              ? "Gemini Helium"
              : data.model === "gemini-3.8-flash"
                ? "Gemini 3.8 Flash"
                : "Gemini",
          usedFallback: data.usedFallback === true,
        };
        if (!data.items.length)
          next.note =
            "Gemini completed its review without returning additional excerpts. " +
            next.note;
      } catch {
        if (ctrl.signal.reason === "cancel") return;
        next = {
          ...result,
          mode: "fallback",
          note:
            "Gemini was unavailable. " +
            cloudMessage(ctrl.signal.reason === "timeout" ? "TIMEOUT" : issue) +
            " Browser review is ready. " +
            result.note,
        };
      } finally {
        clearTimeout(timer);
        current.current = null;
        setBusy(false);
      }
    }
    resume(undefined);
    setReview(next);
    window.scrollTo(0, 0);
  }
  const left = source.length > LIMIT;
  return (
    <>
      <header className="top">
        <div className="bar">
          <Logo />
          <nav aria-label="Help">
            <button onClick={() => setInfo("guide")}>
              <BookOpen />
              How it works
            </button>
            <button onClick={() => setInfo("privacy")}>
              <LockKeyhole />
              Privacy
            </button>
          </nav>
        </div>
      </header>
      {review ? (
        <Workspace
          review={review}
          session={session}
          onNew={() => setInfo("new")}
          onEdit={() => setInfo("edit")}
        />
      ) : (
        <main className="start">
          <div className="welcome">
            <div>
              <h1>
                Start a new brief<span>.</span>
              </h1>
              <p>
                Turn a client message into a clear scope of work and questions
                to ask.
              </p>
            </div>
            <Flight />
          </div>
          <section
            className={"composer" + (error || left ? " issue" : "")}
            aria-label="Request editor"
          >
            <div className="between fieldbar">
              <label htmlFor="request">Client request</label>
              <div className="loadbar">
                <input
                  hidden
                  ref={file}
                  type="file"
                  accept=".json,application/json"
                  aria-label="Review file"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    void openFile(f);
                  }}
                />
                {!source && (
                  <button
                    className="link"
                    onClick={() => file.current?.click()}
                  >
                    <FolderOpen />
                    Open review
                  </button>
                )}
                {source ? (
                  <button
                    className="link"
                    disabled={busy}
                    onClick={() => setInfo("clear")}
                  >
                    <X /> Clear
                  </button>
                ) : (
                  <button className="link" onClick={paste}>
                    <Clipboard />
                    Paste
                  </button>
                )}
              </div>
            </div>
            <textarea
              id="request"
              spellCheck="false"
              placeholder="Paste an email, chat message or project notes here…"
              value={source}
              onChange={(e) => update(e.target.value)}
              disabled={busy}
              aria-describedby="counter error"
              aria-invalid={Boolean(error || left)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  void run();
                }
              }}
            />
            <div
              className={"actionRow" + (online && !busy ? " withModel" : "")}
            >
              <span id="counter" className={left ? "bad" : ""}>
                {source.length.toLocaleString("en-US")} / 6,000
              </span>
              {busy ? (
                <button
                  className="primary"
                  onClick={() => current.current?.abort("cancel")}
                >
                  <LoaderCircle className="spin" />
                  Cancel review
                </button>
              ) : online ? (
                <div className="reviewChoices">
                  <button className="secondary" onClick={() => void run()}>
                    Browser only
                  </button>
                  <button
                    className="primary"
                    onClick={() => {
                      if (validRequest()) setInfo("cloud");
                    }}
                  >
                    Review with Gemini <ArrowRight />
                  </button>
                </div>
              ) : (
                <button className="primary" onClick={() => void run()}>
                  Review request <ArrowRight />
                </button>
              )}
            </div>
          </section>
          <div id="error" role="alert">
            {error || (left ? problem(source) : "")}
          </div>
          <div className="dataLine">
            <span>
              <ShieldCheck />
              {busy
                ? "Reviewing with Gemini…"
                : online
                  ? "Browser only keeps text on this device. Gemini needs your permission."
                  : "Browser review. Nothing is saved automatically."}
            </span>
          </div>
          <section className="examples">
            <h2>Try an example</h2>
            <div className="examplesList">
              {examples.map((e, i) => (
                <button key={e.title} disabled={busy} onClick={() => sample(i)}>
                  <Sketch index={i} />
                  <span>{e.title}</span>
                  <ArrowUpRight />
                </button>
              ))}
            </div>
          </section>
        </main>
      )}
      {info && (
        <Dialog
          close={() => setInfo(null)}
          title={
            {
              guide: "How it works",
              privacy: "Your privacy",
              clear: "Clear the request?",
              new: "Start a new brief?",
              replace: "Load this example?",
              cloud: "Include Gemini review?",
              edit: "Edit the original request?",
            }[info]
          }
        >
          {info === "guide" ? (
            <Guide />
          ) : info === "privacy" ? (
            <Privacy />
          ) : (
            <>
              <p>
                {info === "replace" ? (
                  "This will replace your current text with the example."
                ) : info === "clear" ? (
                  "This will remove the text in your editor."
                ) : info === "cloud" ? (
                  <>
                    Your request will be sent to Google through this site.
                    Google may retain or review it. Remove sensitive information
                    before continuing.{" "}
                    <a
                      href="https://ai.google.dev/gemini-api/terms"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Read Google’s terms
                    </a>
                    .
                  </>
                ) : info === "edit" ? (
                  "Returning to the editor clears this review, edits and replies. Use Save review first to keep a working copy."
                ) : (
                  "This clears the current request, findings and edits. Export anything you want to keep first."
                )}
              </p>
              <div className="actions">
                <button className="secondary" onClick={() => setInfo(null)}>
                  Cancel
                </button>
                <button
                  className="primary"
                  onClick={() => {
                    if (info === "replace") replace(examples[example].request);
                    else if (info === "clear") replace("");
                    else if (info === "cloud") {
                      setInfo(null);
                      void run(true);
                    } else reset(info === "edit");
                  }}
                >
                  {
                    {
                      clear: "Clear request",
                      new: "Start new brief",
                      edit: "Edit request",
                      replace: "Load example",
                      cloud: "Allow for this review",
                    }[info]
                  }
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
