<!-- BriefReady: project overview -->
<div align="center">
  <img src=".github/assets/banner.webp" alt="BriefReady banner with Pip, the paper mascot, and a project checklist." width="100%" />
</div>

<h1 align="center">BriefReady</h1>
<p align="center"><strong>Clarity before code.</strong><br />Turn a client message into a brief you can check, edit and share.</p>

<p align="center">
  <a href="https://briefready-2fy767.v2.appdeploy.ai/"><strong>Live app</strong></a> ·
  <a href="docs/BriefReady-Round-3-Plan.md">Roadmap</a> ·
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
  <a href="#overview">Overview</a> ·
  <a href="#features">Features</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#evaluation">Evaluation</a>
</p>

---

## Overview

BriefReady helps freelancers and small teams turn an informal client message into a usable project brief before work begins. It separates confirmed requirements from vague wording, missing decisions, exclusions and possible later work. Each finding keeps an exact quote from the original request, so a developer can verify the evidence instead of trusting a black-box summary.

### At a glance

| | |
|---|---|
| **Product** | Client intake and project-brief review |
| **Frontend** | React 19, TypeScript 5, Vite 8 and custom CSS |
| **API** | TypeScript routes hosted on AppDeploy |
| **Validation** | Zod schemas and exact source-span verification |
| **Suggestions** | Rule-based extraction and two compact TF-IDF classifiers |
| **Exports** | PDF, Markdown and plain text |
| **Local demo** | Browser-based; no account, database or API key required |
| **Hosted workflow** | Authentication, invitations, project storage and email notifications |

## How it works

~~~mermaid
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
~~~

The review engine checks source spans before adding evidence to a draft. Rules handle explicit work, exclusions and vague phrases. Trained models can suggest a work category or follow-up question, but they do not add confirmed scope automatically. The developer decides what belongs in the brief.

## Features

| Area | What it does |
|---|---|
| **Request review** | Separates confirmed work, unclear wording, missing decisions, excluded items and future ideas. |
| **Source evidence** | Keeps the exact original quote beside each finding. |
| **Editable brief** | Rename the brief, edit or add requirements, undo changes and track deliverables with a checklist. |
| **Client questions** | Prioritises follow-ups, selects the top three or all questions, adjusts tone and previews the message before sending. |
| **Exports** | Download the current brief as PDF, Markdown or plain text. |
| **Customer workspace** | Submit a request, see its status and answer developer questions in the same conversation. |
| **Developer inbox** | Search requests, filter by status and analyse client updates. |
| **Scope review** | Accept proposed additions, request clarification or keep the original scope. |
| **Pip assistant** | The paper mascot gives contextual hints during the review. |

### Example request

> I need a modern bakery website with a gallery and online ordering. Ready ASAP.

BriefReady can identify the website, gallery and online ordering while flagging “modern” and “ASAP” for clarification. It asks for a real launch date and separates order-taking from the payment method.

### Example scope change

> Pickup only. Can you also add online payments, delivery tracking and a mobile app?

“Pickup only” answers an existing question. The other items may expand the agreed work. BriefReady presents them for a developer decision; only accepted additions enter the next brief. The original client message remains part of the conversation.

## Quick start

Requirements: Node.js 22.12+ (or a compatible Node.js 24 release) and npm.

~~~bash
git clone https://github.com/Ansh-2007-hub/Brief-Ready.git
cd Brief-Ready
npm ci
npm run demo
~~~

Open the local URL printed by Vite. Choose **Customer demo** or **Developer demo**. Both demo roles use the same browser profile so you can test a conversation without signing in.

### Scripts

| Command | Purpose |
|---|---|
| npm run demo | Start the local demo using the offline adapter. |
| npm run dev | Alias for the local demo. |
| npm run build:demo | Build the standalone demo into dist-demo/. |
| npm run build | Build the hosted AppDeploy application. |
| npm run preview | Preview a production Vite build. |
| npm test | Run review, evidence, scope-change and permissions tests. |
| npm run evaluate | Evaluate the trained models against the temporary held-out dataset. |

**Demo storage:** Conversations stay in the current browser for up to 24 hours after activity. Both roles need the same browser profile to see the same local thread. Demo messages do not send email. Use **Reset demo** to clear sample conversations.

**Hosted workflow:** A developer creates a seven-day invitation. The customer signs in through the invitation or enters the developer code. Requests and replies are stored in the hosted workspace; notification emails link to the relevant BriefReady conversation. Direct replies inside an email app are not imported.

## Screens

<div align="center">
  <img src=".github/assets/brief-editor.png" alt="BriefReady editable project brief" width="90%" />
  <p><em>Edit requirements, check deliverables and prepare client questions.</em></p>
  <img src=".github/assets/scope-review.png" alt="BriefReady scope change review" width="90%" />
  <p><em>Review proposed additions before changing the agreed scope.</em></p>
</div>

## Architecture

| Area | Implementation |
|---|---|
| **Workspaces** | src/App.tsx, src/Portals.tsx and src/Desk.tsx |
| **Review API** | backend/index.ts and backend/server/ |
| **Extraction** | backend/server/extract.ts, analyze.ts and verify.ts |
| **Suggestions** | backend/server/learned.ts and packaged model weights |
| **Conversations** | backend/server/desk.ts |
| **Draft editing** | src/shared/ |
| **PDF export** | src/renderPDF.ts with pdf-lib and fontkit |
| **Local adapter** | local/client.ts and local/vite.demo.ts |

## Project structure

~~~text
.
├── .github/assets/        # README banner and product screenshots
├── backend/
│   ├── server/            # Review engine, extraction, suggestions and inbox handlers
│   └── shared/            # Shared schemas and draft types
├── docs/                  # Report, implementation notes and roadmap
├── local/                 # Offline adapter for the guest demo
├── public/resources/      # Pip mascot images
├── src/
│   ├── components/        # Brief editor, exports, scope review and UI
│   ├── shared/            # Draft, scope, evidence and export logic
│   └── *.css              # Application styles
├── tests/                 # Review, scope, permissions and test scenarios
├── training/              # Model training script and Python dependencies
├── package.json
└── vite.config.ts
~~~

## Evaluation

The supplied Adaption Labs synthetic instruction export contained 1,000 rows. After validation, 957 requests were retained: 766 for training and 191 for the held-out test set.

| Check | Result |
|---|---:|
| Evidence spans exactly matching the original text | **1,160 / 1,160** |
| Reviews containing the reference industry | **124 / 191** |
| Single-label clauses classified correctly | **244 / 452** |

Industry coverage improved from 114 to 124 requests compared with the earlier rules-only version. A correct quote does not guarantee a correct interpretation, so every suggested requirement still needs human review. The validated dataset did not contain Devanagari examples.

## Known limits

- Direct replies to notification emails are not imported into project conversations yet.
- Real two-account sign-in and live email delivery still need end-to-end verification with consenting test accounts.
- The classifiers are trained on synthetic examples. Their suggestions are not a substitute for reviewing the original request.
- BriefReady does not calculate project quotes or promise delivery dates. Those decisions remain between the client and developer.

## Next steps

1. Import verified customer replies from email into the correct project conversation.
2. Add client approval and version history for scope, price and deadline changes.
3. Improve industry-specific suggestions using opt-in, reviewed feedback.

See the [Round 3 plan](docs/BriefReady-Round-3-Plan.md) for completion tests.

---

<p align="center">
  <strong>Tokens Over</strong> · CodeWarriors India 2026 · Round 2<br />
  Built by <a href="https://github.com/Ansh-2007-hub">Ansh Garg</a> with AI assistance.
</p>
