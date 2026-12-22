import { createServer } from 'vite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const server = await createServer({
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
});
try {
  const { analyze } = await server.ssrLoadModule('/backend/server/analyze.ts');
  const { predictKind, predictIndustry } = await server.ssrLoadModule(
    '/backend/server/learned.ts',
  );
  const tests = JSON.parse(readFileSync('.heldout.json', 'utf8'));
  const m = {
    rows: 0,
    updatedIndustry: 0,
    rawIndustry: 0,
    customized: 0,
    customizedMatch: 0,
    activeHints: 0,
    clauseTotal: 0,
    clauseCorrect: 0,
    high: 0,
    highRight: 0,
    quotes: 0,
    hints: 0,
  };
  for (const x of tests) {
    const review = analyze(x.original);
    m.rows++;
    if (review.insights.industries.includes(x.domain)) m.updatedIndustry++;
    if (predictIndustry(x.original).label === x.domain) m.rawIndustry++;
    if (review.insights.suggestedIndustry) {
      m.customized++;
      if (review.insights.industries.includes(x.domain)) m.customizedMatch++;
    }
    let hints = review.insights.suggestions ?? [];
    if (hints.length) m.activeHints++;
    m.hints += hints.length;
    for (const row of [
      ...review.confirmed,
      ...review.boundaries,
      ...review.unclear,
      ...hints,
    ]) {
      const { quote, start, end } = row.evidence;
      assert.equal(x.original.slice(start, end), quote);
      m.quotes++;
    }
    for (const [i, c] of x.clauses.entries()) {
      const labels = new Set(
        x.labels.filter((a) => a.clause === i).map((a) => a.kind),
      );
      if (labels.size !== 1) continue;
      const y = predictKind(c);
      m.clauseTotal++;
      if (labels.has(y.label)) m.clauseCorrect++;
      if (y.probability >= 0.8 && y.seen >= 2) {
        m.high++;
        if (labels.has(y.label)) m.highRight++;
      }
    }
  }
  console.log(m);
} finally {
  await server.close();
}
