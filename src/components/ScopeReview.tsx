import { useState } from 'react';
import { Modal, Icon } from './ui';
import type { Proposal } from '../shared/scope';
import { friendly } from '../deskApi';

type Props = {
  proposal: Proposal;
  demo: boolean;
  hasQuestion: boolean;
  disabled: boolean;
  onDecide: (decision: 'accept' | 'keep') => Promise<void>;
  onSend: (text: string) => Promise<void>;
};

export default function ScopeReview({
  proposal,
  demo,
  hasQuestion,
  disabled,
  onDecide,
  onSend,
}: Props) {
  const { entry, work, quote, clarification } = proposal;
  const [revisit, setRevisit] = useState(false);
  const [compose, setCompose] = useState(false);
  const [text, setText] = useState(clarification);
  const [error, setError] = useState('');
  const [more, setMore] = useState(false);
  async function decide(next: 'accept' | 'keep') {
    setError('');
    try {
      await onDecide(next);
      setRevisit(false);
    } catch (e) {
      setError(friendly(e));
    }
  }
  const short = work.map(c => c.name).join(', ');
  if (entry.decision && !revisit)
    return (
      <div className="scope-record">
        <span>
          <strong>
            {entry.decision === 'accept'
              ? 'Added to brief'
              : 'Kept out of brief'}
          </strong>
          {short}
        </span>
        <button
          type="button"
          className="btn ghost small"
          onClick={() => setRevisit(true)}
        >
          Review decision
        </button>
      </div>
    );
  return (
    <section className="scope-review" aria-label="Scope change">
      <div className="scope-top">
        <span className="scope-caption">Scope change</span>
        <span>
          {work.length} {work.length === 1 ? 'item' : 'items'} to review
        </span>
      </div>
      <h3>New work requested</h3>
      <blockquote>“{quote}”</blockquote>
      <ul>
        {work.slice(0, more ? work.length : 4).map((x, i) => (
          <li key={i}>
            <strong>{x.name}</strong>
            <span>{x.impact}</span>
          </li>
        ))}
      </ul>
      {work.length > 4 && (
        <button
          type="button"
          className="btn ghost small"
          onClick={() => setMore(!more)}
        >
          {more ? 'Show fewer' : 'View all ' + work.length + ' items'}
        </button>
      )}
      <p className="scope-note">
        Recheck the budget and deadline.{' '}
        {entry.decision
          ? 'Your current decision stays in place until you change it.'
          : 'Only accepted additions enter the brief.'}
      </p>
      <div className="scope-actions">
        <button
          type="button"
          disabled={disabled}
          className="btn primary small"
          onClick={() => void decide('accept')}
        >
          Accept changes
        </button>
        {!hasQuestion && (
          <button
            type="button"
            disabled={disabled}
            className="btn small"
            onClick={() => {
              setCompose(true);
              setError('');
            }}
          >
            Request clarification
          </button>
        )}
        <button
          type="button"
          disabled={disabled}
          className="btn ghost small"
          onClick={() => void decide('keep')}
        >
          Keep original scope
        </button>
        {revisit && (
          <button
            type="button"
            className="btn ghost small"
            onClick={() => setRevisit(false)}
          >
            Cancel
          </button>
        )}
      </div>
      {hasQuestion && <p className="help">Waiting for the customer’s reply.</p>}
      {error && !compose && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {compose && (
        <Modal
          title="Clarify the new work"
          close={() => setCompose(false)}
          locked={disabled}
        >
          <form
            className="quick-edit"
            onSubmit={async e => {
              e.preventDefault();
              if (disabled || !text.trim()) return;
              setError('');
              try {
                await onSend(text);
                setCompose(false);
              } catch (e) {
                setError(friendly(e));
              }
            }}
          >
            <label htmlFor={'followup-' + entry.id}>Message to customer</label>
            <textarea
              className="field"
              rows={6}
              id={'followup-' + entry.id}
              maxLength={5000}
              value={text}
              onChange={e => setText(e.target.value)}
              readOnly={disabled}
            />
            <p className="muted">
              {demo
                ? 'Sent to Customer demo in this browser. No email is sent.'
                : 'This message will appear in My requests and be sent by email.'}
            </p>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <div className="actions">
              <button
                type="button"
                className="btn ghost"
                disabled={disabled}
                onClick={() => setCompose(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn primary"
                disabled={disabled || !text.trim()}
              >
                {disabled
                  ? 'Sending…'
                  : demo
                    ? 'Send question'
                    : 'Send to inbox & email'}{' '}
                <Icon name="arrow" />
              </button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}
