import { createServer } from 'vite';
import assert from 'node:assert/strict';
const server = await createServer({
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
});
try {
  const { reviewScope } = await server.ssrLoadModule('/src/shared/scope.ts');
  const { analyze } = await server.ssrLoadModule('/backend/server/analyze.ts');
  const first =
    'I need a modern bakery website with a gallery and online ordering. Ready ASAP.';
  const update =
    'Can you also add online payments, delivery tracking and a mobile app?';
  const simulate = (text, decision, original = first) =>
    reviewScope({
      original,
      messages: [
        { sender: 'developer', text: 'Pickup or delivery? How will they pay?' },
        { sender: 'client', text, decision },
      ],
    });
  const change = simulate(update, 'accept');
  const accepted = analyze(change.source);
  console.log(accepted.confirmed.map(x => x.text));
  console.log(accepted.deliverables.map(x => x.text));
  const sample = simulate('Pickup only. ' + update);
  assert.equal(sample.proposals.length, 1);
  assert.deepEqual(
    sample.proposals[0].work.map(w => w.name),
    ['Online payments', 'Delivery tracking', 'Mobile app']
  );
  assert.match(sample.source, /Pickup only/);
  assert(!sample.source.includes('mobile app'));
  for (const msg of [
    'Pickup only. Pay at the counter.',
    'No mobile app.',
    'Maybe a mobile app later.',
    'Please include a gallery.',
    'I will share my logo.',
    'Due 2 March 2027.',
  ]) {
    assert.equal(simulate(msg).proposals.length, 0, msg);
  }
  assert.equal(simulate(update, 'keep').source, first);
  assert.equal(simulate(update).source, first);
  assert.equal(change.source, first + '\n\n' + update);
  for (const item of ['Online payments', 'Delivery tracking', 'Mobile app']) {
    assert(accepted.deliverables.some(r => r.text === item));
  }
  const mixed = simulate('Pickup only and also add a logo.');
  assert.equal(mixed.proposals[0].work[0].name, 'Logo');
  assert.match(mixed.source, /Pickup only/);
  assert(!mixed.source.includes('logo'));
  assert.equal(sample.proposals[0].quote, 'Pickup only. ' + update);
  console.log('Scope tests passed');
} finally {
  await server.close();
}
