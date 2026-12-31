# BriefReady

[Open the public app](https://briefready-clearscope.rifeion32.chatgpt.site) · [Test record](docs/verification.md) · [Example export](docs/round-one-example.txt)

A freelancer gets a message asking for a contact page. Does the client expect a phone number, or a working form that sends enquiries? BriefReady keeps the page in scope and puts that distinction in the next client conversation.

ClearScope’s Round 2 build for MeetAndHack turns a client message into an editable brief, a checklist and up to seven questions at a time. When the client answers, record the decision and see exactly what changed. No account, API key or database is required.

![BriefReady highlighting the phrase photo gallery in a client request](docs/review.png)

## Run locally

Use Node.js 24 and npm. From the directory containing `package.json`, install the locked dependencies once.

```sh
npm ci
```

Start the development server.

```sh
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). For a production build, run `npm run build` followed by `npm start`. The server respects the host's `PORT`. If port 3000 is busy, use `npm run dev -- -p 3001` and open port 3001.

## Try a decision from start to finish

1. Choose **Bakery website**, then **Review request**. Select the quote under **Photo gallery** to highlight the source. Check why “soon” is unclear and why supplying copy remains an open question.
2. In **Questions**, find the contact page question. Choose **Record reply** and enter “Visitors should be able to send an enquiry to the bakery inbox.”
3. Choose **Brief and checklist**, enter “Connect the enquiry form to the bakery inbox” and select **Update brief**. Check the new task. The answer is attributed to the person recording it. The original request is unchanged.
4. Open **Changes (1)**, then **Review reply**. Switch to **Out of scope** if the client now wants just a phone number. The form task disappears. **Reopen** returns the question to the list. A revision shows the old and new decisions.
5. Try editing the brief or flagging a finding. Edits affect one output. Flagging changes a shared finding and can reset related edits after confirmation. Copy the questions, export text or print a PDF through the browser.
6. For a private, editable copy use **Save review** → **Save working file (.json)**. Open the file via **Open review** in a new tab. It contains the original request, review state and replies. Keep that file private.

## Hosting

The public [ChatGPT Site](https://briefready-clearscope.rifeion32.chatgpt.site) uses the same React editor, styles and analysis code as the Next.js application. Run `npm run build:worker` to bundle and check the self-contained worker at `.worker/index.js`. This command builds locally and never publishes. `scripts/worker-entry.js` serves the embedded assets and API routes. The hosted demo runs with the browser engine only.

**Vercel** can host the Next.js version. Push the source directory to a public Git repository, import the repository, set the root to the directory containing `package.json` and use the Next.js preset with Node 24. Leave secrets unset for the standard review. Open the resulting production URL while signed out.

**Render** can use the included `render.yaml` Blueprint. Alternatively, create a Node **Web Service** with the following settings.

| Setting | Value |
| --- | --- |
| Build | `npm ci --include=dev && npm run build` |
| Start | `npm start` |
| Health check | `/api/health` |
| Node | 24 |
| Required environment variables | None |

Use a server-capable deployment for the health and optional analysis endpoints. See [Vercel's Next.js guide](https://vercel.com/docs/frameworks/full-stack/nextjs) and [Render's Next.js guide](https://render.com/docs/deploy-nextjs-app).

## What runs where

| File | Job |
| --- | --- |
| `app/page.tsx` | Input, examples, validation, consent and fallback |
| `lib/review.ts` | Clause boundaries, exact evidence offsets, vocabulary, ambiguity, conflicts and gap rules |
| `lib/language.ts` | Match a limited set of Hindi and Hinglish phrases while preserving their original positions |
| `lib/decisions.ts` | Apply, compare and reopen recorded decisions without changing the source |
| `lib/session.ts` | Validate saved files, rebuild evidence and restore user edits |
| `lib/document.ts` | Draft generation, flag reconciliation, question ordering and plain-text output |
| `components/Workspace.tsx` | Source navigation, manual changes, selection, clipboard, print and download |
| `app/api/health/route.ts` | Reports availability without revealing a secret |
| `app/api/analyze/route.ts`, `lib/endpoint.ts` and `lib/gemini.ts` | Optional provider call, strict input and output validation, bounded retries |

The browser preserves the original string. A finding references half-open UTF-16 positions so repeated phrases, line breaks and emoji can be located without rewriting the message. Confirmed and Unclear entries carry evidence. Missing entries have no fabricated quote. Some dates, prices, quantities and exclusions are held for clarification. Confirmed work feeds the checklist. A client’s promised materials stay under responsibilities.

Unresolved decisions remain in the brief even if the question list reaches seven. The initial order prioritises conflicting instructions and scope, then timing, approval, dependencies and preferences. People can revise this order.

### Optional Gemini review

The browser-only route is the default. To offer an extra review, copy `.env.example` to `.env.local` or use the host’s server-side environment settings.

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Server-only key. Blank disables the option. Never use a public variable or commit a key. |
| `GEMINI_MODEL` | Defaults to `gemini-3.8-flash`. Set a model your account can use with structured output on the Interactions API. |

Restart the server after editing variables. The control appears only when the server has a key. The availability flag only checks whether a key is set. After consent, the server sends the full request to Google with `store: false`. It asks for exact source excerpts in a small JSON schema and rejects invalid records with Zod. A provider-only suggestion can appear as Unclear. It cannot promote a claim to Confirmed. A model warning can move a matching claim to Unclear or suggest a question. The local engine controls the final order.

The browser waits up to 20 seconds. The provider call has a 19-second total budget with at most one retry for transient failures or invalid responses. The app keeps the local review available after failure. The server limits request bytes, character count and cloud attempts to 12 per minute per running instance. This shared counter resets on restart and does not protect multiple replicas. Apply provider quotas and host-level rate limits before exposing a paid key.

Only simulated responses were used for the test suite. To check your own provider access, run `npm run check:gemini` after setting a server key. This sends a synthetic example to Google and can use paid quota. It exits with code 2 when the key is missing. A successful response verifies the integration for that example only. See [structured output](https://ai.google.dev/gemini-api/docs/structured-output) and [provider terms](https://ai.google.dev/gemini-api/terms).

## Privacy and limits

- One request, up to 6,000 UTF-16 units. English has the broadest coverage. Common Hindi and Hinglish phrases have partial support. The interface and generated prompts are in English. Information stays in React state by default. The app uses no project database, analytics or raw request logging. Network hosts may keep access metadata. With consent, Google can process and retain input under its terms. Use anonymised examples.
- There is no autosave, account sync or direct messaging. A refresh clears unsaved work. Only BriefReady 2.1 working files are supported for resuming a review (2 MiB maximum, 100 reply revisions). These files are plain text, may contain sensitive data and can be modified. A recorded reply is a user note, never proof of client approval.
- A quote establishes where words came from. It does not prove that the interpretation is right. Check implicit requirements, current versus proposed work, who owns tasks, specialist terms, bundled conditions and multiple milestones. The rules distinguish common named milestones but can miss nested conditions and unfamiliar phrasing. Flag or correct a finding before sharing.
- Clipboard access can be blocked. Paste directly or use the manual copy dialog. Printing uses the browser, so its PDF options vary by device.

## Verify a checkout

Install Chromium for Playwright once, then run the full check.

```sh
npx playwright install chromium
npm run check
```

On bare Linux machines, Playwright may require `npx playwright install --with-deps chromium`. With an existing compatible browser, set `CHROMIUM_PATH` to the executable instead. Playwright launches the production server itself on 127.0.0.1 port 3210. Stop other services using that port.

`npm test` runs Vitest and reports fixture counts. `npm run typecheck` checks TypeScript. `npm run test:e2e` runs Playwright against an existing production build. For the evidence, sample definitions and limitations, read [the test record](docs/verification.md). A [short task sheet](docs/user-study.md) is included for a future usability session.

To run the same 18 browser tests on the worker used for the public site, run the following from the repository root. The second command starts a temporary local server on port 3210 with cloud review disabled. No client text is sent to a live model.

```sh
npm run build:worker
npx playwright test -c playwright.worker.config.ts
```

## Next three changes

1. **Watch three freelancers scope a job.** Use the [task sheet](docs/user-study.md). Compare manual and assisted work on two similar requests. Record missed decisions, unsupported commitments, time and whether anyone needs help. Fix the most common obstacle first.
2. **Test more complex wording.** Have an independent reviewer label 30 unseen English, Hindi and Hinglish requests, including nested exceptions and different people responsible for similar tasks. Freeze the labels before testing. Track missed obligations and incorrectly added work separately.
3. **Measure the optional second review.** Run the live provider check in a restricted deployment. Compare the same 30 anonymised cases with and without Gemini. Record unique useful questions, unsupported suggestions, latency and cost. Keep cloud review off by default while the benefit is uncertain.

## Contributions and sources

Krishna Joshi is ClearScope’s sole participant and project lead. He supplied the approved proposal, set the scope and visual direction, and is responsible for review, deployment and submission. ChatGPT with Codex generated substantial parts of the code, including the interface, illustrations, extraction and draft logic, optional API, tests, documentation and build report. The test fixtures were produced with that assistance. No independent user research is claimed.

The application was written for this brief. No third-party product template, pretrained local model, external dataset or earlier application code was imported. The setup uses standard Next.js conventions. Next.js, React and React DOM provide the application runtime. TypeScript, Zod, Lucide, DM Sans, Noto Sans Devanagari and Source Serif 4 support development and presentation. esbuild packages the hosted edition. Vitest, Playwright, axe-core and Prettier support verification and formatting. Package versions are pinned in `package-lock.json`. [Redistributed notices](docs/licenses/) cover the bundled fonts, icons and selected runtime packages. See the [Next.js licence](https://github.com/vercel/next.js/blob/canary/license.md).
