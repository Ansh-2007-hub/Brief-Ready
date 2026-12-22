import type { Thread } from '../deskApi';
import { extract, splitClauses, type Candidate } from './extract';

type Reply = Thread['messages'][number];
export type Proposal = {
  entry: Reply;
  work: { name: string; impact: string }[];
  quote: string;
  clarification: string;
};
const newWork =
  /\b(?:add|include|build|create|integrate|implement|extra|additional|another|also need|also want|need a|want a|bhi chahiye|jod do)\b|भी चाहिए|जोड़/i;
const isWork = (c: Candidate) =>
  c.kind === 'feature' || c.kind === 'deliverable';
const key = (c: Candidate) =>
  c.topic === 'app' && /mobile|android|ios/i.test(c.text)
    ? 'mobile-app'
    : c.topic;
function impact(c: Candidate) {
  if (c.topic === 'payments')
    return 'Confirm the payment provider and checkout flow.';
  if (c.topic === 'delivery-tracking')
    return 'Decide how customers will get delivery updates.';
  if (c.topic === 'app')
    return 'A separate deliverable. Confirm platforms and launch date.';
  if (c.topic === 'logo')
    return 'Agree on concepts, file formats and revisions.';
  if (c.topic === 'booking')
    return 'Confirm availability rules and cancellations.';
  if (c.topic === 'auth')
    return 'Confirm who needs access and how they sign in.';
  if (c.topic === 'gallery')
    return 'Confirm who supplies the images and how many.';
  if (c.topic === 'video')
    return 'Agree on duration, footage and editing rounds.';
  if (c.topic === 'revisions') return 'Agree on how many rounds are included.';
  return c.kind === 'deliverable'
    ? 'Confirm the extra output and when it is due.'
    : 'Allow for setup and testing before handoff.';
}

// Only a new, affirmative request for work should need a decision. Never use
// developer questions as evidence. Preserve original substrings for the brief.
export function reviewScope(thread: Thread) {
  const proposals: Proposal[] = [];
  const included = [thread.original];
  const known = new Set(
    splitClauses(thread.original).flatMap(extract).filter(isWork).map(key)
  );
  for (const [index, entry] of thread.messages.entries()) {
    if (entry.sender !== 'client') continue;
    const parts = splitClauses(entry.text);
    const additions = new Map<string, Candidate>();
    const keep: string[] = [];
    const question = thread.messages[index - 1];
    const answeringPayment =
      question?.sender === 'developer' &&
      /\bpay(?:ment|ments)?\b/i.test(question.text);
    for (const part of parts) {
      const ask = newWork.test(part.text);
      const found = extract(part);
      const work = found.filter(isWork).filter(c => {
        if (known.has(key(c))) return false;
        if (ask) return true;
        if (['delivery', 'pickup'].includes(c.topic)) return false;
        if (
          c.topic === 'payments' &&
          answeringPayment &&
          found.filter(isWork).length === 1
        )
          return false;
        if (
          part.state !== 'firm' ||
          /\b(?:already have|already use|i have|we have|provided|reference|example|inspiration)\b/i.test(
            part.text
          )
        )
          return false;
        return true;
      });
      if (
        !work.length &&
        part.state === 'firm' &&
        /\b(?:extra|additional|more|another)\b/i.test(part.text) &&
        /\brevisions?\b/i.test(part.text)
      )
        work.push({
          topic: 'revisions',
          text: 'Extra revisions',
          kind: 'constraint',
          evidence: {
            start: part.start,
            end: part.start + part.text.length,
            quote: part.text,
          },
        });
      if (work.length) {
        for (const c of work) additions.set(key(c), c);
      } else {
        const end = part.start + part.text.length;
        const punctuation = entry.text.slice(end).match(/^[.!?।]+/)?.[0] ?? '';
        keep.push(part.text + punctuation);
      }
    }
    if (!additions.size) {
      included.push(entry.text);
      continue;
    }
    const work = [...additions.values()].map(c => ({
      name: c.text,
      impact: impact(c),
    }));
    const names = work
      .map(c => c.name[0].toLowerCase() + c.name.slice(1))
      .join(', ');
    const clarification =
      'Thanks for the update. Should we include ' +
      names.slice(0, 600) +
      ' in this release or plan it for later? If we include this work now, can we revisit the budget and deadline together?';
    proposals.push({ entry, work, quote: entry.text, clarification });
    if (entry.decision === 'accept') {
      included.push(entry.text);
      for (const id of additions.keys()) known.add(id);
    } else if (keep.length) {
      included.push(keep.join('\n'));
    }
  }
  return { source: included.join('\n\n'), proposals: proposals.reverse() };
}
