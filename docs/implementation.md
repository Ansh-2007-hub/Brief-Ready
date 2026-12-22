# Implementation notes

[Back to BriefReady](../README.md) · [Round 2 report](BriefReady-Tokens-Over-Round-2.pdf) · [Round 3 plan](BriefReady-Round-3-Plan.md)

## Runtime

The local Vite configuration points the AppDeploy client imports at a demo adapter. It runs the analysis in the browser and does not authenticate users. On the hosted site, the TypeScript API processes public review requests separately from private conversations.

| Endpoint | Behaviour |
| --- | --- |
| `POST /api/review` | Accepts up to 8,000 characters. Returns an editable draft without creating a project. |
| `POST /api/desk/link` and `/api/desk/check` | Create an invitation or validate a developer code. An invite alone grants no inbox access. |
| `POST /api/desk/submit`, `/api/desk/list` and `/api/desk/open` | Submit a project, list the participant’s inbox or retrieve an authorised conversation. |
| `POST /api/desk/message` | Save a question, answer or update. Check the thread revision and handle duplicate message IDs. |
| `POST /api/desk/scope` | Record a developer’s private decision about proposed work in a client message. |
| `POST /api/desk/polish` | Ask the hosted AI service to rewrite the developer’s draft for review. |

## Hosted workflow

The developer signs in, selects **Invite a client** and creates a request link. A customer signs in with a different account using this link or enters the developer code. BriefReady uses one authentication service. Each project has a specific customer and developer, and the server checks the requested role against the authenticated participant. An account can take a different role on another project.

Requests and replies are saved before the server attempts email delivery. A developer gets the request notification, the customer gets the clarification questions and an **Answer questions** link, and the developer gets a notification when answers arrive. The button opens the conversation after sign-in. Direct replies in an email app are not imported. An accepted delivery request does not confirm arrival in a mailbox.

## Code and deployment

- `src/App.tsx`, `src/Portals.tsx` and `src/Desk.tsx` handle login, separate workspaces and request threads.
- `src/components/` contains the review, editing, follow-up, scope review and export tools.
- `backend/index.ts` routes public review calls separately from authenticated workspace operations.
- `backend/server/desk.ts` checks participants, saves conversations and sends notifications. The developer-only endpoint `POST /api/desk/scope` records a decision on a customer message and checks the thread revision. Update its public app URL before deploying a different instance.
- `backend/server/analyze.ts` combines explicit rules, exact quote verification and advisory predictions from `learned.ts`.
- `local/` is for the offline demonstration only. The hosted app uses AppDeploy's client and server SDKs, database, authentication, invitations, email and optional AI service. Keep the production Vite configuration for AppDeploy.

The review uses packaged weights. The optional **Polish with AI** action passes the draft question message to the hosting platform's AI service when requested. The developer reviews it before sending.

## Dataset and evaluation

The supplied Adaption Labs instruction export contained 1,000 rows. Validation removed 21 invalid labels, 13 unsupported quotes, 5 parsing errors and 4 clause format errors. The normalized request controls the deterministic split. The model used 766 training examples and 191 held-out requests.

Two sparse TF-IDF logistic regressions predict a work category and a clause type. The former can suggest an industry when the rules return General. The latter can propose a question about overlooked text. A proposed question never becomes a confirmed requirement automatically.

The combined review included the main reference industry for 124 of 191 held-out requests. The earlier rules version included it for 114. The main reference industry is the most frequent non-General deliverable or feature industry, falling back to the most frequent label. This is a coverage measure for a multi-label list. The clause model selected the correct type for 244 of 452 single-label clauses, including 111 of 146 above the confidence and vocabulary threshold. All 1,160 tested evidence spans exactly matched their source text. Matching a quote does not establish that its meaning was classified correctly. There were no Devanagari examples in the validated data.

To retrain, work on a copy and supply the original JSON export privately. The following commands replace both weight files and create a temporary evaluation file containing held-out text.

```sh
python -m pip install -r training/requirements.txt
python training/train.py /path/to/freelance_req_extraction.json --write-holdout
npm run evaluate
npm test
```

Delete `.heldout.json` after evaluation. Keep source data out of any public repository. The repository includes the trained weights and scripts. No external AI key is needed for the local review.

## Verification limits

The hosted sign-in screens and guest workflow were tested in the browser. Authenticated participant checks and delivery failures were tested with a simulated SDK. Real email arrival and real account sign-in still need a test with two consenting accounts. The project includes four targeted Semgrep checks. These and the permissions tests cover specific failure cases and do not constitute a security audit.
