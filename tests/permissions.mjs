import { createServer } from 'vite';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
const srv = await createServer({
  resolve: {
    alias: {
      '@appdeploy/sdk': resolve('tests/fake-platform.mjs'),
      '@appdeploy/client': resolve('local/client.ts'),
    },
  },
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
});
try {
  const { handler } = await srv.ssrLoadModule('/backend/index.ts');
  async function call(route, name, body, code = 200) {
    const result = await handler({
      path: '/api/desk/' + route,
      body,
      user: name ? { name, userId: name } : undefined,
    });
    assert.equal(
      result.statusCode,
      code,
      route + ' return ' + result.statusCode
    );
    return JSON.parse(result.body);
  }
  for (const route of [
    'list',
    'link',
    'open',
    'submit',
    'message',
    'polish',
    'scope',
  ])
    await call(route, null, {}, 401);
  const { code } = await call('link', 'Ari', {});
  const id = randomUUID();
  const original = 'A bakery project.';
  await call('submit', 'Ari', { code, id, original }, 403);
  const packet = await call('submit', 'Tara', { code, id, original }, 201);
  assert.equal(packet.delivery, 'accepted');
  assert.equal(
    (await call('submit', 'Tara', { code, id, original })).delivery,
    'saved'
  );
  for (const [name, role] of [
    ['Tara', 'developer'],
    ['Ari', 'client'],
    ['Other', 'developer'],
    ['Other', 'client'],
  ]) {
    assert.equal((await call('list', name, { role })).items.length, 0);
    await call('open', name, { role, id }, 404);
    await call(
      'message',
      name,
      { role, id, revision: 0, entryId: randomUUID(), text: 'Not my project' },
      404
    );
  }
  await call('polish', 'Tara', { id, text: 'A question' }, 404);
  const message = {
    role: 'developer',
    id,
    revision: 0,
    entryId: randomUUID(),
    text: 'Pickup only?',
  };
  await call('message', 'Tara', { ...message, role: 'client' }, 409);
  const q = await call('message', 'Ari', message);
  assert.equal(q.delivery, 'accepted');
  const answer = {
    role: 'client',
    id,
    revision: 1,
    entryId: randomUUID(),
    text: 'Pickup only.',
  };
  const a = await call('message', 'Tara', answer);
  assert.equal(a.delivery, 'accepted');
  assert.equal((await call('message', 'Tara', answer)).delivery, 'saved');
  assert.equal(
    (await call('open', 'Ari', { role: 'developer', id })).messages.length,
    2
  );
  await call('message', 'Ari', {
    ...message,
    revision: 2,
    entryId: randomUUID(),
  });
  assert.equal(
    (
      await call('message', 'Tara', {
        ...answer,
        revision: 3,
        entryId: randomUUID(),
        text: 'SIMULATE_FAIL second response',
      })
    ).delivery,
    'unavailable'
  );
  assert.equal(
    (await call('open', 'Ari', { role: 'developer', id })).messages.length,
    4
  );
  const update = {
    role: 'client',
    revision: 4,
    update: true,
    text: 'Please add a logo.',
    entryId: randomUUID(),
    id,
  };
  await call('message', 'Ari', { ...update, role: 'developer' }, 409);
  const result = await call('message', 'Tara', update);
  assert.equal(result.thread.waiting, false);
  assert.equal(result.thread.revision, 5);
  const decision = {
    id,
    entryId: update.entryId,
    revision: 5,
    decision: 'accept',
  };
  await call('scope', 'Tara', decision, 404);
  await call('scope', 'Other', decision, 404);
  await call('scope', 'Ari', { ...decision, entryId: message.entryId }, 404);
  await call('scope', 'Ari', { ...decision, decision: 'invent' }, 400);
  const scoped = await call('scope', 'Ari', decision);
  assert.equal(scoped.messages[4].decision, 'accept');
  assert.equal(scoped.original, original);
  assert.equal(scoped.revision, 6);
  assert.equal((await call('scope', 'Ari', decision)).revision, 6);
  assert(
    !(await call('open', 'Tara', { role: 'client', id })).messages.some(
      m => 'decision' in m
    )
  );
  await call('scope', 'Ari', { ...decision, decision: 'keep' }, 409);
  const kept = await call('scope', 'Ari', {
    ...decision,
    decision: 'keep',
    revision: 6,
  });
  assert.equal(kept.revision, 7);
  assert.equal(kept.messages[4].decision, 'keep');
  const plus = await call('message', 'Ari', {
    ...message,
    revision: 7,
    entryId: randomUUID(),
  });
  assert.equal(plus.thread.waiting, true);
  await call(
    'message',
    'Tara',
    { ...update, entryId: randomUUID(), revision: 8 },
    409
  );
  const regular = await call('message', 'Tara', {
    ...answer,
    revision: 8,
    entryId: randomUUID(),
  });
  assert(!regular.thread.messages.some(m => 'decision' in m));
  assert.equal(regular.thread.waiting, false);
  console.log(
    'Private scope choices, stale writes, denial, send-update turn checks and retries passed'
  );
  console.log(
    'Signed-out denial, separate participants, role and identity checks, ordering, duplicates, links and failed delivery persistence passed'
  );
} finally {
  await srv.close();
}
