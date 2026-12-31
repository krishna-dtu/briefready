# Verification

The following checks cover the Next.js application in this repository. To reproduce them, follow [Run the tests](../README.md#run-the-tests) with Node.js 24 and Chromium.

| Check | Observed result |
| --- | --- |
| TypeScript and production build | Passed |
| Vitest | 124 tests passed, including review, decision, language, provider and route checks. |
| Playwright | 19 tests passed against the local production server in fresh Chromium contexts, including the new mobile consent and backup-model journey. |
| Production start | `npm start` served the editor and health endpoint on a supplied port with cloud review disabled. |
| Optional Gemini provider | Simulated success, malformed responses, unsupported excerpts, quota limits, timeouts, ordered fallback among four text models, per-model rolling minute and daily caps, provider cooldowns, cancellation, rejected credentials and safe error reporting. No live key used. |
| Deployment smoke test | Local production server with simulated 429 from 3.5 Flash Lite, 503 from 3.1 Flash Lite and success from 3.8 Flash. A repeated call skipped both models during cooldown. Version, fallback model and exact source excerpt verified. The direct provider check also passed against the fixture. |
| External users | No participant sessions recorded. |

## Provider follow-up

A live deployment test on 31 December 2026 showed that the configured key was detected, but the Gemini review fell back to the browser. The provider rejected or failed to return a usable result; the earlier code did not retain its error category. The key subsequently passed a model-list check. Version 2.1.2 changes the default to the two high-quota Flash Lite models and adds two Flash backups, configurable within the supported pool. Helium is excluded because it was slow and failed for the deployment. The new build enforces per-model in-memory caps, respects provider cooldowns, and reduces the provider time budget. The changes are tested using simulated responses; real model access and performance must be checked on the redeployed application using the team's existing key.

## Try a client reply

Select **Bakery website** and **Review request** or **Browser only**. Under **Questions**, record a reply to the contact page question. Choose **Brief and checklist** and enter “Connect the enquiry form to the bakery inbox” as the agreed task. Update the brief and confirm the task appears on the checklist. Check the previous decision under **Changes**. Save a working file, reopen it in another browser session and confirm that the task is still there.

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

Open the production link in a new private window. Use only test data. Repeat the example above, click a quote, edit the brief and copy a question. Check a second request with a different scope. Verify that `GET /api/health` reports the intended cloud setting. A configured secret alone is not proof of a working live model.
