import { useEffect, useState } from 'react';
import { z } from 'zod';
import { demoRequest, sampleThreads, type Thread } from './deskApi';
import { MAX_INPUT } from './shared/contract';

// Only the two guest demos participate. Private requests never enter this store.
// One key per thread keeps parallel submissions from replacing the whole inbox.
const prefix = 'briefready.demo.v1.';
const ttl = 24 * 60 * 60 * 1000;
const message = z.object({
  id: z.string().uuid(),
  text: z.string().min(1).max(20000),
  at: z.number().int().nonnegative(),
  sender: z.enum(['client', 'developer']),
  update: z.boolean().optional(),
  decision: z.enum(['accept', 'keep']).optional(),
});
const record = z.object({
  id: z.string().uuid(),
  original: z.string().min(1).max(MAX_INPUT),
  created: z.number().int().nonnegative(),
  messages: z.array(message).max(100),
  revision: z.number().int().nonnegative().optional(),
});

function readDemo() {
  const now = Date.now();
  const saved: Thread[] = [];
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(prefix)) continue;
    const raw = localStorage.getItem(key);
    if (!raw || raw.length > 2000000) continue;
    try {
      const row = record.parse(JSON.parse(raw));
      const updated = row.messages[row.messages.length - 1]?.at ?? row.created;
      if (now - updated >= ttl) {
        localStorage.removeItem(key);
        continue;
      }
      if (
        prefix + row.id !== key ||
        updated > now + 60000 ||
        row.messages.some((m, i) => {
          const waiting = row.messages[i - 1]?.sender === 'developer';
          if (m.sender === 'developer')
            return waiting || !!m.update || !!m.decision;
          return waiting === !!m.update;
        })
      )
        continue;
      saved.push({
        ...demoRequest(row.id, row.original, 'Demo client', row.created),
        updated,
        messages: row.messages,
        revision: row.revision ?? row.messages.length,
        waiting: row.messages[row.messages.length - 1]?.sender === 'developer',
      });
    } catch {
      /* Ignore an unreadable demo row without losing the other requests. */
    }
  }
  return saved.sort((a, b) => b.updated - a.updated);
}

function load() {
  try {
    return { saved: readDemo(), local: true };
  } catch {
    return { saved: [] as Thread[], local: false };
  }
}
export function useDemoInbox() {
  const [box, setBox] = useState(load);
  const [examples, setExamples] = useState(sampleThreads);
  useEffect(() => {
    function sync(event: Event) {
      if (
        event instanceof StorageEvent &&
        event.key &&
        !event.key.startsWith(prefix)
      )
        return;
      if (!box.local) return;
      const current = load();
      if (current.local) setBox(current);
    }
    window.addEventListener('storage', sync);
    window.addEventListener('pageshow', sync);
    window.addEventListener('focus', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('pageshow', sync);
      window.removeEventListener('focus', sync);
    };
  }, [box.local]);

  function save(thread: Thread) {
    if (thread.client !== 'Demo client') {
      setExamples(old => old.map(x => (x.id === thread.id ? thread : x)));
      return;
    }
    const { id, original, created, messages } = thread;
    if (messages.length > 100)
      throw Error('Start a new demo request to continue this conversation.');
    let local = box.local;
    let all = box.saved;
    if (local) {
      try {
        all = readDemo();
      } catch {
        local = false;
      }
    }
    const last = all.find(x => x.id === id);
    if (thread.revision !== (last ? last.revision + 1 : 0)) {
      setBox({ saved: all, local });
      throw Error(
        'This conversation changed in another tab. Open it in the inbox to see the latest reply.'
      );
    }
    if (local) {
      try {
        localStorage.setItem(
          prefix + id,
          JSON.stringify({
            id,
            original,
            created,
            messages,
            revision: thread.revision,
          })
        );
      } catch {
        local = false;
      }
    }
    setBox({ saved: [thread, ...all.filter(x => x.id !== id)], local });
  }
  function reset() {
    if (
      !window.confirm(
        'Clear demo requests and replies in this browser? Your signed-in projects will stay unchanged.'
      )
    )
      return;
    try {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith(prefix)) localStorage.removeItem(key);
      }
    } catch {
      /* Memory-only demo */
    }
    setExamples(sampleThreads());
    setBox(load());
  }
  return { saved: box.saved, local: box.local, examples, save, reset };
}
