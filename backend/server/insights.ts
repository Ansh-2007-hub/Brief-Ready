import type { Industry, Review } from '../shared/contract';

export function insights(
  review: Review,
  industries: Industry[]
): NonNullable<Review['insights']> {
  const { confirmed, unclear, missing, questions, deliverables, boundaries } =
    review;
  const conflicts = unclear.filter(x => x.reason.startsWith('Conflicting'));
  const scopeRisks = [
    ...unclear.map(x => ({ id: x.id, reason: x.reason })),
    ...boundaries.map(b => ({
      id: b.id,
      reason:
        b.kind === 'future'
          ? 'Estimate separately if requested later.'
          : 'Keep this outside the current estimate.',
    })),
  ].slice(0, 60);
  const costDrivers = missing
    .filter(
      m => !['Final approval', 'Budget range', 'Readers'].includes(m.decision)
    )
    .map(m => ({ id: m.id, reason: m.reason }));
  for (const c of confirmed) {
    if (c.kind === 'responsibility') continue;
    const driver = [
      [
        /checkout|payment gateway|online payments|online ordering|e-?commerce|online store|ऑनलाइन पेमेंट/i,
        'Confirm the transaction flow before estimating integration work.',
      ],
      [
        /authentication|login|sign[- ]?in|user accounts|लॉगिन/i,
        'Account security and recovery can add implementation work.',
      ],
      [
        /multilingual|translation|languages/i,
        'Each language adds content and testing work.',
      ],
      [
        /unlimited|revisions?|episodes?|variants?|reels?|videos?|posts?|pages?|photos?|3d/i,
        'Confirm quantities and per-item revisions before pricing.',
      ],
    ] as const;
    const match = driver.find(([pattern]) => pattern.test(c.text));
    if (match) costDrivers.push({ id: c.id, reason: match[1] });
  }
  const high = questions.filter(q => q.priority === 'high');
  const blockers = high.map(q => q.text);
  if (!deliverables.length && !blockers.length)
    blockers.push('Confirm at least one deliverable.');
  if (review.warnings.some(w => /skipped|too many/i.test(w)))
    blockers.unshift('Check the parts the reviewer could not process.');
  const concrete = deliverables.length > 0;
  const checks = [
    { label: 'At least one deliverable', met: deliverables.length > 0 },
    {
      label: 'No conflicting instructions',
      met: concrete && conflicts.length === 0,
    },
    { label: 'Wording is specific', met: concrete && unclear.length === 0 },
    {
      label: 'Timing agreed',
      met:
        confirmed.some(
          c => c.kind === 'date' || /within \d+ (days?|weeks?)/i.test(c.text)
        ) && !missing.some(m => m.decision === 'Delivery date'),
    },
    { label: 'Key decisions resolved', met: concrete && !high.length },
    {
      label: 'No remaining questions',
      met: concrete && !questions.length && !missing.length,
    },
  ];
  const ready =
    !!deliverables.length &&
    !blockers.length &&
    !missing.length &&
    !unclear.length;
  const hint =
    blockers[0] ||
    questions[0]?.text ||
    (ready
      ? 'Check the quoted requirements before sharing the draft.'
      : 'Check the remaining decisions with your client.');
  return {
    industries,
    topQuestionIds: questions.slice(0, 3).map(q => q.id),
    scopeRisks,
    costDrivers: costDrivers.slice(0, 60),
    health: {
      percent: Math.round(
        (100 * checks.filter(c => c.met).length) / checks.length
      ),
      checks,
    },
    ready,
    blockers: (blockers.length ? blockers : questions.map(q => q.text)).slice(
      0,
      60
    ),
    pip: {
      pose: ready ? 'ready' : conflicts.length ? 'pointing' : 'thinking',
      hint,
    },
  };
}
