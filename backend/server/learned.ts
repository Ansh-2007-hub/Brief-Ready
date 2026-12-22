import { industries, type Industry, type Review } from '../shared/contract';
import { type Candidate, type Clause, sourceAt, normalize } from './extract';
import { industryWeights, type Weights } from './weights';
import { kindWeights } from './kindWeights';

// Two sparse, binary TF-IDF logistic models trained on 766 validated requests.
// Suggestions are optional. No predicted clause can write into the scope or checklist.
function classifier([classes, bias, rows]: Weights) {
  const byTerm = new Map(rows.map(([key, ...values]) => [key, values]));
  return (text: string) => {
    const raw = text.toLowerCase().match(/[a-z]+|[0-9]+|₹|\$|\?/g) ?? [];
    const words = raw.map(t => (/^[0-9]/.test(t) ? '#' : t));
    const bag = new Set(words);
    for (let i = 1; i < words.length; i++)
      bag.add(words[i - 1] + ' ' + words[i]);
    let norm = 0,
      seen = 0;
    const scores = bias.map(() => 0);
    for (const key of bag) {
      const row = byTerm.get(key);
      if (!row) continue;
      seen++;
      const idf = row[0];
      norm += idf * idf;
      for (let i = 1; i < row.length; i += 2)
        scores[row[i]] += row[i + 1] * idf;
    }
    const length = Math.sqrt(norm) || 1;
    const logits = scores.map((s, i) => (s / length + bias[i]) / 1000);
    const peak = Math.max(...logits);
    const probability =
      1 / logits.reduce((sum, s) => sum + Math.exp(s - peak), 0);
    return { label: classes[logits.indexOf(peak)], probability, seen };
  };
}
export const predictIndustry = classifier(industryWeights);
export const predictKind = classifier(kindWeights);

export function suggestIndustry(
  context: string,
  detected: Industry[]
): Industry | undefined {
  if (detected.length !== 1 || detected[0] !== 'General' || !context.trim())
    return;
  const guess = predictIndustry(context);
  if (guess.label === 'General' || guess.seen < 2 || guess.probability < 0.8)
    return;
  return industries.find(x => x === guess.label);
}
type Hint = NonNullable<NonNullable<Review['insights']>['suggestions']>[number];
const topics: Record<string, [string, string]> = {
  date: ['Timing', 'What exact date or milestone should we agree on?'],
  constraint: [
    'Project limits',
    'What specific limit or requirement should we plan for?',
  ],
  responsibility: ['Responsibility', 'Who will take care of this, and when?'],
  feature: ['Feature', 'What should this feature do in the first version?'],
  deliverable: ['Deliverable', 'What should the finished work include?'],
  unclear: ['Unclear wording', 'Could you give an example of what you mean?'],
  future: ['Later work', 'Should we leave this for a later phase?'],
  excluded: ['Scope boundary', 'Should we leave this out of the project?'],
};
export function suggestQuestions(parts: Clause[], items: Candidate[]): Hint[] {
  const seen = new Set<string>();
  const hints: Hint[] = [];
  for (const part of parts) {
    if (hints.length >= 3) break;
    const quote = part.text;
    if (
      part.state !== 'firm' ||
      quote.length < 8 ||
      quote.length > 200 ||
      !/[a-z]{3}/i.test(quote)
    )
      continue;
    if (
      items.some(
        item =>
          item.evidence.start >= part.start &&
          item.evidence.start < part.start + quote.length
      )
    )
      continue;
    if (
      /https?:|www\.|@|(?:\d[\s-]*){8}|\b(?:password|account number|secret|otp|token)\b/iu.test(
        quote
      )
    )
      continue;
    const key = normalize(quote);
    if (seen.has(key)) continue;
    const guess = predictKind(quote);
    if (guess.probability < 0.8 || guess.seen < 2 || !topics[guess.label])
      continue;
    const [label, general] = topics[guess.label];
    const prompt =
      guess.label === 'responsibility' &&
      /\b(?:share|provide|send|supply)\b.*\b(?:files?|photos?|images?|content|assets?)\b/i.test(
        quote
      )
        ? 'Which files will you share, and when can we expect them?'
        : guess.label === 'constraint' &&
            /\b(?:budget|costs?|price|spend)\b/i.test(quote)
          ? 'What is the maximum amount we should plan for?'
          : guess.label === 'responsibility' &&
              /\b(?:looking for|seeking|hiring|need an?)\b/i.test(quote)
            ? 'Which tasks should this person take on?'
            : general;
    const question = 'You mentioned “' + quote + '”. ' + prompt;
    hints.push({ evidence: sourceAt(part, quote, 0), label, question });
    seen.add(key);
  }
  return hints;
}
