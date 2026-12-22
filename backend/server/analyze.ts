import { ReviewSchema, type Review } from '../shared/contract';
import { splitClauses, type Clause } from './extract';
import { suggestIndustry, suggestQuestions } from './learned';
import { verified } from './verify';
import { insights } from './insights';
import { fields } from './industries';
import { selectQuestions } from './questions';

export function analyze(
  original: string,
  providerOutput?: unknown,
  parts: Clause[] = splitClauses(original)
): Review {
  const { items, warnings, mode } = verified(original, parts, providerOutput);
  const r: Review = {
    version: 1,
    mode,
    original,
    title: 'Project brief',
    confirmed: [],
    unclear: [],
    missing: [],
    boundaries: [],
    deliverables: [],
    questions: [],
    warnings,
  };
  const topics = new Set<string>();
  const open = new Map<string, string[]>();
  let overflow = false;
  for (const item of items) {
    const { kind, text, evidence, topic } = item;
    if (kind === 'excluded' || kind === 'future') {
      if (r.boundaries.length === 60) {
        overflow = true;
        continue;
      }
      if (!r.boundaries.some(b => b.text === text && b.kind === kind))
        r.boundaries.push({
          id: 'b' + (r.boundaries.length + 1),
          text,
          evidence,
          kind,
        });
    } else if (kind === 'unclear') {
      if (r.unclear.length === 60) {
        overflow = true;
        continue;
      }
      const id = 'u' + (r.unclear.length + 1);
      r.unclear.push({
        id,
        text,
        evidence,
        reason: item.reason ?? 'Needs clarification.',
      });
      open.set(topic, [...(open.get(topic) ?? []), id]);
    } else {
      if (r.confirmed.length === 60) {
        overflow = true;
        continue;
      }
      const id = 'c' + (r.confirmed.length + 1);
      topics.add(topic);
      r.confirmed.push({ id, kind, text, evidence });
      if (kind === 'feature' || kind === 'deliverable')
        r.deliverables.push({
          id: 'd' + (r.deliverables.length + 1),
          text,
          confirmedIds: [id],
          checked: false,
        });
    }
  }
  if (overflow)
    warnings.push(
      'Too many items for one review. Split the original into smaller requests.'
    );
  const main = r.confirmed.find(x => x.kind === 'deliverable');
  if (main && main.text.length <= 70) r.title = main.text + ' brief';
  const categories = fields(
    r,
    items.flatMap(c =>
      c.industry && (c.kind === 'feature' || c.kind === 'deliverable')
        ? [c.industry]
        : []
    )
  );
  const context = parts
    .filter(p => p.state === 'firm' && p.text.length <= 800)
    .map(p => p.text)
    .join(' ');
  const suggestedIndustry = suggestIndustry(context, categories);
  const workTypes = suggestedIndustry ? [suggestedIndustry] : categories;
  selectQuestions(r, topics, open, workTypes, context);
  r.insights = insights(r, workTypes);
  if (suggestedIndustry) r.insights.suggestedIndustry = suggestedIndustry;
  const suggestions = suggestQuestions(parts, items);
  if (suggestions.length) r.insights.suggestions = suggestions;
  return ReviewSchema.parse(r);
}
