import { rows, type Draft, type Row } from './draft';

// A new answer can change the order or number of questions. Match only an
// unambiguous, unchanged source row. Never copy an edit by array position.
export function carryEdits(next: Draft, prior?: Draft): Draft {
  if (!prior) return next;
  function index(d: Draft) {
    const result = new Map<string, string | null>();
    const plain = rows({ ...d, changes: {}, additions: [] });
    const byId = new Map(plain.map(r => [r.id, r]));
    function signature(r: Row) {
      return JSON.stringify([
        r.section,
        r.text,
        r.evidence?.quote,
        r.boundary,
        r.links?.map(x => byId.get(x)?.text),
      ]);
    }
    for (const row of plain) {
      const k = signature(row);
      result.set(k, result.has(k) ? null : row.id);
    }
    return result;
  }
  const old = index(prior),
    current = index(next);
  const changes: Record<string, Draft['changes'][string]> = {};
  for (const [key, id] of old) {
    const target = current.get(key);
    if (id && target && prior.changes[id]) changes[target] = prior.changes[id];
  }
  for (const add of prior.additions)
    if (prior.changes[add.id]) changes[add.id] = prior.changes[add.id];
  return {
    ...next,
    title: prior.title === prior.baseline.title ? next.title : prior.title,
    changes,
    additions: prior.additions,
  };
}
