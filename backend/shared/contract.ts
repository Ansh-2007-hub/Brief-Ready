import { z } from 'zod';

export const MAX_INPUT = 8_000;
export const MAX_BODY_BYTES = 64 * 1024;
const line = (limit = 800) =>
  z
    .string()
    .max(limit)
    .refine(s => s.trim().length > 0);
const raw = line(MAX_INPUT);
const id = z.string().regex(/^[a-z][a-z0-9_-]{0,47}$/i);
const ids = z
  .array(id)
  .min(1)
  .max(60)
  .refine(a => a.length === new Set(a).size);
const mode = z.enum(['rules', 'ai']);
export const HealthSchema = z
  .strictObject({
    ok: z.literal(true),
    aiAvailable: z.boolean(),
    providerLabel: line(50).nullable(),
  })
  .refine(h => h.aiAvailable === Boolean(h.providerLabel));
export const ReviewRequestSchema = z.strictObject({
  request: raw,
  mode: mode.optional(),
});
export const EvidenceSchema = z.strictObject({
  quote: raw,
  start: z.int().min(0).max(MAX_INPUT),
  end: z.int().min(1).max(MAX_INPUT),
});
const finding = { id, text: line(), evidence: EvidenceSchema };
export const FindingSchema = z.strictObject(finding);
export const kinds = [
  'deliverable',
  'feature',
  'constraint',
  'date',
  'responsibility',
  'other',
] as const;
const confirmed = z.strictObject({ ...finding, kind: z.enum(kinds) });
const unclear = z.strictObject({ ...finding, reason: line() });
const missing = z.strictObject({ id, decision: line(), reason: line() });
const boundary = z.strictObject({
  ...finding,
  kind: z.enum(['excluded', 'future']),
});
const question = z.strictObject({
  id,
  text: line(),
  priority: z.enum(['high', 'medium', 'low']),
  issueIds: ids,
});
const deliverable = z.strictObject({
  id,
  text: line(),
  checked: z.boolean(),
  confirmedIds: ids,
});
export const industries = [
  'Software',
  'Design',
  'Video',
  'Marketing',
  'Writing',
  'Photography',
  'Architecture',
  'E-commerce',
  'Events',
  'Animation',
  'General',
] as const;
export type Industry = (typeof industries)[number];
const signal = z.strictObject({ id, reason: line(320) });
const modelHint = z.strictObject({
  evidence: EvidenceSchema,
  label: line(70),
  question: line(500),
});
export const InsightsSchema = z.strictObject({
  suggestions: z.array(modelHint).max(3).optional(),
  suggestedIndustry: z.enum(industries).optional(),
  industries: z.array(z.enum(industries)).min(1).max(11),
  topQuestionIds: z.array(id).max(3),
  scopeRisks: z.array(signal).max(60),
  costDrivers: z.array(signal).max(60),
  health: z.strictObject({
    percent: z.int().min(0).max(100),
    checks: z
      .array(z.strictObject({ label: line(80), met: z.boolean() }))
      .min(1)
      .max(8),
  }),
  ready: z.boolean(),
  blockers: z.array(line()).max(60),
  pip: z.strictObject({
    pose: z.enum(['thinking', 'pointing', 'ready']),
    hint: line(1000),
  }),
});
export const ReviewSchema = z
  .strictObject({
    version: z.literal(1),
    mode,
    original: raw,
    title: line(160),
    confirmed: z.array(confirmed).max(60),
    unclear: z.array(unclear).max(60),
    missing: z.array(missing).max(60),
    boundaries: z.array(boundary).max(60),
    deliverables: z.array(deliverable).max(60),
    questions: z.array(question).max(60),
    insights: InsightsSchema.optional(),
    warnings: z.array(line()).max(12),
  })
  .superRefine((r, ctx) => {
    function error(message: string) {
      ctx.addIssue({ code: 'custom', message });
    }
    const rows = [
      ...r.confirmed,
      ...r.unclear,
      ...r.boundaries,
      ...r.missing,
      ...r.questions,
      ...r.deliverables,
    ];
    if (new Set(rows.map(x => x.id)).size !== rows.length)
      error('Duplicate ID');
    for (const {
      evidence: { start, end, quote },
    } of [
      ...r.confirmed,
      ...r.unclear,
      ...r.boundaries,
      ...(r.insights?.suggestions ?? []),
    ]) {
      if (
        end <= start ||
        end > r.original.length ||
        r.original.slice(start, end) !== quote
      )
        error('Evidence does not match original');
    }
    if (r.insights) {
      const known = new Set(rows.map(x => x.id));
      if (
        [...r.insights.scopeRisks, ...r.insights.costDrivers].some(
          x => !known.has(x.id)
        )
      )
        error('Unknown insight source');
      if (
        r.insights.topQuestionIds.join() !==
        r.questions
          .slice(0, 3)
          .map(q => q.id)
          .join()
      )
        error('Invalid question shortlist');
    }
    const validWork = new Set(
      r.confirmed
        .filter(x => ['deliverable', 'feature'].includes(x.kind))
        .map(x => x.id)
    );
    const issues = new Set([...r.unclear, ...r.missing].map(x => x.id));
    if (
      r.deliverables.some(
        d => d.checked || d.confirmedIds.some(i => !validWork.has(i))
      )
    )
      error('Expected an unchecked deliverable linked to confirmed work');
    const rank = { high: 0, medium: 1, low: 2 };
    r.questions.forEach((q, i) => {
      if (q.issueIds.some(k => !issues.has(k))) error('Unknown issue');
      if (i && rank[r.questions[i - 1].priority] > rank[q.priority])
        error('Questions out of order');
    });
  });
export const ApiErrorSchema = z.strictObject({
  error: z.strictObject({
    code: line(64),
    message: line(256),
    retryable: z.boolean(),
  }),
});
export type Health = z.infer<typeof HealthSchema>;
export type ReviewRequest = z.infer<typeof ReviewRequestSchema>;
export type Review = z.infer<typeof ReviewSchema>;
export type Finding = z.infer<typeof FindingSchema>;
export type Evidence = z.infer<typeof EvidenceSchema>;
export type ApiError = z.infer<typeof ApiErrorSchema>;
