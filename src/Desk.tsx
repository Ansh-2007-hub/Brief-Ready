import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { invitesClient } from '@appdeploy/client';
import { Icon, Modal } from './components/ui';
import Pip, { PipColors } from './components/Pip';
import { Brand, PaperScene } from './components/Studio';
import { CustomerList, RoleArt } from './Portals';
import BriefApp from './components/BriefApp';
import ScopeReview from './components/ScopeReview';
import { reviewScope } from './shared/scope';
import { needsAnswer } from './deskApi';
import { MAX_INPUT } from './shared/contract';
import {
  desk,
  demoRequest,
  friendly,
  status,
  type Thread,
  type Role,
  type Summary,
  type Delivery,
  type Page,
} from './deskApi';
import type { Draft } from './shared/draft';

interface Props {
  side: Role;
  demo: boolean;
  who: string;
  code: string;
  target: string;
  exitError: string;
  samples: Thread[];
  saveDemo: (thread: Thread) => void;
  localDemo: boolean;
  onLeave: () => void;
  onConsumed: () => void;
}
const sample =
  'I need a modern bakery website with a gallery and online ordering. Ready ASAP.';
function when(t: number) {
  return new Date(t).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}
function merge(items: Summary[], updates: Summary[]) {
  const result = new Map(items.map(item => [item.id, item]));
  for (const item of updates) {
    if ((result.get(item.id)?.revision ?? -1) <= item.revision)
      result.set(item.id, item);
  }
  return Array.from(result.values()).sort((a, b) => b.updated - a.updated);
}
function note(d: Delivery) {
  if (d === 'demo')
    return 'Questions sent. Exit demo and choose Customer demo to answer them.';
  if (d === 'accepted')
    return 'Questions posted in the client’s My requests. The email was accepted for delivery.';
  if (d === 'unavailable')
    return 'Questions posted in the client’s My requests. Email was unavailable. Your client can still reply in BriefReady.';
  return 'Saved to the conversation.';
}
function IntakeLink({ close }: { close: () => void }) {
  const [code, setCode] = useState('');
  const [feedback, setFeedback] = useState('');
  const [working, setWorking] = useState(false);
  const [link, setLink] = useState('');
  const field = useRef<HTMLInputElement>(null);
  async function create() {
    setWorking(true);
    setFeedback('');
    try {
      const { code } = await desk<{ code: string }>('link', {});
      setCode(code);
      setLink(invitesClient.buildJoinUrl(code, { path: '#/request' }));
    } catch (e) {
      setFeedback(friendly(e));
    } finally {
      setWorking(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setFeedback('Link copied.');
    } catch {
      field.current?.select();
      setFeedback('Select and copy the request link.');
    }
  }
  return (
    <Modal title="Invite a client" close={close}>
      <p>
        Share this link or code so requests arrive in your inbox. It works for
        seven days and gives no access to other projects.
      </p>
      {code && (
        <>
          <p>
            Developer code <strong className="intake-code">{code}</strong>
          </p>
          <label>
            Client request link
            <input
              className="field"
              ref={field}
              readOnly
              value={link}
              onFocus={e => e.target.select()}
            />
          </label>
        </>
      )}
      <p role="status">{feedback}</p>
      <div className="actions">
        {link ? (
          <button className="btn primary" onClick={copy}>
            Copy link
          </button>
        ) : (
          <button className="btn primary" onClick={create} disabled={working}>
            {working ? 'Creating…' : 'Create request link'}
          </button>
        )}
      </div>
    </Modal>
  );
}

export default function Desk({
  side,
  demo,
  who,
  code,
  target,
  exitError,
  samples,
  saveDemo,
  localDemo,
  onLeave,
  onConsumed,
}: Props) {
  const client = side === 'client';
  const [mode, setMode] = useState<
    'write' | 'sent' | 'inbox' | 'review' | 'list' | 'manual'
  >(
    client ? (target ? 'inbox' : 'write') : demo && !target ? 'manual' : 'inbox'
  );
  const demoList = () =>
    client ? samples.filter(t => t.client === 'Demo client') : samples;
  const [items, setItems] = useState<Summary[]>(
    demo ? merge([], demoList()) : []
  );
  const [after, setAfter] = useState<string>();
  const [selected, setSelected] = useState<Thread | null>(null);
  const [original, setOriginal] = useState('');
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const replyKey = selected ? selected.id + '/' + selected.revision : '';
  const reply = answerDrafts[replyKey] ?? '';
  function setReply(value: string) {
    if (replyKey) setAnswerDrafts(old => ({ ...old, [replyKey]: value }));
  }
  const [token, setToken] = useState(code);
  const [verified, setVerified] = useState(demo ? 'Demo developer' : '');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [receipt, setReceipt] = useState<Delivery>('saved');
  const [focusPending, setFocusPending] = useState('');
  const [problem, setProblem] = useState('');
  const [invite, setInvite] = useState(false);
  const [filter, setFilter] = useState('');
  const [bucket, setBucket] = useState<'all' | 'new' | 'waiting' | 'replies'>(
    'all'
  );
  const [collapsed, setCollapsed] = useState(false);

  const [prefs, setPrefs] = useState('auto');
  const [source, setSource] = useState('');
  const [writingUpdate, setWritingUpdate] = useState('');
  const scope = useMemo(
    () =>
      selected && !client
        ? reviewScope(selected)
        : { source: '', proposals: [] },
    [selected, client]
  );
  const drafts = useRef(new Map<string, Draft>());
  const action = useRef({ signature: '', id: '' });
  const seq = useRef(0);
  const checking = useRef(0);
  const listSeq = useRef(0);
  const saving = useRef(false);
  function stableId(signature: string) {
    if (signature !== action.current.signature)
      action.current = { signature, id: crypto.randomUUID() };
    return action.current.id;
  }
  function clear() {
    setProblem('');
    setFeedback('');
  }
  function switchPage(next: typeof mode) {
    clear();
    ++listSeq.current;
    if (next !== 'inbox') setFocusPending('');
    if (next === 'write') {
      setFilter('');
      setBucket('all');
      setCollapsed(false);
    }
    setMode(next);
    window.scrollTo(0, 0);
  }
  async function verify(input: string) {
    const ticket = ++checking.current;
    setProblem('');
    try {
      const result = await desk<{ developer: string }>('check', {
        code: input,
      });
      if (ticket === checking.current) setVerified(result.developer);
    } catch (e) {
      if (ticket === checking.current) setProblem(friendly(e));
    }
  }
  async function open(id: string, silent = false) {
    const t = ++seq.current;
    if (!silent) {
      ++listSeq.current;
      clear();
      setSelected(null);
      setLoading(true);
      setWritingUpdate('');
    }
    try {
      const result = demo
        ? demoList().find(s => s.id === id)
        : await desk<Thread>('open', { id, role: side });
      if (t !== seq.current || !result) return;
      setSelected(old =>
        old?.id === result.id && old.revision >= result.revision ? old : result
      );
      if (silent && result.revision !== selected?.revision) setFeedback('');
      setItems(old => merge(old, [result]));
    } catch (e) {
      if (t === seq.current) setProblem(friendly(e));
    } finally {
      if (t === seq.current) setLoading(false);
    }
  }
  async function refresh(next?: string, initial = false) {
    const ticket = ++listSeq.current;
    try {
      const list: Page = demo
        ? { items: demoList() }
        : await desk<Page>('list', { role: side, after: next });
      if (ticket !== listSeq.current) return;
      const entries = merge([], list.items);
      if (
        initial &&
        client &&
        !demo &&
        !code &&
        !target &&
        entries.length &&
        !document.querySelector<HTMLInputElement>('#developer-code')?.value &&
        !document.querySelector<HTMLTextAreaElement>('#client-request')?.value
      ) {
        setMode('list');
      }
      setItems(old => merge(old, entries));
      setAfter(list.after);
      if (initial) {
        const first = target || (!client ? entries[0]?.id : '');
        if (first) await open(first);
      } else if (!next && selected) {
        const recent = entries.find(item => item.id === selected.id);
        if (!recent || recent.revision > selected.revision)
          await open(selected.id, true);
      }
    } catch (e) {
      if (ticket === listSeq.current) setProblem(friendly(e));
    }
  }
  useEffect(() => {
    try {
      setPrefs(localStorage.getItem('briefready.pip') || 'auto');
    } catch {}
    if (code && !demo && client) void verify(code);
    void refresh(undefined, true);
    return () => {
      ++seq.current;
      ++checking.current;
      ++listSeq.current;
    };
  }, []);
  useEffect(() => {
    if (!demo) return;
    const incoming = merge([], demoList());
    setItems(incoming);
    if (!selected) return;
    const latest = samples.find(t => t.id === selected.id);
    if (!latest) {
      ++seq.current;
      setSelected(null);
      setAnswerDrafts({});
      drafts.current.clear();
      switchPage(client ? 'write' : 'manual');
    } else if (latest.revision > selected.revision && mode !== 'review') {
      setSelected(latest);
      setFeedback('');
    }
  }, [samples, mode]);
  useEffect(() => {
    if (demo || mode === 'review' || busy || loading || invite) return;
    const reload = () => {
      if (!document.hidden) void refresh();
    };
    const id = window.setInterval(reload, 15000);
    window.addEventListener('focus', reload);
    document.addEventListener('visibilitychange', reload);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', reload);
      document.removeEventListener('visibilitychange', reload);
    };
  }, [mode, selected, busy, loading, invite]);
  useEffect(() => {
    if (
      !focusPending ||
      mode !== 'inbox' ||
      selected?.id !== focusPending ||
      loading
    )
      return;
    const heading =
      document.getElementById('question-heading') ??
      document.getElementById('thread-heading');
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: 'start' });
    setFocusPending('');
  }, [focusPending, mode, selected, loading]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (saving.current) return;
    clear();
    if (!verified) {
      if (!token.trim())
        setProblem('Enter the code supplied by your developer.');
      else await verify(token);
      return;
    }
    if (!original.trim()) {
      setProblem('Write a request first.');
      return;
    }
    const id = stableId(JSON.stringify(['intake', token, original]));
    setBusy(true);
    saving.current = true;
    try {
      const t: Thread & { delivery?: Delivery } = demo
        ? demoRequest(id, original.trim())
        : await desk<Thread & { delivery: Delivery }>('submit', {
            id,
            original,
            code: token.trim(),
          });
      setReceipt(demo ? 'demo' : (t.delivery ?? 'saved'));
      if (demo) saveDemo(t);
      ++seq.current;
      setLoading(false);
      setSelected(t);
      setItems(old => merge(old, [t]));
      setOriginal('');
      action.current.signature = '';
      if (!demo) onConsumed();
      switchPage('sent');
    } catch (e) {
      setProblem(friendly(e));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  async function decideScope(entryId: string, decision: 'accept' | 'keep') {
    if (client || !selected || saving.current) return;
    saving.current = true;
    setBusy(true);
    clear();
    try {
      let next: Thread;
      if (demo) {
        next = {
          ...selected,
          revision: selected.revision + 1,
          messages: selected.messages.map(m =>
            m.id === entryId ? { ...m, decision } : m
          ),
        };
        saveDemo(next);
      } else {
        next = await desk<Thread>('scope', {
          id: selected.id,
          entryId,
          decision,
          revision: selected.revision,
        });
      }
      ++seq.current;
      setSelected(next);
      setItems(old => merge(old, [next]));
      setFeedback(
        decision === 'accept'
          ? 'Changes accepted. Select Analyse request to see the updated brief.'
          : 'Original scope kept. Other answers still count.'
      );
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  async function postMessage(text: string, update = false) {
    if (!selected || !text.trim() || saving.current) return;
    const entryId = stableId(
      JSON.stringify([side, selected.id, selected.revision, text])
    );
    const payload = {
      id: selected.id,
      role: side,
      revision: selected.revision,
      text: text.trim(),
      entryId,
      ...(update ? { update: true } : {}),
    };
    saving.current = true;
    setBusy(true);
    try {
      let thread: Thread, delivery: Delivery;
      if (demo) {
        const at = Date.now();
        const message = {
          sender: side,
          text: text.trim(),
          at,
          id: entryId,
          ...(update ? { update: true } : {}),
        };
        thread = {
          ...selected,
          updated: at,
          revision: selected.revision + 1,
          waiting: side === 'developer',
          messages: [...selected.messages, message],
        };
        saveDemo(thread);
        delivery = 'demo';
      } else {
        const result = await desk<{ thread: Thread; delivery: Delivery }>(
          'message',
          payload
        );
        thread = result.thread;
        delivery = result.delivery;
      }
      ++seq.current;
      setSelected(thread);
      setItems(old => merge(old, [thread]));
      setReply('');
      setWritingUpdate('');
      action.current.signature = '';
      switchPage('inbox');
      setFeedback(
        client
          ? (update
              ? 'Your update is in the developer’s inbox.'
              : 'Your answer is in the developer’s inbox.') +
              (delivery === 'accepted'
                ? ' Email accepted for delivery.'
                : delivery === 'unavailable'
                  ? ' Email was unavailable. No need to resend.'
                  : '')
          : note(delivery)
      );
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  const updatedText = scope.source;
  const canInclude = updatedText.length <= MAX_INPUT;
  const activeQuestion =
    client && selected && needsAnswer(selected)
      ? selected.messages[selected.messages.length - 1]
      : undefined;
  const earlier = activeQuestion
    ? selected!.messages.slice(0, -1)
    : (selected?.messages ?? []);
  const outstanding = items.filter(r => client && needsAnswer(r));
  const waiting = outstanding.find(
    r => mode !== 'inbox' || r.id !== selected?.id
  );
  function answer(id: string) {
    setFilter('');
    setBucket('all');
    setFocusPending(id);
    switchPage('inbox');
    void open(id);
  }
  const matching = items.filter(r =>
    [r.title, r.client, r.developer]
      .join(' ')
      .toLowerCase()
      .includes(filter.toLowerCase())
  );
  const groups = [
    { id: 'all', label: 'All', rows: matching },
    {
      id: 'new',
      label: 'New',
      rows: matching.filter(item => !item.revision),
    },
    {
      id: 'waiting',
      label: 'Waiting',
      rows: matching.filter(item => needsAnswer(item)),
    },
    {
      id: 'replies',
      label: 'Replied',
      rows: matching.filter(item => item.revision > 0 && !needsAnswer(item)),
    },
  ] as const;
  const filtered = groups.find(group => group.id === bucket)?.rows ?? matching;
  const incoming =
    demo && !client ? samples.find(x => x.client === 'Demo client') : undefined;
  function goInbox() {
    switchPage('inbox');
    if (incoming && mode === 'manual') {
      setFilter('');
      setBucket('all');
      setCollapsed(false);
      void open(incoming.id);
    } else if (!selected && items.length) void open(items[0].id);
    else void refresh();
  }
  const badge = (
    <span className={'portal-badge ' + side}>
      {client ? 'Customer' : 'Developer'}
      {demo ? ' demo' : ''}
    </span>
  );
  if (!client && mode === 'manual')
    return (
      <BriefApp
        onBack={goInbox}
        homeActions={
          <>
            <span className="manual-badge">{badge}</span>
            <nav aria-label="Developer workspace">
              <button type="button" className="btn small" onClick={goInbox}>
                <Icon name="mail" />
                Inbox
              </button>
              <button
                type="button"
                className="btn ghost small"
                onClick={onLeave}
              >
                {demo ? 'Exit demo' : 'Sign out'}
              </button>
            </nav>
          </>
        }
        homeNote={
          incoming ? (
            <div className="incoming-demo" role="status">
              <span>
                <strong>Demo request</strong> {incoming.title}
              </span>
              <button className="btn small primary" onClick={goInbox}>
                Open request <Icon name="arrow" />
              </button>
            </div>
          ) : exitError ? (
            <p role="alert" className="error">
              {exitError}
            </p>
          ) : undefined
        }
      />
    );
  if (!client && mode === 'review' && selected) {
    const prior = drafts.current.get(selected.id);
    return (
      <BriefApp
        context={{
          original: source,
          client: selected.client,
          waiting: needsAnswer(selected),
          demo,
          onSend: postMessage,
          onPolish: demo
            ? undefined
            : async text =>
                (
                  await desk<{ text: string }>('polish', {
                    id: selected.id,
                    text,
                  })
                ).text,
        }}
        previous={prior?.baseline.original === source ? prior : undefined}
        carry={prior}
        remember={d => drafts.current.set(selected.id, d)}
        onBack={() => {
          switchPage('inbox');
          void refresh();
        }}
      />
    );
  }
  return (
    <div
      className={
        'application portal ' +
        (client ? 'customer-portal' : 'developer-portal')
      }
      data-pip={prefs}
    >
      <PipColors />
      <header className="topbar desk-header">
        <div className="desk-brand">
          <Brand />
          {badge}
          {!client && mode === 'inbox' && (
            <button
              className="btn small ghost panel-switch"
              type="button"
              aria-label={collapsed ? 'Show requests' : 'Hide requests'}
              title={collapsed ? 'Show requests' : 'Hide requests'}
              aria-expanded={!collapsed}
              aria-controls="requests"
              onClick={() => setCollapsed(v => !v)}
            >
              <Icon name="panel" />
              <span>{collapsed ? 'Show requests' : 'Hide requests'}</span>
            </button>
          )}
        </div>
        <nav aria-label="Account">
          {!demo && <span className="who">{who}</span>}
          {client ? (
            mode !== 'list' && (
              <button
                type="button"
                className="btn small customer-history"
                disabled={busy}
                onClick={() => {
                  switchPage('list');
                  void refresh();
                }}
              >
                <Icon name="folder" />
                My requests
              </button>
            )
          ) : (
            <button
              type="button"
              className="btn small"
              disabled={busy}
              onClick={() => switchPage('manual')}
            >
              <Icon name="plus" />
              New brief
            </button>
          )}
          <button className="btn ghost small" disabled={busy} onClick={onLeave}>
            {demo ? 'Exit demo' : 'Sign out'}
          </button>
        </nav>
      </header>
      {demo && (
        <p className="demo-strip">
          <strong>Demo</strong>{' '}
          {localDemo
            ? 'Use sample details. Requests stay in this browser for 24 hours.'
            : 'Storage unavailable. Keep this tab open.'}{' '}
          No email is sent.
        </p>
      )}
      {exitError && (
        <p className="error" role="alert">
          {exitError}
        </p>
      )}
      {waiting && mode !== 'list' && !(mode === 'inbox' && activeQuestion) && (
        <section className="question-alert" aria-label="Pending questions">
          <div role="status">
            <strong>{waiting.developer} has questions for you</strong>
            <p>{waiting.title}</p>
          </div>
          <button
            className="btn primary"
            disabled={busy || loading}
            onClick={() => answer(waiting.id)}
          >
            Answer questions <Icon name="arrow" />
          </button>
        </section>
      )}
      {client && mode === 'list' ? (
        <>
          {problem && (
            <p className="error" role="alert">
              {problem}
            </p>
          )}
          <CustomerList
            items={items}
            refresh={() => {
              clear();
              void refresh();
            }}
            create={() => switchPage('write')}
            choose={answer}
            date={when}
            more={after ? () => void refresh(after) : undefined}
          />
        </>
      ) : client && mode === 'write' ? (
        <main className="intake">
          <div className="intake-title">
            <div>
              <p className="eyebrow accent">New request</p>
              <h1>
                Tell us about <em>your project.</em>
              </h1>
              <p className="lede">
                {demo
                  ? 'Describe the project. Your developer can ask follow-up questions here.'
                  : 'A few sentences are enough. Your developer can ask for details here or by email.'}
              </p>
            </div>
            <PaperScene />
          </div>
          <form onSubmit={submit}>
            {!demo && !verified ? (
              <div className="route-picker">
                <label htmlFor="developer-code">Developer code</label>
                <div>
                  <input
                    id="developer-code"
                    className="field"
                    value={token}
                    maxLength={200}
                    placeholder="Enter the code your developer shared"
                    onChange={e => {
                      ++checking.current;
                      setToken(e.target.value);
                      setVerified('');
                      clear();
                    }}
                  />
                  <button
                    type="button"
                    className="btn"
                    disabled={!token.trim()}
                    onClick={() => void verify(token)}
                  >
                    Check code
                  </button>
                </div>
                <p className="help">
                  You can also open your developer’s request link to fill this
                  in.
                </p>
              </div>
            ) : (
              <div className="to-row">
                <span>
                  To <strong>{verified}</strong>
                </span>
                {!demo && (
                  <button
                    className="btn small ghost"
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setVerified('');
                      setToken('');
                      onConsumed();
                    }}
                  >
                    Change
                  </button>
                )}
              </div>
            )}
            <div className="composer">
              <div className="composer-head">
                <label htmlFor="client-request">
                  <Icon name="chat" />
                  Project request
                </label>
                <span className="count">
                  {original.length} / {MAX_INPUT}
                </span>
              </div>
              <textarea
                id="client-request"
                rows={6}
                value={original}
                maxLength={MAX_INPUT}
                readOnly={busy}
                onChange={e => setOriginal(e.target.value)}
                placeholder="I need a website for my bakery with a gallery and online ordering…"
              />
              <div className="composer-foot">
                {demo ? (
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => setOriginal(sample)}
                  >
                    Try an example
                  </button>
                ) : (
                  <span className="help">
                    Your developer receives this in their inbox and by email.
                  </span>
                )}
                <button
                  className="btn primary"
                  disabled={busy || !verified}
                  type="submit"
                >
                  {busy ? 'Sending…' : 'Send request'}
                  <Icon name="arrow" />
                </button>
              </div>
            </div>
            {problem && (
              <p role="alert" className="error">
                {problem}
              </p>
            )}
          </form>
        </main>
      ) : client && mode === 'sent' && selected ? (
        <main className="sent-screen">
          <Pip pose="celebrate" />
          <p className="eyebrow accent">To {selected.developer}</p>
          <h1>
            Your request has been <em>sent.</em>
          </h1>
          <p className="lede">
            {activeQuestion
              ? 'Your developer has already replied.'
              : demo
                ? 'It’s in the developer inbox. Choose Back to login, then Developer demo to review it.'
                : selected.developer + ' can follow up here or by email.'}
          </p>
          {receipt !== 'demo' && (
            <p className="help" role="status">
              {receipt === 'accepted'
                ? 'Saved in the developer’s inbox. Email accepted for delivery.'
                : receipt === 'unavailable'
                  ? 'Saved in the developer’s inbox. Email was unavailable. No need to resend.'
                  : 'Already saved in the developer’s inbox.'}
            </p>
          )}
          {problem && (
            <p className="error" role="alert">
              {problem}
            </p>
          )}
          <div className="actions">
            <button
              className={demo || waiting ? 'btn' : 'btn primary'}
              onClick={() => {
                switchPage('inbox');
                void open(selected.id, true);
              }}
            >
              View request
            </button>
            <button
              className={demo ? 'btn primary' : 'btn ghost'}
              onClick={onLeave}
            >
              Back to login
            </button>
          </div>
        </main>
      ) : (
        <main
          className={
            client
              ? 'customer-view'
              : collapsed
                ? 'desk-layout folded'
                : 'desk-layout'
          }
        >
          {!client && (
            <aside
              id="requests"
              hidden={collapsed}
              className="thread-list"
              aria-label="Request list"
            >
              <div className="desk-line">
                <h1>Inbox</h1>
                <button
                  className="btn ghost small"
                  disabled={busy}
                  onClick={() => {
                    clear();
                    void refresh();
                  }}
                >
                  <Icon name="refresh" />
                  Refresh
                </button>
              </div>
              {!demo && (
                <button
                  className="btn small invite-btn"
                  onClick={() => setInvite(true)}
                >
                  <Icon name="plus" />
                  Invite a client
                </button>
              )}
              <div className="search-box">
                <Icon name="search" />
                <input
                  type="search"
                  aria-label="Search requests"
                  className="field"
                  placeholder="Search requests"
                  value={filter}
                  onChange={e => setFilter(e.target.value)}
                />
              </div>
              <div
                className="request-filters"
                role="group"
                aria-label="Filter loaded requests"
              >
                {groups.map(group => (
                  <button
                    type="button"
                    key={group.id}
                    aria-pressed={bucket === group.id}
                    onClick={() => setBucket(group.id)}
                  >
                    {group.label}
                    <span>{group.rows.length}</span>
                  </button>
                ))}
              </div>
              <div className="threads">
                {filtered.map(item => (
                  <button
                    className="thread"
                    type="button"
                    key={item.id}
                    disabled={busy}
                    aria-current={selected?.id === item.id ? 'true' : undefined}
                    onClick={() => void open(item.id)}
                  >
                    <span>
                      <strong>
                        <span className="thread-avatar" aria-hidden="true">
                          {item.client.trim().slice(0, 1).toUpperCase()}
                        </span>
                        {item.client}
                      </strong>
                      <time>{when(item.updated)}</time>
                    </span>
                    <span>{item.title}</span>
                    <small
                      className="thread-state"
                      data-state={
                        !item.revision
                          ? 'new'
                          : needsAnswer(item)
                            ? 'pending'
                            : 'replied'
                      }
                    >
                      {status(item, side)}
                    </small>
                  </button>
                ))}
                {!filtered.length && (
                  <p className="help">
                    {filter || bucket !== 'all'
                      ? 'No matching requests.'
                      : 'No requests yet.'}
                    {(filter || bucket !== 'all') && (
                      <button
                        type="button"
                        className="btn small ghost"
                        onClick={() => {
                          setFilter('');
                          setBucket('all');
                        }}
                      >
                        Clear filters
                      </button>
                    )}
                  </p>
                )}
                {after && (
                  <button
                    className="btn small"
                    onClick={() => void refresh(after)}
                  >
                    Load more
                  </button>
                )}
              </div>
            </aside>
          )}
          <section className="thread-pane" aria-label="Conversation">
            {client && (
              <div className="detail-nav">
                <button
                  type="button"
                  className="btn ghost small"
                  disabled={busy}
                  onClick={() => {
                    clear();
                    void refresh();
                  }}
                >
                  <Icon name="refresh" />
                  Refresh
                </button>
                <button
                  disabled={busy}
                  className="btn small"
                  type="button"
                  onClick={() => switchPage('write')}
                >
                  <Icon name="plus" />
                  New request
                </button>
              </div>
            )}
            {problem && (
              <p className="error" role="alert">
                {problem}
              </p>
            )}
            {feedback && (
              <p role="status" className="delivery">
                {feedback}
              </p>
            )}
            {loading ? (
              <p role="status">Opening request…</p>
            ) : selected ? (
              <article>
                <div className="desk-line">
                  <p
                    className="eyebrow accent thread-state"
                    data-state={
                      !selected.revision
                        ? 'new'
                        : needsAnswer(selected)
                          ? 'pending'
                          : 'replied'
                    }
                  >
                    {status(selected, side)}
                  </p>
                  <time>{when(selected.created)}</time>
                </div>
                <h2 id="thread-heading" tabIndex={-1}>
                  {activeQuestion
                    ? selected.developer + ' asked for a few details'
                    : client
                      ? 'Request to ' + selected.developer
                      : 'Request from ' + selected.client}
                </h2>
                {!client && (
                  <p className="thread-hint">
                    {!selected.revision
                      ? 'Review the request, then ask your client for any missing details.'
                      : needsAnswer(selected)
                        ? 'Questions sent. The customer’s answers will appear here.'
                        : scope.proposals.some(p => !p.entry.decision)
                          ? 'Check the suggested additions before updating the brief.'
                          : 'Client answers are included in the next analysis.'}
                  </p>
                )}
                {activeQuestion ? (
                  <>
                    <details className="request-source">
                      <summary>View original request</summary>
                      <p className="letter">{selected.original}</p>
                    </details>
                    <section
                      className="message-entry active-question"
                      aria-labelledby="question-heading"
                    >
                      <div className="desk-line">
                        <h3 id="question-heading" tabIndex={-1}>
                          Questions for you
                        </h3>
                        <time>{when(activeQuestion.at)}</time>
                      </div>
                      <p>{activeQuestion.text}</p>
                    </section>
                  </>
                ) : (
                  <div className="request-letter">
                    <h3>
                      <Icon name="mail" />
                      Original request
                    </h3>
                    <p className="letter">{selected.original}</p>
                  </div>
                )}
                {!client && (
                  <>
                    {scope.proposals.map(change => (
                      <ScopeReview
                        key={change.entry.id}
                        proposal={change}
                        demo={demo}
                        disabled={busy}
                        hasQuestion={needsAnswer(selected)}
                        onDecide={decision =>
                          decideScope(change.entry.id, decision)
                        }
                        onSend={text => postMessage(text)}
                      />
                    ))}
                    <div className="analyse-actions">
                      {!canInclude && (
                        <p className="help">
                          The combined text exceeds 8,000 characters. Only the
                          original request will be analysed.
                        </p>
                      )}
                      <button
                        className="btn primary"
                        disabled={busy}
                        onClick={() => {
                          setSource(
                            canInclude ? updatedText : selected.original
                          );
                          switchPage('review');
                        }}
                      >
                        Analyse request <Icon name="arrow" />
                      </button>
                      <span className="help">
                        Export your brief to keep a copy.
                      </span>
                    </div>
                  </>
                )}
                {activeQuestion || (client && writingUpdate === selected.id) ? (
                  <form
                    className="answer"
                    onSubmit={e => {
                      e.preventDefault();
                      clear();
                      void postMessage(reply, !activeQuestion).catch(e =>
                        setProblem(friendly(e))
                      );
                    }}
                  >
                    <label htmlFor="answers">
                      {activeQuestion ? 'Your answers' : 'Project update'}
                    </label>
                    <textarea
                      className="field"
                      id="answers"
                      placeholder={
                        activeQuestion
                          ? 'Reply to the questions above…'
                          : 'Describe what has changed since your first request…'
                      }
                      rows={5}
                      value={reply}
                      readOnly={busy}
                      maxLength={5000}
                      onChange={e => setReply(e.target.value)}
                    />
                    <button
                      className="btn primary"
                      type="submit"
                      disabled={busy || !reply.trim()}
                    >
                      {busy
                        ? 'Sending…'
                        : activeQuestion
                          ? 'Send answers'
                          : 'Send update'}
                      <Icon name="arrow" />
                    </button>
                    {demo && !reply && (
                      <button
                        className="btn small ghost"
                        type="button"
                        onClick={() =>
                          setReply(
                            'Can you also add online payments, delivery tracking and a mobile app?'
                          )
                        }
                      >
                        Try a scope change
                      </button>
                    )}
                    {!activeQuestion && (
                      <button
                        className="btn ghost small"
                        type="button"
                        disabled={busy}
                        onClick={() => setWritingUpdate('')}
                      >
                        Cancel
                      </button>
                    )}
                  </form>
                ) : (
                  client && (
                    <div className="project-update">
                      <button
                        className="btn small"
                        type="button"
                        disabled={busy}
                        onClick={() => setWritingUpdate(selected.id)}
                      >
                        Send an update <Icon name="arrow" />
                      </button>
                      <p className="help">
                        {demo
                          ? 'Questions will appear here in the demo.'
                          : 'Any new questions will appear here and go to your email.'}
                      </p>
                    </div>
                  )
                )}
                {earlier.length > 0 && (
                  <section className="conversation">
                    <h3>
                      {activeQuestion ? 'Earlier messages' : 'Conversation'}
                    </h3>
                    {earlier.map(m => (
                      <div className="message-entry" key={m.id}>
                        <div className="desk-line">
                          <strong>
                            {m.sender === side
                              ? 'You'
                              : m.sender === 'developer'
                                ? selected.developer
                                : selected.client}
                          </strong>
                          <time>{when(m.at)}</time>
                        </div>
                        <p>{m.text}</p>
                      </div>
                    ))}
                  </section>
                )}
              </article>
            ) : (
              <div className="empty-inbox">
                <RoleArt side={side} />
                <h2>
                  {items.length ? 'Select a request' : 'Your inbox is ready'}
                </h2>
                <p>
                  {items.length
                    ? 'Choose a request to open the conversation.'
                    : client
                      ? 'Send a project request to get started.'
                      : 'Invite your first client to send a project to this inbox.'}
                </p>
                {!client && !demo && !items.length && (
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => setInvite(true)}
                  >
                    Create an invitation <Icon name="arrow" />
                  </button>
                )}
              </div>
            )}
          </section>
        </main>
      )}
      {!client && !demo && invite && (
        <IntakeLink close={() => setInvite(false)} />
      )}
    </div>
  );
}
