<div align="center">
  <img src=".github/assets/banner.png" width="100%" alt="BriefReady turns vague requests such as ASAP into questions about the launch date." />
</div>

<h1 align="center">BriefReady</h1>

<p align="center"><b>Turn a client message into a brief you can check, edit and share.</b></p>

<p align="center">
  <a href="https://briefready-2fy767.v2.appdeploy.ai/"><b>Open live demo</b></a> &nbsp;·&nbsp;
  <a href="docs/BriefReady-Tokens-Over-Round-2.pdf"><b>Round 2 report (PDF)</b></a> &nbsp;·&nbsp;
  <a href="docs/BriefReady-Round-3-Plan.md">Round 3 roadmap</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&amp;logoColor=61DAFB&amp;labelColor=161B30" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&amp;logoColor=65ACFF&amp;labelColor=161B30" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Vite-8-8273EF?logo=vite&amp;logoColor=C5BBFF&amp;labelColor=161B30" alt="Vite 8" />
  <img src="https://img.shields.io/badge/Zod-4-526399?logo=zod&amp;logoColor=ACB5FF&amp;labelColor=161B30" alt="Zod 4" />
  <img src="https://img.shields.io/badge/scikit--learn-1.8-FFC29D?logo=scikitlearn&amp;logoColor=FFC29D&amp;labelColor=161B30" alt="scikit-learn 1.8" />
</p>

<p align="center">
  <a href="#try-it">Try it</a> ·
  <a href="#features">Features</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#evaluation">Evaluation</a>
</p>

---

## Try it

> I need a modern bakery website with a gallery and online ordering. Ready ASAP.

**Does online ordering include online payment?** A bakery might take orders online and collect payment at the counter. BriefReady keeps ordering on the checklist and asks the owner how customers should pay.

1. Open the [live demo](https://briefready-2fy767.v2.appdeploy.ai/) and choose **Developer demo**. No sign-in is required. If the inbox opens, choose **New brief**.
2. Select **Bakery website** or paste your own request, then choose **Review brief**.
3. Open a requirement to see its source quote. Edit it, check off **Gallery** and choose **Copy brief** or **Export**.

![The bakery brief editor showing the original message, highlighted wording, a checked deliverable and questions about payment and pickup.](.github/assets/brief-editor.png)

## Features

| Task | What BriefReady does |
| --- | --- |
| **Review a request** | Separates confirmed work, unclear wording and missing decisions. Keeps excluded or deferred work out of the checklist. |
| **Edit the draft** | Shows source quotes alongside edits. Add items, undo changes, track deliverables and export PDF, Markdown or plain text. |
| **Ask the client** | Prioritises questions. Choose the top three or all, adjust the tone and preview the message before sending. |
| **Manage requests** | Gives customers a place to submit and reply. Developers can search the inbox, filter by status and revisit a conversation. |
| **Review new work** | Flags additions in a reply. Accept them, ask for clarification or keep the original scope. |

### When a reply changes the project

> Pickup only. Can you also add online payments, delivery tracking and a mobile app?

“Pickup only” answers an existing question. The remaining three items need a decision. Choose **Keep original scope** and analyse again. The pickup answer stays in the brief and the extras stay out.

<details>
<summary><b>Try both sides of the conversation</b></summary>

1. In **Customer demo**, choose **Try an example**, then **Send request**.
2. Open **View request** and choose **Send an update**. Select **Try a scope change**, add “Pickup only.” at the start and choose **Send update**.
3. Choose **Exit demo**, then **Developer demo** in the same browser profile. Open the bakery request.
4. Pick a scope decision and choose **Analyse request**. Use **Review decision** to change it, or send an edited follow-up and answer it from **Customer demo**.

![Developer inbox showing the original request and the three proposed additions with a review action for each message.](.github/assets/scope-review.png)

One decision covers all additions in a message. The app keeps the original conversation intact. Matching edits and checklist progress carry over when you analyse again in the same session.

</details>

## Quick start

Use Node.js 22.12+ or 24 with npm. The local demo needs no account, database or API key.

```bash
git clone https://github.com/Ansh-2007-hub/Brief-Ready.git
cd Brief-Ready
npm ci
npm run demo
```

Open the local URL printed by Vite and choose either demo role.

| Command | Purpose |
| --- | --- |
| `npm run demo` or `npm run dev` | Start the local demo with browser storage. |
| `npm test` | Check evidence, exclusions, scope changes, account permissions and simulated notifications. |
| `npm run build:demo` | Produce a standalone build in `dist-demo/`. |
| `npm run build` | Build for AppDeploy with its injected runtime. |

**Demo storage.** Use the same browser profile for both demo roles. Demo conversations expire after 24 hours of inactivity. Use sample data on shared devices and **Reset demo** to clear it. Demos never send email.

**Hosted accounts.** A developer creates a seven-day invitation. The customer signs in through the link or enters the developer code. Notifications link back to BriefReady to answer questions. Direct email replies are [planned for Round 3](docs/BriefReady-Round-3-Plan.md).

## How it works

```mermaid
flowchart TD
    A["Paste a request"] --> B["Check wording and source quotes"]
    B --> C["Review the editable brief"]
    C --> D["Copy or export"]
    C --> E["Ask the client"]
    E --> F{"Does the reply add work?"}
    F -->|No| G["Keep the answers"]
    F -->|Yes| H["Review the proposed additions"]
    H -->|Clarify| E
    H -->|Accept or keep original scope| G
    G --> B
```

The review engine checks exact text spans before adding evidence to the draft. Two small classifiers suggest a work category and questions about potentially missed clauses. The developer chooses what to include. On hosted projects, **Polish with AI** can rephrase a draft message for review before sending.

| Area | Implementation |
| --- | --- |
| [Workspaces](src/Desk.tsx) | React, TypeScript and Vite. [Local storage](src/demoInbox.ts) connects both demo roles. |
| [Review API](backend/index.ts) | Zod validates the request. [Analysis](backend/server/analyze.ts) and [source verification](backend/server/verify.ts) build the brief. |
| [Project threads](backend/server/desk.ts) | AppDeploy handles sign-in, invitations, storage and notifications. The server checks project membership and saves replies before attempting email. |
| [Scope changes](src/shared/scope.ts) | Rules compare client updates with existing work. [Edit matching](src/shared/carryEdits.ts) carries over edits when the source row still matches. |
| [PDF export](src/renderPDF.ts) | pdf-lib and fontkit generate the document in the browser. |

See the [implementation notes](docs/implementation.md) for API behaviour, deployment, model training and known limitations.

## Evaluation

Of 1,000 synthetic requests from Adaption Labs, 957 passed validation. The training split used 766 requests and the test split used 191.

| Check | Result |
| --- | --- |
| Quoted passages matching the exact source text | **1,160 / 1,160** |
| Reviews listing the reference industry | **124 / 191**, up from 114 with the earlier rules |
| Single-label clauses classified correctly | **244 / 452** |

A correct quote can still carry the wrong label. Review the original wording before committing to a scope, budget or deadline. Account permissions and notification failures were tested with a simulated provider. Live two-account sign-in and email delivery still need verification.

## Round 3

1. Route verified replies from email to the correct project.
2. Let clients approve changes to scope, price and deadlines with version history.
3. Improve industry-specific suggestions using opt-in, reviewed corrections.

[Read the completion tests for all three improvements](docs/BriefReady-Round-3-Plan.md)

---

<p align="center">
  <b>Tokens Over</b> &nbsp;·&nbsp; CodeWarriors India 2026 &nbsp;·&nbsp; Round 2<br/>
  Built by <a href="https://github.com/Ansh-2007-hub">Ansh Garg</a> with AI assistance.
  <a href="docs/BriefReady-Tokens-Over-Round-2.pdf">Contributions and tools, page 8</a>
</p>
