# What was tested

The application and test code at commit c61523f was cloned into an empty directory on 31 December 2026. npm installed from the lockfile. The full check passed on Linux with Node 24.24.0 and headless Chromium 158.0.8127.0. Later documentation changes do not alter the tested runtime. [The condensed run log](test-run.txt) records the checks.

| Check | Observed result |
| --- | --- |
| TypeScript and production build | Passed |
| Vitest | 101 passed across 53 review and draft checks, 40 decision and language checks and 8 provider and route checks |
| Playwright | The same 18 tests passed on both local targets, Next.js and the worker |
| Production start | npm start on a supplied port served the page and returned a successful health response with cloud review disabled |
| Optional Gemini provider | Simulated success, bad structure, unsupported excerpts, errors, quota and timeout. No live key used |
| Hosted build | Rebuilt all nine embedded assets. The clean worker matched the deployed source byte for byte |
| Signed-out production check | Public editor and health endpoint returned 200. The bakery reply created the expected sixth task |
| External users | No participant sessions recorded |

## Public review on 31 December 2026

The [published editor](https://briefready-clearscope.rifeion32.chatgpt.site) opened without a login. The [health endpoint](https://briefready-clearscope.rifeion32.chatgpt.site/api/health) reported a healthy application with cloud review off. The bakery example produced seven confirmed findings, two unclear items and four missing decisions. Selecting a source quote and recording an enquiry-form reply in **Questions** added “Connect the enquiry form to the bakery inbox” to the checklist with a recorded-reply label. The full automated browser suite ran locally on the Next.js production build and again using the worker bundle with a local HTTP adapter. The two runs cover the same 18 tests. The public check covered this one journey.

## What the fixture counts mean

The 24 synthetic requests in [cases.ts](../tests/cases.ts) have explicit expected labels and selected missing decisions. These examples were prepared with coding assistance and used during development. They are regression fixtures. Their results cannot estimate accuracy on unseen clients.

| Measure | Result | Definition |
| --- | --- | --- |
| Evidence coverage | 72 / 72 | Confirmed or unclear findings with valid, nonempty source intervals |
| Supported positive labels | 55 / 55 | Produced confirmed labels found in the expected list for that request |
| Selected missing decisions | 73 / 73 | Listed gaps that appear among the request's Missing labels |

A source interval is checked against the untouched message. This cannot establish semantic correctness. The label comparison does not assess paraphrases, false extra gaps, or question quality. Multiple checks use the same cases. No independent manual-annotation study took place.

The separate [decision tests](../tests/decisions.test.ts) include ten pairs of distinct milestones and ten competing date pairs for the same milestone. Other checks cover a school dashboard with three roles, conditional work, Hindi and Hinglish examples, source positions, conflicting IDs, changed replies, unsupported model excerpts and modified files.

## Reproduce a decision

Paste this example from the proposal.

> Build a modern website quickly. It needs a contact page and should work on mobile. I will send the logo.

The [text export captured from the running build](round-one-example.txt) has three checklist rows. The logo is a responsibility. The first two questions establish page scope and contact behaviour. Compare it with the original in **Findings**. Changing an entry does not rewrite the original.

## Faults caught during development

- The first page-count rule treated “menu page” and “contact page” as competing quantities. It now requires a numeric or spelled-out count before merging.
- “We use Stripe” was promoted to a requirement. A current setup now prompts review. Wording outside the rules can still slip through.
- A negative reference to a website in a logo job produced website questions. Exclusions no longer establish project type.
- The exported brief temporarily used visible backslash characters as separators. A regression test checks the grouped text and actual line breaks.
- When two dates merged into a single conflict, a later finding could reuse an existing identifier. The new regression checks that every surviving finding has a distinct identifier.

## Scope of browser checks

The suite covers empty and excessive input, repeat use, cancellation of destructive actions, keyboard submission, exact source highlighting, flagging and restoration, draft edits, question order and undo, clipboard access and denial, downloads and print media. It also checks that the default review does not post client content, that pasted markup stays inert and that a simulated provider failure preserves the browser result.

The second suite exercises closing, revising and reopening a question, importing a saved review in a new browser context, corrupt files and cancellation of a slow optional review. The restored review retained the source, a changed line, a flag, a completed task and the recorded reply.

Horizontal overflow was checked at 320, 390, 768 and 1366 CSS pixels. The automated axe scan covered the start screen, findings, questions, mobile reply editor and change history under selected WCAG 2.0 and 2.1 A and AA tags. These checks do not establish full accessibility compliance or native Safari and Firefox compatibility.

## Recheck after changes

Open the production link in a new private window. Use only test data. Repeat the example above, click a quote, edit the brief and copy a question. Check a second request with a different scope. Verify that `GET /api/health` reports the intended cloud setting. Separately verify anonymous repository access and the PDF link in Drive. A configured secret alone is not proof of a working live model.
