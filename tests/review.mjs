import { createServer } from 'vite';
import assert from 'node:assert/strict';
const server = await createServer({
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
});
try {
  const { analyze } = await server.ssrLoadModule('/backend/server/analyze.ts');
  const original =
    'I need a modern bakery website with a gallery and online ordering. Ready ASAP.';
  const r = analyze(original);
  assert.equal(r.original, original);
  assert(r.confirmed.some((item) => /gallery/i.test(item.text)));
  assert(r.unclear.some((item) => item.evidence.quote === 'modern'));
  assert(r.unclear.some((item) => item.evidence.quote === 'ASAP'));
  assert(r.missing.length && r.questions.length && r.deliverables.length);
  const sample =
    'Need a graphic design job. Include a color palette and typography. Will share the files.';
  const review = analyze(sample);
  assert(
    review.insights.suggestions.some((item) =>
      /which files/i.test(item.question),
    ),
  );
  for (const row of [
    ...review.confirmed,
    ...review.insights.suggestions,
    ...review.unclear,
  ]) {
    const { quote, start, end } = row.evidence;
    assert.equal(sample.slice(start, end), quote);
  }
  for (const text of [
    'No countdown timer',
    'Countdown timer baad mein',
    'Countdown timer optional',
    'no color palette',
    'I will provide the color palette',
  ]) {
    const x = analyze(text);
    assert.equal(x.deliverables.length, 0);
    assert.equal((x.insights.suggestions ?? []).length, 0);
  }
  console.log(
    'Review, questions, source quotes, exclusions and optional suggestions passed',
  );
} finally {
  await server.close();
}
