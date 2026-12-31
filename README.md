# BriefReady

[Run locally](#run-locally) · [Deploy on Render](#deploy-on-render) · [Test record](docs/verification.md) · [Example export](docs/round-one-example.txt)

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

1. Choose **Bakery website**, then **Review request** (or **Browser only**, if Gemini is configured). Select the quote under **Photo gallery** to highlight the source. Check why “soon” is unclear and why supplying copy remains an open question.
2. In **Questions**, find the contact page question. Choose **Record reply** and enter “Visitors should be able to send an enquiry to the bakery inbox.”
3. Choose **Brief and checklist**, enter “Connect the enquiry form to the bakery inbox” and select **Update brief**. Check the new task. The answer is attributed to the person recording it. The original request is unchanged.
4. Open **Changes (1)**, then **Review reply**. Switch to **Out of scope** if the client now wants just a phone number. The form task disappears. **Reopen** returns the question to the list. A revision shows the old and new decisions.
5. Try editing the brief or flagging a finding. Edits affect one output. Flagging changes a shared finding and can reset related edits after confirmation. Copy the questions, export text or print a PDF through the browser.
6. For a private, editable copy use **Save review** → **Save working file (.json)**. Open the file via **Open review** in a new tab. It contains the original request, review state and replies. Keep that file private.

## Deploy on Render

Use Node.js 24. The project runs as a Next.js web service. Its server provides the health check and the optional Gemini endpoint.

1. Put the contents of this folder in your repository. Check that `package.json`, `package-lock.json`, `render.yaml` and the `app` folder are visible at the top level.
2. Connect that repository to Render. A **Blueprint** can read `render.yaml` directly. It specifies a free web service. Review the plan and settings before creating the service.
3. Alternatively, create a **Web Service** manually using the values below. Leave the root directory empty when the files are at the repository root.
4. Once the deploy completes, open `/api/health` on the service. Check that the version is `2.1.2` and that `cloudAvailable` matches whether a key is configured. `geminiModels` lists the selected model order. Open the homepage in a private window and try the bakery example.

| Setting | Value |
| --- | --- |
| Runtime | Node |
| Node version | 24 |
| Build command | `npm ci --include=dev && npm run build` |
| Start command | `npm start` |
| Health check path | `/api/health` |
| Required secrets | None |

The server listens on all interfaces and uses the port assigned by Render. To enable the optional second review, set `GEMINI_API_KEY` in the service’s **Environment** settings, save and redeploy. Set `GEMINI_MODEL=auto` or leave the variable unset. An older Helium selection automatically uses the new pool. Keep the key out of your repository and browser code.

With a key present, enter a fictional request, choose **Review with Gemini**, then **Allow for this review**. A model-specific label such as **Reviewed with Gemini 3.5 Flash Lite** confirms that the corresponding provider call returned a usable response. The result identifies a backup model when it is used. A fallback notice means the browser completed the review on its own. See [Optional Gemini review](#optional-gemini-review) for testing, quotas and privacy details.

[Render’s guide to deploying Next.js](https://render.com/docs/deploy-nextjs-app)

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
| `app/api/health/route.ts` | Reports release, configured availability and model order without revealing a secret |
| `app/api/analyze/route.ts`, `lib/endpoint.ts` and `lib/gemini.ts` | Optional provider call, strict input and output validation, bounded fallback |
| `lib/model-policy.ts` and `lib/quota.ts` | Free-tier model order, per-model request and estimated token limits, cooldowns |

The browser preserves the original string. A finding references half-open UTF-16 positions so repeated phrases, line breaks and emoji can be located without rewriting the message. Confirmed and Unclear entries carry evidence. Missing entries have no fabricated quote. Some dates, prices, quantities and exclusions are held for clarification. Confirmed work feeds the checklist. A client’s promised materials stay under responsibilities.

Unresolved decisions remain in the brief even if the question list reaches seven. The initial order prioritises conflicting instructions and scope, then timing, approval, dependencies and preferences. People can revise this order.

### Optional Gemini review

The browser-only route remains available without a key or consent. To offer an extra review, copy `.env.example` to `.env.local` or use the host’s server-side environment settings.

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Server-only key. Blank disables the option. Never use a public variable or commit a key. |
| `GEMINI_MODEL` | Defaults to `auto`. You can explicitly prioritise one of the four models in the table below. Other or stale values select the automatic pool. |

Restart the server after editing variables. The Gemini button appears only when the server has a key. The availability flag only checks whether a key is set. After consent, the server sends the full request to Google with `store: false`. It asks for exact source excerpts in a small JSON schema and rejects invalid records with Zod. A provider-only suggestion can appear as Unclear. It cannot promote a claim to Confirmed. A model warning can move a matching claim to Unclear or suggest a question. The local engine controls the final order.

#### Free-tier routing

This release is configured from the BriefReady project's quota table supplied on 31 December 2026. The default order favours the two fast Flash Lite text models. Helium, live/audio models, tool-specific models and models with zero text generation quota are excluded.

| Priority | Model ID | Project RPM / input TPM / RPD | Local RPM / estimated input TPM / RPD | Thinking |
| --- | --- | --- | --- | --- |
| 1 | `gemini-3.5-flash-lite` | 15 / 250,000 / 500 | 12 / 225,000 / 450 | minimal |
| 2 | `gemini-3.1-flash-lite` | 15 / 250,000 / 500 | 12 / 225,000 / 450 | minimal |
| 3 | `gemini-3.8-flash` | 5 / 250,000 / 20 | 4 / 225,000 / 18 | low |
| 4 | `gemini-3.6-flash` | 5 / 250,000 / 20 | 4 / 225,000 / 18 | minimal |

A review sends one request at a time and stops on success. It skips locally exhausted models, counts each provider attempt, and tries each eligible model at most once. There is no wait-and-retry loop. A model that rejects a request with a rate-limit error is skipped for at least one minute or the supplied Retry-After delay. A daily-quota rejection blocks it through the Pacific quota day. Temporary service failures, timeouts and invalid output lead to a 30-second cooldown. Model/configuration failures lead to a ten-minute cooldown. Authentication failures stop the review immediately. The provider budget is 18 seconds in total (up to 8.5 seconds per model) and the editor waits up to 21 seconds; a user may cancel or select Browser only for immediate local analysis.

The provider is asked for at most 20 high-value excerpts, with a 3,072-token response limit. The local review still covers the whole source message; original evidence and working files remain compatible with version 2.1. The app limits concurrent reviews to six and concurrent calls per model to three. When every model is unavailable, the editor explains the failure and shows the browser review.

The local counters are held in memory per server process, reset on restart, and do not know about separate apps or keys sharing the project. Per-minute timestamps are tracked in a rolling window; daily counters reset at midnight Pacific, including daylight saving changes. Token accounting uses a conservative input-byte estimate and is not Google's tokenizer. Google's current project-wide rate limits and responses remain authoritative. The project dashboard's 28-day peak usage is not the same as today's remaining quota. The local caps deliberately leave headroom. No quota increase, billing change or credentials are required beyond the server key.

Read Google's [model and thinking guidance](https://ai.google.dev/gemini-api/docs/thinking), [rate limits](https://ai.google.dev/gemini-api/docs/rate-limits) and [Interactions API reference](https://ai.google.dev/api/interactions) when updating the policy.

Only simulated responses were used for the test suite. To check your own provider access, run `npm run check:gemini` after setting a server key. This sends a synthetic example to Google and can use paid quota. It exits with code 2 when the key is missing. A successful response verifies the integration for that example only. If the editor reports that Gemini is unavailable, look for the `[gemini]` category in Render logs. AUTH indicates that Google rejected the key or permissions, QUOTA indicates a usage limit, MODEL indicates model availability, REQUEST indicates a rejected configuration, INVALID_OUTPUT indicates that the structured reply could not be matched safely, and TIMEOUT, PROVIDER or NETWORK indicate service or connectivity failures. The health endpoint reports the release version, key presence and selected model order. It does not make a billed provider request. Once deployed, run `npm run check:deployment -- https://your-app.onrender.com` from this repository to send a fictional request through the public server. This requires no local key and uses the deployed key’s quota. See [structured output](https://ai.google.dev/gemini-api/docs/structured-output) and [provider terms](https://ai.google.dev/gemini-api/terms).

## Privacy and limits

- One request, up to 6,000 UTF-16 units. English has the broadest coverage. Common Hindi and Hinglish phrases have partial support. The interface and generated prompts are in English. Information stays in React state by default. The app uses no project database, analytics or raw request logging. Network hosts may keep access metadata. With consent, Google can process and retain input under its terms. Use anonymised examples.
- There is no autosave, account sync or direct messaging. A refresh clears unsaved work. Only BriefReady 2.1 working files are supported for resuming a review (2 MiB maximum, 100 reply revisions). These files are plain text, may contain sensitive data and can be modified. A recorded reply is a user note, never proof of client approval.
- A quote establishes where words came from. It does not prove that the interpretation is right. Check implicit requirements, current versus proposed work, who owns tasks, specialist terms, bundled conditions and multiple milestones. The rules distinguish common named milestones but can miss nested conditions and unfamiliar phrasing. Flag or correct a finding before sharing.
- Clipboard access can be blocked. Paste directly or use the manual copy dialog. Printing uses the browser, so its PDF options vary by device.

## Run the tests

Install Chromium for Playwright once, then run the full check.

```sh
npx playwright install chromium
npm run check
```

On bare Linux machines, Playwright may require `npx playwright install --with-deps chromium`. With an existing compatible browser, set `CHROMIUM_PATH` to the executable instead. Playwright launches the production server itself on 127.0.0.1 port 3210. Stop other services using that port.

`npm test` runs Vitest and reports fixture counts. `npm run typecheck` checks TypeScript. `npm run test:e2e` runs Playwright against an existing production build. For the evidence, sample definitions and limitations, read [the test record](docs/verification.md). A [short task sheet](docs/user-study.md) is included for a future usability session.

## Next three changes

1. **Watch three freelancers scope a job.** Use the [task sheet](docs/user-study.md). Compare manual and assisted work on two similar requests. Record missed decisions, unsupported commitments, time and whether anyone needs help. Fix the most common obstacle first.
2. **Test more complex wording.** Have an independent reviewer label 30 unseen English, Hindi and Hinglish requests, including nested exceptions and different people responsible for similar tasks. Freeze the labels before testing. Track missed obligations and incorrectly added work separately.
3. **Measure the optional second review.** Run the live provider check in a restricted deployment. Compare the same 30 anonymised cases with and without Gemini. Record unique useful questions, unsupported suggestions, latency and cost. Keep cloud review off by default while the benefit is uncertain.

## Contributions and sources

Krishna Joshi is the project lead and sole participant for ClearScope. He supplied the Round 1 proposal and directed the scope and visual design. OpenAI’s coding tools, including Codex, helped write and review the interface, analysis logic and Gemini integration, create illustrations, prepare documentation and test edge cases. The test requests are synthetic.

The application was written for this brief. No third-party product template, pretrained local model, external dataset or earlier application code was imported. The setup uses standard Next.js conventions. Next.js, React and React DOM provide the application runtime. TypeScript, Zod, Lucide, DM Sans, Noto Sans Devanagari and Source Serif 4 support development and presentation. The optional Gemini check uses esbuild. Vitest, Playwright, axe-core and Prettier support verification and formatting. Package versions are pinned in `package-lock.json`. [Redistributed notices](docs/licenses/) cover the bundled fonts, icons and selected runtime packages. See the [Next.js licence](https://github.com/vercel/next.js/blob/canary/license.md).
