import { z } from 'zod';
import { kinds, industries } from '../shared/contract';
import {
  type Candidate,
  type Clause,
  extract,
  normalize,
  sourceAt,
  unsafeText,
} from './extract';

export const ProviderOutput = z.strictObject({
  candidates: z
    .array(
      z.strictObject({
        clause: z.int().nonnegative(),
        quote: z.string().trim().min(1).max(500),
        text: z.string().min(1).max(500).optional(),
        industry: z.enum(industries).optional(),
        kind: z.enum([...kinds, 'excluded', 'future', 'unclear']),
      })
    )
    .min(1)
    .max(48),
});
export type Suggestions = z.infer<typeof ProviderOutput>;
const workKinds = new Set(['feature', 'deliverable']);

/** Treat the provider as a span selector. It cannot supply IDs, offsets, free-form
 * commitments, question text, or instructions for the downstream client. */
function verifyAI(
  parts: Clause[],
  rows: Candidate[][],
  payload: unknown
): Candidate[] {
  const { candidates } = ProviderOutput.parse(payload);
  return candidates.map(p => {
    const part = parts[p.clause];
    if (
      !part ||
      part.state === 'ignore' ||
      part.text.length > 800 ||
      unsafeText.test(p.quote)
    )
      throw Error('Unsafe context');
    const index = part.text.indexOf(p.quote);
    if (
      index < 0 ||
      part.text.lastIndexOf(p.quote) !== index ||
      (p.text !== undefined && p.text !== p.quote)
    )
      throw Error('Unverified claim');
    const existing = rows[p.clause];
    const covered = existing.find(
      c =>
        c.kind === p.kind &&
        (normalize(c.text) === normalize(p.quote) ||
          c.evidence.quote === p.quote)
    );
    if (covered) return { ...covered, industry: p.industry };
    // A full clause often covers several local extractions. Preserve their narrower spans.
    const equivalent = existing.find(
      c =>
        c.kind === p.kind &&
        (part.text === p.quote ||
          (p.quote.includes(c.evidence.quote) &&
            index <= c.evidence.start - part.start) ||
          ([
            'constraint',
            'date',
            'responsibility',
            'excluded',
            'future',
          ].includes(p.kind) &&
            c.evidence.quote === part.text))
    );
    if (equivalent) return equivalent;
    if (part.state !== 'firm') throw Error('Unconfirmed context');
    const evidence = sourceAt(part, p.quote, index);
    if (
      p.kind === 'unclear' &&
      existing.some(
        c => workKinds.has(c.kind) && normalize(c.text) === normalize(p.quote)
      )
    )
      throw Error('Conflicting classification');
    if (p.kind === 'unclear')
      return {
        topic: 'other-gap',
        kind: p.kind,
        text: p.quote,
        evidence,
        reason: 'Clarify the intended meaning with the client.',
      };
    // Novel work must be a complete, explicit request in a previously unknown clause.
    // Ambiguous inferences and hidden qualifiers cause a safe fallback.
    if (
      existing.length ||
      !workKinds.has(p.kind) ||
      part.text !== p.quote ||
      !/\b(?:require[ds]?|requested|must|shall|needs?|deliverables?|want|chahiye|create|make|build|banao)\b|चाहिए|बनाओ/iu.test(
        p.quote
      )
    )
      throw Error('Unsupported interpretation');
    return {
      topic: normalize(p.quote),
      kind: p.kind,
      text: p.quote,
      evidence,
      industry: p.industry,
    };
  });
}

export function verified(original: string, parts: Clause[], payload?: unknown) {
  const rows = parts.map(extract);
  let mode: 'ai' | 'rules' = 'rules';
  const warnings: string[] = [];
  if (parts.some(p => p.text.length > 800))
    warnings.push(
      'A long passage was skipped. Split it into shorter sentences and review it again.'
    );
  if (parts.some(p => p.state === 'ignore'))
    warnings.push(
      'Instruction-like or marked-up passages were skipped. Check the original manually.'
    );
  if (/[\u0900-\u097f]|\b(?:chahiye|nahi|jaldi|banao|mujhe)\b/iu.test(original))
    warnings.push(
      'Hindi and Hinglish support is limited. Check the original wording before sharing.'
    );
  const all = rows.flat();
  if (payload !== undefined) {
    try {
      const extra = verifyAI(parts, rows, payload);
      all.unshift(...extra);
      mode = 'ai';
    } catch {
      warnings.push(
        'AI output could not be verified. This review uses local rules.'
      );
    }
  }
  const byTopic = new Map<string, Candidate[]>();
  for (const c of all) {
    const { start, end, quote } = c.evidence;
    if (
      !quote.trim() ||
      start < 0 ||
      end > original.length ||
      original.slice(start, end) !== quote
    )
      throw Error('Invalid source');
    const group = byTopic.get(c.topic) ?? [];
    if (
      !group.some(
        x => x.kind === c.kind && normalize(x.text) === normalize(c.text)
      )
    )
      group.push(c);
    byTopic.set(c.topic, group);
  }
  const result: Candidate[] = [];
  for (const [topic, group] of byTopic) {
    const positive = group.find(c => workKinds.has(c.kind));
    const boundary = group.some(
      c => c.kind === 'excluded' || c.kind === 'future'
    );
    const distinctDates =
      topic === 'deadline' &&
      new Set(group.filter(c => c.kind === 'date').map(c => c.text)).size > 1;
    const budgetConflict =
      topic === 'budget' &&
      new Set(
        group.map(c =>
          c.text.match(/\d[\d,.]*(?:\s?k)?/i)?.[0]?.replace(/,/g, '')
        )
      ).size > 1;
    if ((positive && boundary) || distinctDates || budgetConflict) {
      const name =
        positive?.text ?? (budgetConflict ? 'the budget' : 'the deadline');
      for (const c of group)
        result.push({
          ...c,
          topic: 'conflict:' + name,
          kind: 'unclear',
          text: c.evidence.quote,
          reason:
            'Conflicting instructions about ' +
            name +
            '. Confirm which applies.',
        });
    } else if (positive) result.push(positive);
    else result.push(...group);
  }
  return {
    items: result.sort((a, b) => a.evidence.start - b.evidence.start),
    warnings,
    mode,
  };
}
