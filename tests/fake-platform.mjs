const tables = new Map();
function find(k) {
  if (!tables.has(k)) tables.set(k, new Map());
  return tables.get(k);
}
function job(fn) {
  return { fn, then: (r, e) => Promise.resolve().then(fn).then(r, e) };
}
export const db = {
  get: async (t, ids) => ids.map((id) => find(t).get(id) || null),
  list: async (t) => ({ items: Array.from(find(t).values()) }),
  tx: {
    add: (t, rows) =>
      job(() =>
        rows.map((x) => {
          if (find(t).has(x.id)) throw Error('Duplicate');
          find(t).set(x.id, x);
          return x.id;
        }),
      ),
    update: (t, rows) =>
      job(() =>
        rows.map((x) => {
          const item = find(t).get(x.id);
          if (
            !item ||
            Object.entries(x.if || {}).some(([key, v]) => item[key] !== v)
          )
            return false;
          find(t).set(x.id, { ...item, ...x.record });
          return true;
        }),
      ),
  },
  transact: async (jobs) => {
    const copy = structuredClone(tables);
    try {
      for (const j of jobs)
        if (j.fn().some((r) => !r))
          throw { code: 'AppDatabaseConditionFailed' };
    } catch (e) {
      tables.clear();
      for (const [k, v] of copy) tables.set(k, v);
      throw e;
    }
  },
};
export const isAppDatabaseError = (e) => !!e.code;
export const isInviteError = (e) => !!e.invite;
export const isEmailError = (e) => !!e.mail;
const links = new Map();
export const invites = {
  create: async ({ resourceType, context, authMode }) => {
    const code = 'CODE' + (links.size + 1);
    links.set(code, { code, context, resourceType, authMode, status: 'open' });
    return { code };
  },
  resolve: async ({ code }) => {
    if (!links.has(code)) throw { invite: true };
    return links.get(code);
  },
  join: async ({ code }) => invites.resolve({ code }),
};
export const email = {
  sendToUser: async (msg) => {
    const intake = msg.idempotencyKey.startsWith('request:');
    const toDev = intake || msg.idempotencyKey.startsWith('answer:');
    const route = toDev ? 'developer' : 'client';
    if (
      msg.userId !== (toDev ? 'Ari' : 'Tara') ||
      !msg.button.url.includes('#' + route + '/')
    )
      throw Error('wrong user');
    if (msg.button.url.split('/').pop() !== msg.idempotencyKey.split(':')[1])
      throw Error('wrong thread');
    if (intake && !msg.paragraphs[0].includes('bakery'))
      throw Error('missing original');
    console.log(
      'TEST MAIL',
      route,
      msg.button.label,
      msg.paragraphs[0].slice(0, 37),
    );

    if (
      msg.paragraphs[0].includes('SIMULATE_FAIL') ||
      (msg.idempotencyKey.startsWith('answer:') &&
        (globalThis.answerCount = (globalThis.answerCount || 0) + 1) === 2)
    )
      throw { mail: true, code: 'email_paused' };
    return { status: 'accepted' };
  },
};
export const ai = {
  generate: async () => ({
    text: 'Could you please confirm pickup or delivery?',
  }),
};
export const error = (error, status) => ({
  statusCode: status,
  body: JSON.stringify({ error }),
});
export const json = (obj, status = 200) => ({
  statusCode: status,
  body: JSON.stringify(obj),
});
export const requireAuth = () => (ctx) => {
  if (!ctx.user) return error('Sign in', 401);
};
export const router = (routes) => async (ctx) => {
  for (const f of routes['POST ' + ctx.path] || []) {
    const out = await f(ctx);
    if (out) return out;
  }
  return error('Route not found', 404);
};
