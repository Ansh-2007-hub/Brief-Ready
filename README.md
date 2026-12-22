<div align="center">
  <img src=".github/assets/banner.webp" alt="BriefReady banner with Pip, a paper mascot, beside a checklist and a launch-date question." width="100%" />
</div>

<h1 align="center">BriefReady</h1>

<p align="center"><b>Clarity before code.</b><br/>Turn a client message into a brief you can check, edit and share.</p>

<p align="center">
  <a href="https://briefready-2fy767.v2.appdeploy.ai/"><b>Live app</b></a> ·
  <a href="docs/BriefReady-Tokens-Over-Round-2.pdf">Round 2 report</a> ·
  <a href="docs/BriefReady-Round-3-Plan.md">Round 3 roadmap</a> ·
  <a href="docs/implementation.md">Implementation notes</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=20232A" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" alt="Vite 8" />
  <img src="https://img.shields.io/badge/Zod-4-526399?logo=zod&logoColor=white" alt="Zod 4" />
  <img src="https://img.shields.io/badge/scikit--learn-1.8-F7931E?logo=scikitlearn&logoColor=white" alt="scikit-learn 1.8" />
</p>

<p align="center">
  <a href="#how-it-works">How it works</a> ·
  <a href="#features">Features</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#evaluation">Evaluation</a> ·
  <a href="#known-limits">Known limits</a>
</p>

---

BriefReady helps freelancers and small teams turn an informal client message into a usable project brief before work begins. It separates what the client clearly requested from vague wording, missing decisions, exclusions and possible later work. Each extracted requirement keeps a quote from the original message, so the developer can check the evidence instead of trusting a black-box summary.

## At a glance

| | |
|---|---|
| **Type** | Client intake and project-brief review app |
| **Frontend** | React 19, TypeScript 5, Vite 8, custom CSS |
| **API** | TypeScript routes on AppDeploy |
| **Validation** | Zod schemas and exact source-span verification |
| **Suggestions** | Rule-based extraction plus two compact TF-IDF classifiers |
| **Exports** | PDF, Markdown and plain text |
| **Local demo** | Browser-based; no account, database or API key required |
| **Hosted app** | AppDeploy authentication, invitations, project storage and email notifications |

## How it works

```mermaid
flowchart TD
    A[Paste a client request] --> B[Review wording and source quotes]
    B --> C[Edit the brief and checklist]
    C --> D[Copy or export]
    C --> E[Prepare client questions]
    E --> F[Client answers or sends an update]
    F --> G{Does the reply add work?}
    G -->|No| H[Keep the answers]
    G -->|Yes| I[Review proposed scope changes]
    I -->|Clarify| E
    I -->|Accept or keep original scope| H
    H --> B
```

The review engine checks exact text spans before adding evidence to a draft. Rules handle explicit work, exclusions and vague phrases. The trained models can suggest a work category or a follow-up question, but they do not add confirmed scope automatically. The developer reviews and decides what belongs in the brief.

## Features

| Area | What it does |
|---|---|
| **Request review** | Separates confirmed work, unclear wording, missing decisions, excluded items and future ideas. |
| **Source evidence** | Keeps the exact original quote beside each finding, so wording can be checked. |
| **Editable brief** | Rename the brief, edit or add requirements, undo changes and track deliverables with a checklist. |
| **Client questions** | Prioritises follow-ups, selects the top three or all questions, adjusts tone and previews the message before sending. |
| **Exports** | Download the current brief as PDF, Markdown or plain text. Copy the brief or client message. |
| **Customer workspace** | Submit a request, see its status and answer developer questions in the same conversation. |
| **Developer inbox** | Search requests, filter by status, revisit conversations and analyse client updates. |
| **Scope review** | Detects potential new work in a reply. Accept additions, request clarification or keep the original scope. |
| **Pip assistant** | The paper mascot reflects the review state and gives a short hint about what needs attention. |

### Example: turn “ASAP” into a useful question

> I need a modern bakery website with a gallery and online ordering. Ready ASAP.

BriefReady can identify the website, gallery and online ordering while flagging “modern” and “ASAP” as phrases that need clarification. It asks for a real launch date and separates order-taking from the payment method: a bakery may accept orders online while collecting payment at pickup.

### Example: review a scope change

> Pickup only. Can you also add online payments, delivery tracking and a mobile app?

“Pickup only” answers an existing question. The other items may expand the agreed work. BriefReady presents them for a developer decision; only accepted additions enter the next brief. The original client message remains part of the conversation.

## Quick start

Use Node.js 22.12+ (or a compatible Node.js 24 release) and npm.

```bash
git clone https://github.com/Ansh-2007-hub/Brief-Ready.git
cd Brief-Ready
npm ci
npm run demo
```

Open the local URL printed by Vite. Choose **Customer demo** or **Developer demo**. The two demo roles use the same browser profile so you can test both sides of a conversation. No sign-in, database or external API key is needed for the local review flow.

### Scripts

| Command | Purpose |
|---|---|
| `npm run demo` | Start the local demo using the offline adapter. |
| `npm run dev` | Alias for the local Vite demo. |
| `npm run build:demo` | Build the standalone demo into `dist-demo/`. |
| `npm run build` | Build the hosted AppDeploy application. |
| `npm run preview` | Preview a production Vite build. |
| `npm test` | Run review, source-evidence, scope-change and permissions tests. |
| `npm run evaluate` | Evaluate the trained models against the temporary held-out dataset. |

**Demo storage:** Conversations are kept in the current browser for up to 24 hours after activity. Both roles need the same browser profile to see the same local demo thread. Demo messages do not send email. Use **Reset demo** to clear sample conversations.

**Hosted workflow:** The developer creates a seven-day invitation. The customer signs in through the invitation or enters the developer code. Requests and replies are stored in the hosted workspace; notification emails link back to the relevant BriefReady conversation. Direct replies inside an email app are not imported.

## Architecture

| Area | Implementation |
|---|---|
| **Workspaces** | `src/App.tsx`, `src/Portals.tsx` and `src/Desk.tsx` handle role selection, customer requests and the developer inbox. |
| **Review API** | `backend/index.ts` validates requests with Zod and routes the review and workspace endpoints. |
| **Extraction** | `backend/server/extract.ts`, `analyze.ts` and `verify.ts` classify clauses and verify quoted source spans. |
| **Suggestions** | `backend/server/learned.ts` loads sparse trained weights; suggestions stay advisory. |
| **Conversations** | `backend/server/desk.ts` checks project membership, stores messages and records developer-only scope decisions. |
| **Draft editing** | `src/shared/draft.ts`, `carryEdits.ts` and `scope.ts` manage edits, checklist state and scope-change review. |
| **PDF export** | `src/renderPDF.ts` uses pdf-lib, fontkit and bundled fonts to generate the document in the browser. |
| **Local adapter** | `local/client.ts` provides the offline guest demo; it intentionally does not emulate private accounts. |

See [implementation notes](docs/implementation.md) for endpoint behaviour, hosted workflow, model training and verification limits.

## Project structure

```text
.
├── .github/assets/        # README banner and product screenshots
├── backend/
│   ├── server/            # Review engine, extraction, suggestions and inbox handlers
│   └── shared/            # Shared schemas and draft types
├── docs/                  # Round 2 report, implementation notes and Round 3 plan
├── local/                 # Offline Vite adapter for the guest demo
├── public/resources/      # Pip mascot images
├── src/
│   ├── components/        # Brief editor, exports, scope review and UI components
│   ├── shared/            # Draft, scope, evidence and export logic
│   └── *.css              # Application styles
├── tests/                 # Review, scope, permissions and interaction test scenarios
├── training/              # Classifier training script and Python dependencies
├── package.json
└── vite.config.ts
```

## Evaluation

The supplied Adaption Labs synthetic instruction export contained 1,000 rows. After validation, 957 requests were retained: 766 for training and 191 for the held-out test set.

| Check | Result |
|---|---:|
| Evidence spans exactly matching the original text | **1,160 / 1,160** |
| Reviews containing the reference industry | **124 / 191** |
| Single-label clauses classified correctly | **244 / 452** |

The industry coverage improved from 114 to 124 requests compared with the earlier rules-only version. The clause classifier selected the correct label for 244 of 452 single-label clauses. A correct quote does not guarantee a correct interpretation, so every suggested requirement still needs human review. The validated dataset did not contain Devanagari examples.

## Known limits

- Direct replies to notification emails are not imported into project conversations yet.
- Real two-account sign-in and live email delivery still need end-to-end verification with consenting test accounts. Automated permissions and delivery-failure tests use a simulated platform SDK.
- The classifiers are trained on synthetic examples. Their suggestions are not a substitute for reviewing the original client message.
- The app does not calculate a project quote or promise a delivery date. Those decisions remain between the client and developer.

## Next steps

1. Import verified customer replies from email into the correct project conversation.
2. Add client approval and version history for changes to scope, price and deadlines.
3. Improve industry-specific suggestions using opt-in, reviewed feedback.

See the [Round 3 plan](docs/BriefReady-Round-3-Plan.md) for the completion tests.

---

<p align="center">
  <b>Tokens Over</b> · CodeWarriors India 2026 · Round 2<br/>
  Built by <a href="https://github.com/Ansh-2007-hub">Ansh Garg</a> with AI assistance.
  <a href="docs/BriefReady-Tokens-Over-Round-2.pdf">Project report and contribution details</a>
</p>