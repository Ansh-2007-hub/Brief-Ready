'use client';
import { useState, useRef, useEffect } from 'react';
import { clientMessage, tones, type Tone } from '../shared/messages';
import { rows, formatBrief, type Draft } from '../shared/draft';
import { markdown } from '../shared/export';
import { Modal, Icon, download } from './ui';
import { friendly, type ReviewContext } from '../deskApi';

type Props = { draft: Draft; close: () => void };
export function Message({
  draft,
  close,
  onCopy,
  context,
}: { onCopy: () => void; context?: ReviewContext } & Props) {
  const count = rows(draft).filter(r => r.section === 'questions').length;
  const [tone, setTone] = useState<Tone>('friendly');
  const [all, setAll] = useState(
    !!context ||
      rows(draft).some(
        row => row.section === 'questions' && row.origin === 'added'
      )
  );
  const [reading, setReading] = useState(false);
  const selectManually = useRef(false);
  useEffect(() => {
    if (!reading && selectManually.current) {
      selectManually.current = false;
      editor.current?.focus();
      editor.current?.select();
    }
  }, [reading]);
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [status, setStatus] = useState('');
  const key = tone + (all ? 'all' : 'top');
  const text = overrides[key] ?? clientMessage(draft, tone, all);
  const editor = useRef<HTMLTextAreaElement>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [busy, setBusy] = useState(false);
  const [task, setTask] = useState('');
  async function share(polish: boolean) {
    if (!context || busy || !text.trim()) return;
    setBusy(true);
    setTask(polish ? 'rewrite' : 'post');
    setStatus('');
    try {
      if (polish && context.onPolish) {
        const result = await context.onPolish(text);
        setOverrides(prev => ({ ...prev, [key]: result }));
        setStatus(
          'Review the AI wording before sending. Reset message restores the original questions.'
        );
      } else if (!polish) {
        await context.onSend(text);
      }
    } catch (e) {
      setStatus(friendly(e));
    } finally {
      if (mounted.current) {
        setBusy(false);
        setTask('');
      }
    }
  }
  async function copy() {
    setBusy(true);
    setStatus('');
    try {
      await navigator.clipboard.writeText(text);
      if (mounted.current) {
        setStatus('Message copied.');
        onCopy();
      }
    } catch {
      if (reading) {
        selectManually.current = true;
        setReading(false);
      } else {
        editor.current?.focus();
        editor.current?.select();
      }
      setStatus(
        'Clipboard access is blocked. Copy the selected text manually.'
      );
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <Modal title="Ask the client" close={close} locked={busy} wide>
      <p className="muted">
        {context
          ? context.waiting
            ? 'A question is already waiting for an answer. You can still copy this draft.'
            : context.demo
              ? 'This will appear in the demo client’s conversation. No email will be sent.'
              : 'To ' +
                context.client +
                '. These questions will appear in My requests and go to the client’s email with a link to reply.'
          : 'Edit the message, then copy it into an email or chat. You decide when to send it.'}
      </p>
      <div className="message-settings">
        <label>
          Tone
          <select
            value={tone}
            disabled={busy}
            onChange={e => {
              setTone(e.target.value as Tone);
              setStatus('');
            }}
            className="field"
          >
            {tones.map(t => (
              <option value={t} key={t}>
                {t[0].toUpperCase() + t.slice(1)}
              </option>
            ))}
          </select>
        </label>
        {count > 3 && (
          <label>
            Include
            <select
              className="field"
              disabled={busy}
              value={all ? 'all' : 'top'}
              onChange={e => {
                setAll(e.target.value === 'all');
                setStatus('');
              }}
            >
              <option value="top">Top 3 questions</option>
              <option value="all">All {count} questions</option>
            </select>
          </label>
        )}
      </div>
      <div className="line-head preview-head">
        <div className="preview-mode" role="group" aria-label="Message view">
          <button
            type="button"
            aria-pressed={!reading}
            onClick={() => setReading(false)}
          >
            <Icon name="pen" />
            Edit message
          </button>
          <button
            type="button"
            aria-pressed={reading}
            onClick={() => setReading(true)}
          >
            <Icon name="chat" />
            Client preview
          </button>
        </div>
        {overrides[key] !== undefined && (
          <button
            className="btn ghost small"
            disabled={busy}
            type="button"
            onClick={() => {
              setOverrides(prev => ({
                ...prev,
                [key]: clientMessage(draft, tone, all),
              }));
              setStatus('');
            }}
          >
            Reset message
          </button>
        )}
      </div>
      {reading && (
        <section
          className="client-preview"
          aria-label="Client message preview"
          tabIndex={0}
        >
          <h3>Questions for you</h3>
          <p dir="auto">{text.trim() ? text : 'Your message is empty.'}</p>
        </section>
      )}
      <textarea
        hidden={reading}
        className="field"
        ref={editor}
        aria-label="Message preview"
        id="client-text"
        value={text}
        readOnly={busy}
        rows={9}
        onChange={e => {
          setOverrides({ ...overrides, [key]: e.target.value });
          setStatus('');
        }}
      />
      <p className="help">
        {context && !context.waiting
          ? text.length +
            ' / 5000 characters. ' +
            (context.onPolish
              ? 'AI rewriting shares the preview with the model. You decide what to send.'
              : '')
          : 'Message edits last until you close this window. They leave your brief unchanged.'}
      </p>
      {context && !context.waiting && (
        <div className="send-actions">
          {context.onPolish && (
            <button
              type="button"
              className="btn"
              disabled={busy || !text.trim() || text.length > 5000}
              onClick={() => void share(true)}
            >
              {task === 'rewrite' ? 'Rewriting…' : 'Polish with AI'}
            </button>
          )}
          <button
            type="button"
            className="btn primary"
            disabled={busy || !text.trim() || text.length > 5000}
            onClick={() => void share(false)}
          >
            {task === 'post'
              ? 'Sending…'
              : context.demo
                ? 'Send questions'
                : 'Send to inbox & email'}
            <Icon name="arrow" />
          </button>
        </div>
      )}
      <p className="feedback" role="status">
        {status}
      </p>
      <div className="actions">
        <button
          type="button"
          className="btn"
          disabled={!text.trim()}
          onClick={() => {
            download(
              new Blob([text], { type: 'text/plain;charset=utf-8' }),
              'client-questions.txt'
            );
            setStatus('Message download requested.');
          }}
        >
          <Icon name="download" />
          Save text
        </button>
        <button
          type="button"
          className={context ? 'btn' : 'btn primary'}
          disabled={busy || !text.trim()}
          onClick={copy}
        >
          <Icon name="copy" />
          Copy message
        </button>
      </div>
    </Modal>
  );
}
const formats = [
  [
    'pdf',
    'PDF',
    'Formatted pages with your checklist and source quotes',
    'pdf',
    'application/pdf',
  ],
  [
    'markdown',
    'Markdown',
    'Editable headings, quotes and task lists',
    'md',
    'text/markdown',
  ],
  [
    'text',
    'Plain text',
    'A simple file for any text editor',
    'txt',
    'text/plain',
  ],
] as const;
export function ExportBrief({ draft, close }: Props) {
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  async function save([format, , , extension, mime]: (typeof formats)[number]) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(format);
    setError('');
    try {
      const data =
        format === 'pdf'
          ? await (await import('../renderPDF')).renderPDF(draft)
          : new Blob(
              [format === 'text' ? formatBrief(draft) : markdown(draft)],
              {
                type: mime + ';charset=utf-8',
              }
            );
      if (controller.signal.aborted) return;
      if (!data.size) throw Error();
      const name = draft.title
        .normalize('NFC')
        .replace(/[^\p{L}\p{N}\p{M}_-]+/gu, '-')
        .slice(0, 80)
        .replace(/^-+|-+$/g, '');
      download(data, (name || 'briefready') + '.' + extension);
      close();
    } catch {
      if (!controller.signal.aborted)
        setError('Could not download this file. Try again or copy the brief.');
    } finally {
      active.current = null;
      setPending('');
    }
  }
  return (
    <Modal title="Export brief" close={close}>
      <p className="muted">
        Includes the original request, your edits and the current checklist.
      </p>
      <div className="download-list">
        {formats.map(item => (
          <button
            type="button"
            key={item[0]}
            disabled={!!pending}
            onClick={() => save(item)}
          >
            <span>
              <strong>{pending === item[0] ? 'Preparing…' : item[1]}</strong>
              <small>{item[2]}</small>
            </span>
            <Icon name="download" />
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </Modal>
  );
}
