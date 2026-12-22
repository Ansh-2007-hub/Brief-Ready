'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { MAX_INPUT, ReviewSchema } from '../shared/contract';
import {
  addItem,
  checkItem,
  createDraft,
  editItem,
  editTitle,
  formatBrief,
  removeItem,
  rows,
} from '../shared/draft';
import type { Draft, Section } from '../shared/draft';
import { post, explain, Icon, Modal } from './ui';
import type { ReviewContext } from '../deskApi';
import { ExportBrief, Message } from './ExportTools';
import Pip, { PipColors, type Preference } from './Pip';
import ReviewInsights from './ReviewInsights';

import { carryEdits } from '../shared/carryEdits';
import { Brand, Studio } from './Studio';

function ReviewSteps({ current }: { current: number }) {
  return (
    <ol className="review-steps" aria-label="Brief progress">
      {['Request', 'Analysis', 'Brief'].map((label, index) => (
        <li key={label} aria-current={index === current ? 'step' : undefined}>
          <span aria-hidden="true">0{index + 1}</span> {label}
        </li>
      ))}
    </ol>
  );
}

function Analysing({ onCancel }: { onCancel: () => void }) {
  const [message, setMessage] = useState(
    'Separating confirmed work from open questions.'
  );
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
    const wording = window.setTimeout(() => {
      setMessage('Checking for vague wording and missing decisions.');
    }, 2800);
    const waiting = window.setTimeout(() => {
      setMessage(
        'Still waiting for your brief. You can cancel and keep your message.'
      );
    }, 8500);
    return () => {
      window.clearTimeout(wording);
      window.clearTimeout(waiting);
    };
  }, []);

  return (
    <main className="analysis-screen" aria-labelledby="analysis-title">
      <div className="thinking-art" aria-hidden="true">
        <Pip pose="think" />
        <span className="thinking-dots">
          <i />
          <i />
          <i />
        </span>
      </div>
      <h1 ref={title} id="analysis-title" tabIndex={-1}>
        Analysing your <em>request…</em>
      </h1>
      <p className="lede" role="status" aria-atomic="true">
        {message}
      </p>
      <button className="btn ghost" type="button" onClick={onCancel}>
        Cancel review
      </button>
    </main>
  );
}

type AddKind =
  | 'confirmed'
  | 'unclear'
  | 'missing'
  | 'deliverables'
  | 'questions'
  | 'excluded'
  | 'future';

type Span = { start: number; end: number; tone: 'open' | 'selected' };

function SourceText({ text, spans }: { text: string; spans: Span[] }) {
  const markRef = useRef<HTMLElement>(null);
  const selectedStart = spans.find(s => s.tone === 'selected')?.start;
  useEffect(() => {
    if (selectedStart === undefined) return;
    const reduce = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const mark = markRef.current;
    const panel = mark?.closest('aside');
    if (mark && panel)
      panel.scrollTo({
        top: Math.max(0, mark.offsetTop - panel.clientHeight * 0.35),
        behavior: reduce ? 'auto' : 'smooth',
      });
  }, [selectedStart]);
  const cuts = [
    ...new Set([0, text.length, ...spans.flatMap(s => [s.start, s.end])]),
  ].sort((a, b) => a - b);
  return (
    <p className="source-text">
      {cuts.slice(0, -1).map((from, i) => {
        const to = cuts[i + 1];
        const hit = spans.find(s => s.start <= from && to <= s.end);
        const chunk = text.slice(from, to);
        if (hit?.tone === 'selected')
          return (
            <mark key={i} className="selected" ref={markRef}>
              {chunk}
            </mark>
          );
        if (hit?.tone === 'open')
          return (
            <mark key={i} className="open">
              {chunk}
            </mark>
          );
        return <span key={i}>{chunk}</span>;
      })}
    </p>
  );
}

const labels: Record<Section, string> = {
  confirmed: 'requirement',
  unclear: 'unclear wording',
  missing: 'decision',
  boundaries: 'scope limit',
  deliverables: 'deliverable',
  questions: 'question',
};

type Access = {
  homeActions?: ReactNode;
  homeNote?: ReactNode;
  context?: ReviewContext;
  onBack: () => void;
  previous?: Draft;
  carry?: Draft;
  remember?: (draft: Draft) => void;
};
export default function BriefApp({
  homeActions,
  homeNote,
  context,
  onBack,
  previous,
  carry,
  remember,
}: Access) {
  const [input, setInput] = useState(context?.original ?? '');
  const [busy, setBusy] = useState(false);
  const [starting, setStarting] = useState(!!context && !previous);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [draft, setDraft] = useState<Draft | null>(previous ?? null);
  const [history, setHistory] = useState<Draft[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [value, setValue] = useState('');
  type Popup = 'message' | 'export' | 'pip' | 'copy' | 'row' | 'add' | 'title';
  const [modal, setModal] = useState<Popup | null>(null);
  const [checklistOpen, setChecklistOpen] = useState(
    () => window.matchMedia('(min-width:861px)').matches
  );
  useEffect(() => {
    const media = window.matchMedia('(min-width:861px)');
    const update = () => setChecklistOpen(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const [preference, setPreference] = useState<Preference>('auto');
  const [workspaceId, setWorkspaceId] = useState(0);
  useEffect(() => {
    try {
      const prev = localStorage.getItem('briefready.pip');
      if (prev === 'still' || prev === 'hide') setPreference(prev);
    } catch {}
  }, []);
  function choosePip(value: Preference) {
    setPreference(value);
    try {
      localStorage.setItem('briefready.pip', value);
    } catch {}
  }
  useEffect(() => () => controllerRef.current?.abort(), []);
  useEffect(() => {
    if (!context || previous) return;
    const frame = window.requestAnimationFrame(() => {
      setStarting(false);
      void reviewBrief();
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    if (draft) remember?.(draft);
  }, [draft, remember]);
  const unsaved = !!(draft || input.trim());
  useEffect(() => {
    if (!unsaved) return;
    const leave = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener('beforeunload', leave);
    return () => window.removeEventListener('beforeunload', leave);
  }, [unsaved]);
  const [manualText, setManualText] = useState<string | null>(null);
  const [addKind, setAddKind] = useState<AddKind>('confirmed');
  const [addText, setAddText] = useState('');

  const returnToRequest = useRef(false);
  const [celebrate, setCelebrate] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const workspaceRef = useRef<HTMLElement>(null);
  const overLimit = input.length > MAX_INPUT;

  useEffect(() => {
    if (!busy && returnToRequest.current) {
      returnToRequest.current = false;
      document.getElementById('request')?.focus();
    }
  }, [busy]);

  useEffect(() => {
    if (!celebrate) return;
    const id = window.setTimeout(() => setCelebrate(false), 1200);
    return () => window.clearTimeout(id);
  }, [celebrate]);

  const items = useMemo(() => (draft ? rows(draft) : []), [draft]);
  const pick = (section: Section) => items.filter(r => r.section === section);

  const unclear = pick('unclear');

  const deliverables = pick('deliverables');
  const selected = items.find(r => r.id === selectedId);
  const sourceSpans: Span[] = [
    ...(selected?.evidence
      ? [
          {
            start: selected.evidence.start,
            end: selected.evidence.end,
            tone: 'selected' as const,
          },
        ]
      : []),
    ...unclear.flatMap(r =>
      r.evidence
        ? [
            {
              start: r.evidence.start,
              end: r.evidence.end,
              tone: 'open' as const,
            },
          ]
        : []
    ),
  ];

  function applyChange(change: (d: Draft) => Draft, message: string): boolean {
    if (!draft) return false;
    try {
      const next = change(draft);
      setHistory(h => [...h, draft].slice(-50));
      setDraft(next);
      setError(null);
      setNotice(message);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That change was not saved.');
      return false;
    }
  }

  function undo() {
    const previous = history[history.length - 1];
    if (!previous) return;
    setHistory(h => h.slice(0, -1));
    setDraft(previous);
    setNotice('Undid the last change.');
  }

  async function reviewBrief() {
    if (busy || controllerRef.current) return;
    if (!input.trim()) {
      setError('Paste or type the client request first.');
      return;
    }
    if (overLimit) {
      setError(
        `The request is ${input.length - MAX_INPUT} characters over the limit. Shorten it and try again.`
      );
      return;
    }
    const controller = new AbortController();
    controllerRef.current = controller;
    const startedAt = performance.now();
    setBusy(true);
    setError(null);
    setNotice('');
    try {
      const review = ReviewSchema.parse(
        await post(
          'review',
          { request: input, mode: 'rules' },
          controller.signal
        )
      );
      if (controller.signal.aborted) return;
      const next = carryEdits(createDraft(review), carry);
      // Let the transition read as a single beat on very fast connections.
      // The review starts immediately. Slower responses open as soon as they arrive.
      const remaining = 1800 - (performance.now() - startedAt);
      if (remaining > 0) {
        await new Promise<void>(resolve => {
          const timer = window.setTimeout(resolve, remaining);
          controller.signal.addEventListener(
            'abort',
            () => {
              window.clearTimeout(timer);
              resolve();
            },
            { once: true }
          );
        });
      }
      if (controller.signal.aborted) return;
      loadDraft(next);
      setNotice(
        `Brief ready. ${review.confirmed.length} confirmed, ${review.unclear.length} unclear, ${review.missing.length} missing decisions.`
      );
    } catch (e) {
      if (controller.signal.aborted) return;
      returnToRequest.current = true;
      setError(explain(e));
      setNotice('');
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        setBusy(false);
      }
    }
  }

  async function pasteText() {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setError('Your clipboard has no text to paste.');
        return;
      }
      const box = document.querySelector<HTMLTextAreaElement>('#request');
      if (!box) return;
      if (
        box.value.trim() &&
        box.value !== text &&
        !window.confirm(
          'Replace your request with the text from your clipboard?'
        )
      )
        return;
      setInput(text);
      box.focus();
      setError(null);
      setNotice('Pasted from clipboard.');
    } catch {
      setError(
        'The browser blocked clipboard access. Click the box and press Ctrl or Cmd + V.'
      );
    }
  }

  async function copy() {
    if (!draft) return;
    const text = formatBrief(draft);
    if (!text) {
      setNotice('There are no client questions to copy yet.');
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setManualText(null);
      setNotice('Brief copied.');
      setCelebrate(true);
    } catch {
      setManualText(text);
      setModal('copy');
      setNotice('Clipboard blocked. Select the text below to copy it.');
    }
  }

  function focusRow(id: string) {
    const row = items.find(item => item.id === id);
    if (!row) return;
    setSelectedId(id);
    setValue(row.text);
    setError(null);
    setModal('row');
  }
  function saveEdit(e: FormEvent) {
    e.preventDefault();
    if (!draft || !value.trim()) return;
    if (modal === 'title') {
      if (
        value.trim() === draft.title ||
        applyChange(d => editTitle(d, value.trim()), 'Title updated.')
      )
        close();
    } else if (
      selected &&
      (value.trim() === selected.text ||
        applyChange(d => editItem(d, selected.id, value), 'Saved your edit.'))
    )
      close();
  }
  function addEntry(e: FormEvent) {
    e.preventDefault();
    const text = addText.trim();
    if (!text) return;
    const boundary =
      addKind === 'excluded'
        ? 'excluded'
        : addKind === 'future'
          ? 'future'
          : undefined;
    const section: Section =
      addKind === 'excluded' || addKind === 'future' ? 'boundaries' : addKind;
    if (
      applyChange(d => addItem(d, section, text, boundary), 'Added by you.')
    ) {
      setAddText('');
      close();
    }
  }
  function loadDraft(next: Draft | null) {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setInput(next?.baseline.original ?? '');
    setDraft(next);

    setHistory([]);
    setChecklistOpen(window.matchMedia('(min-width:861px)').matches);
    setSelectedId(null);
    setAddText('');
    setAddKind('confirmed');
    setManualText(null);
    setNotice('');
    setCelebrate(false);
    setError(null);
    setBusy(false);

    setWorkspaceId(n => n + 1);
    setModal(null);
    window.requestAnimationFrame(() => {
      window.scrollTo(0, 0);
      if (next) workspaceRef.current?.focus({ preventScroll: true });
    });
  }
  function mayDiscard() {
    return (
      !unsaved ||
      window.confirm('Leave this brief and discard unsaved changes?')
    );
  }
  function startNew() {
    if (!mayDiscard()) return;
    loadDraft(null);
  }
  function cancelReview() {
    controllerRef.current?.abort();
    controllerRef.current = null;
    if (context) {
      onBack();
      return;
    }
    returnToRequest.current = true;
    setBusy(false);
    setNotice('Review cancelled. Your request is still here.');
  }
  const close = () => {
    setSelectedId(null);
    setModal(null);
    setError(null);
  };
  const home = !!homeActions && !busy && !starting && !draft && !context;
  return (
    <div className="application" data-pip={preference}>
      <PipColors />
      <p className="sr-only" role="status" aria-live="polite">
        {notice}
      </p>
      {home ? (
        <header className="topbar review-entry">
          <Brand />
          {homeActions}
        </header>
      ) : (
        <header className={draft ? 'topbar result-bar' : 'topbar'}>
          <Brand />
          <ReviewSteps current={busy || starting ? 1 : draft ? 2 : 0} />
          <nav aria-label="Workspace">
            {!busy && !starting && (
              <button
                type="button"
                className="btn ghost small"
                onClick={() => {
                  if (context || mayDiscard()) onBack();
                }}
              >
                {context ? 'Back to inbox' : 'Inbox'}
              </button>
            )}
            {draft && !context && (
              <button
                className="btn ghost new-btn"
                type="button"
                onClick={startNew}
              >
                <Icon name="plus" />
                New brief
              </button>
            )}
            {!busy && (
              <button
                className="btn ghost pip-btn"
                type="button"
                onClick={() => setModal('pip')}
                aria-label="Pip settings"
                title="Pip settings"
              >
                <Icon name="pip" />
                <span>Pip</span>
              </button>
            )}
          </nav>
        </header>
      )}
      {busy || starting ? (
        <Analysing onCancel={cancelReview} />
      ) : !draft && context ? (
        <main className="new-screen">
          <h1>Review interrupted</h1>
          <p className="error" role="alert">
            {error}
          </p>
          <p className="letter">{context.original}</p>
          <button className="btn primary" onClick={() => void reviewBrief()}>
            Retry analysis
          </button>
        </main>
      ) : !draft ? (
        <Studio
          note={homeNote}
          input={input}
          error={error}
          edit={text => {
            setInput(text);
            setError(null);
          }}
          paste={pasteText}
          review={() => void reviewBrief()}
          pipSettings={() => setModal('pip')}
        />
      ) : (
        <main className="review" key={workspaceId}>
          <aside
            className="source"
            id="source-panel"
            aria-label="Original request"
            tabIndex={-1}
          >
            <p className="eyebrow">
              <span className="source-label">
                <Icon name="chat" /> Original request
              </span>
              <span className="count">
                {draft.baseline.original.length} characters
              </span>
            </p>
            <SourceText text={draft.baseline.original} spans={sourceSpans} />

            <details
              className="task-sheet"
              aria-label="Deliverables checklist"
              open={checklistOpen}
              onToggle={e => setChecklistOpen(e.currentTarget.open)}
            >
              <summary>
                <strong>Deliverables</strong>
                <span>
                  {deliverables.filter(r => r.checked).length} of{' '}
                  {deliverables.length} done
                </span>
              </summary>
              {deliverables.length > 0 ? (
                <ul>
                  {deliverables.map(r => (
                    <li key={r.id}>
                      <input
                        type="checkbox"
                        className="check"
                        aria-label={'Done: ' + r.text}
                        checked={!!r.checked}
                        onChange={e =>
                          applyChange(
                            d => checkItem(d, r.id, e.target.checked),
                            'Checklist updated.'
                          )
                        }
                      />
                      <button
                        type="button"
                        onClick={() => focusRow(r.id)}
                        aria-label={'Edit deliverable ' + r.text}
                      >
                        {r.text}
                        <Icon name="pen" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">No deliverables specified yet.</p>
              )}
              <button
                type="button"
                className="btn ghost small"
                onClick={() => {
                  setAddKind('deliverables');
                  setModal('add');
                }}
              >
                <Icon name="plus" /> Add deliverable
              </button>
            </details>
          </aside>
          <section
            ref={workspaceRef}
            tabIndex={-1}
            className="workspace simple-brief"
            aria-label="Brief"
          >
            <header className="brief-heading">
              <h1>
                <button
                  type="button"
                  title="Edit title"
                  onClick={() => {
                    setValue(draft.title);
                    setModal('title');
                  }}
                >
                  {draft.title} <Icon name="pen" />
                </button>
              </h1>
              <button type="button" className="btn primary" onClick={copy}>
                <Icon name="copy" /> Copy brief
              </button>
            </header>
            <div className="brief-toolbar">
              <button
                className="btn ghost small"
                type="button"
                onClick={() => {
                  setAddKind('confirmed');
                  setModal('add');
                }}
              >
                <Icon name="plus" />
                Add item
              </button>
              <button
                className="btn ghost small"
                type="button"
                onClick={() => setModal('export')}
              >
                <Icon name="download" />
                Export
              </button>
              {history.length > 0 && (
                <button
                  className="btn ghost small"
                  type="button"
                  onClick={undo}
                >
                  <Icon name="undo" />
                  Undo
                </button>
              )}
            </div>
            {draft.baseline.warnings.map((w, i) => (
              <p className="warning" key={i}>
                {w}
              </p>
            ))}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            {celebrate && (
              <div className="toast" aria-hidden="true">
                Copied to clipboard
              </div>
            )}
            <ReviewInsights
              review={draft.baseline}
              rows={items}
              onFocus={focusRow}
              onAsk={() => setModal('message')}
              onAddQuestion={text =>
                applyChange(
                  d => addItem(d, 'questions', text),
                  'Added to client questions.'
                )
              }
            />
          </section>
        </main>
      )}
      {(modal === 'title' || (modal === 'row' && selected)) && draft && (
        <Modal
          title={selected ? 'Edit ' + labels[selected.section] : 'Edit title'}
          close={close}
        >
          <form onSubmit={saveEdit} className="quick-edit">
            {selected?.evidence && (
              <blockquote>
                “{selected.evidence.quote}” <small>Original request</small>
              </blockquote>
            )}
            {selected?.reason && <p className="muted">{selected.reason}</p>}
            {selected?.links
              ?.map(id => items.find(r => r.id === id))
              .map(r =>
                r ? (
                  <p key={r.id} className="muted">
                    Linked to {r.text}
                  </p>
                ) : null
              )}
            <label htmlFor="edit-item">
              {selected ? 'Brief text' : 'Brief title'}
            </label>
            <textarea
              id="edit-item"
              className="field"
              rows={modal === 'title' ? 2 : 3}
              value={value}
              maxLength={modal === 'title' ? 160 : 800}
              onChange={e => setValue(e.target.value)}
              onKeyDown={e => {
                if (
                  e.key === 'Enter' &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
            />
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <div className="actions">
              {selected && (
                <button
                  className="btn ghost danger"
                  type="button"
                  onClick={() => {
                    if (
                      items.some(r => r.links?.includes(selected.id)) &&
                      !window.confirm(
                        'Remove this item and the entries linked to it?'
                      )
                    )
                      return;
                    if (
                      applyChange(
                        d => removeItem(d, selected.id),
                        'Item removed. Use Undo to restore it.'
                      )
                    )
                      close();
                  }}
                >
                  Remove
                </button>
              )}
              <button className="btn ghost" type="button" onClick={close}>
                Cancel
              </button>
              <button
                disabled={!value.trim()}
                className="btn primary"
                type="submit"
              >
                Save
              </button>
            </div>
          </form>
        </Modal>
      )}
      {modal === 'add' && (
        <Modal title="Add to brief" close={close}>
          <form onSubmit={addEntry} className="quick-edit">
            <label htmlFor="new-section">Section</label>
            <select
              id="new-section"
              className="field"
              value={addKind}
              onChange={e => setAddKind(e.target.value as AddKind)}
            >
              <option value="confirmed">Requirement</option>
              <option value="unclear">Unclear wording</option>
              <option value="missing">Missing decision</option>
              <option value="deliverables">Deliverable</option>
              <option value="questions">Client question</option>
              <option value="excluded">Excluded</option>
              <option value="future">Possible later work</option>
            </select>
            <label htmlFor="add-text">Brief text</label>
            <textarea
              className="field"
              id="add-text"
              rows={3}
              value={addText}
              maxLength={800}
              onChange={e => setAddText(e.target.value)}
            />
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="actions">
              <button type="button" className="btn ghost" onClick={close}>
                Cancel
              </button>
              <button
                type="submit"
                className="btn primary"
                disabled={!addText.trim()}
              >
                Add
              </button>
            </div>
          </form>
        </Modal>
      )}
      {modal === 'pip' && (
        <Modal title="Pip settings" close={close}>
          <p className="muted">
            Choose how Pip appears. You’ll still see review hints with Pip
            hidden.
          </p>
          <fieldset className="choices">
            <legend className="sr-only">Mascot display</legend>
            {(
              [
                ['auto', 'Follow device motion settings'],
                ['still', 'Keep Pip still'],
                ['hide', 'Hide Pip'],
              ] as const
            ).map(([key, text]) => (
              <label key={key}>
                <input
                  type="radio"
                  name="pip"
                  checked={preference === key}
                  onChange={() => choosePip(key)}
                />
                {text}
              </label>
            ))}
          </fieldset>
          <p className="help">
            This browser remembers your display preference.
          </p>
          <div className="actions">
            <button className="btn primary" type="button" onClick={close}>
              Done
            </button>
          </div>
        </Modal>
      )}
      {modal === 'message' && draft && (
        <Message
          context={context}
          draft={draft}
          close={close}
          onCopy={() => {
            setNotice('Message copied.');
            setCelebrate(true);
          }}
        />
      )}
      {modal === 'export' && draft && (
        <ExportBrief draft={draft} close={close} />
      )}
      {modal === 'copy' && manualText && (
        <Modal title="Copy manually" close={close}>
          <p>Clipboard access is blocked. Select the text and copy it.</p>
          <textarea
            className="field"
            readOnly
            rows={8}
            aria-label="Copy this text manually"
            value={manualText}
            onFocus={e => e.currentTarget.select()}
          />
        </Modal>
      )}
    </div>
  );
}
