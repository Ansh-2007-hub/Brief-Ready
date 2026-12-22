'use client';

import { useState } from 'react';
import type { Review } from '../shared/contract';
import { Icon } from './ui';
import type { Row } from '../shared/draft';

type Signal = { id: string; reason: string };
type Props = {
  review: Review;
  rows: Row[];
  onFocus: (id: string) => void;
  onAsk: () => void;
  onAddQuestion: (text: string) => void;
};

export default function ReviewInsights({
  review,
  rows,
  onFocus,
  onAsk,
  onAddQuestion,
}: Props) {
  const [expanded, setExpanded] = useState<string[]>([]);
  const expand = (section: string) => setExpanded(old => [...old, section]);
  const [showAll, setShowAll] = useState(false);
  const insights = review.insights;
  if (!insights) return null;

  const byId = new Map(rows.map(r => [r.id, r]));
  const confirmed = rows.filter(r => r.section === 'confirmed');
  const boundaries = rows.filter(r => r.section === 'boundaries');
  const unclear = rows.filter(r => r.section === 'unclear');
  const missing = rows.filter(r => r.section === 'missing');
  // Match priority by stable id so editing a question keeps its position.
  const priority = new Set(
    review.questions
      .filter(q => insights.blockers.includes(q.text))
      .map(q => q.id)
  );
  const questions = rows
    .filter(r => r.section === 'questions')
    .sort((a, b) => Number(priority.has(b.id)) - Number(priority.has(a.id)));
  const shown = showAll ? questions : questions.slice(0, 3);
  const otherWarnings = insights.blockers.filter(
    b => !review.questions.some(q => q.text === b)
  );

  const issueLinks = (items: Row[], target: string) => (
    <ul className="issue-links">
      {items.slice(0, expanded.includes(target) ? items.length : 4).map(r => (
        <li key={r.id}>
          <button type="button" onClick={() => onFocus(r.id)}>
            {r.text}
          </button>
        </li>
      ))}
      {items.length > 4 && !expanded.includes(target) && (
        <li>
          <button type="button" onClick={() => expand(target)}>
            +{items.length - 4} more
          </button>
        </li>
      )}
    </ul>
  );

  const signalList = (items: Signal[], empty: string) =>
    items.length ? (
      <ul className="signals">
        {items.map(s => {
          const row = byId.get(s.id);
          return (
            <li key={s.id} className="signal">
              {row ? (
                <button
                  type="button"
                  className="claim"
                  onClick={() => onFocus(s.id)}
                >
                  {row.text}
                </button>
              ) : (
                <span className="claim muted">No longer in the brief</span>
              )}
              <p className="reason">{s.reason}</p>
            </li>
          );
        })}
      </ul>
    ) : (
      <p className="empty">{empty}</p>
    );

  return (
    <section className="insights" aria-label="Brief analysis">
      <section className="review-part">
        <div className="scope-head">
          <h2>
            Confirmed requirements{' '}
            <span className="summary-total" aria-hidden="true">
              {confirmed.length}
            </span>
          </h2>
          <span className="edit-hint">Select an item to edit</span>
        </div>
        {confirmed.length ? (
          <ul className="signals scope-items">
            {confirmed
              .slice(0, expanded.includes('confirmed') ? confirmed.length : 4)
              .map(r => (
                <li key={r.id}>
                  <button
                    type="button"
                    className="source-link"
                    onClick={() => onFocus(r.id)}
                  >
                    <span>
                      {r.text}
                      {r.origin !== 'source' && (
                        <small className="tag">
                          {r.origin === 'edited' ? 'Edited' : 'Proposed'}
                        </small>
                      )}
                    </span>
                    <Icon name="pen" />
                  </button>
                </li>
              ))}
          </ul>
        ) : (
          <p className="empty">
            No clear requirements yet. Start by confirming the deliverable.
          </p>
        )}
        {confirmed.length > 4 && !expanded.includes('confirmed') && (
          <button
            type="button"
            className="btn ghost small"
            onClick={() => expand('confirmed')}
          >
            View all {confirmed.length} requirements
          </button>
        )}
      </section>

      {boundaries.length > 0 && (
        <section className="review-part">
          <h2>Outside this scope</h2>
          {(['excluded', 'future'] as const).map(kind => {
            const group = boundaries.filter(r => r.boundary === kind);
            if (!group.length) return null;
            return (
              <div className="issue-line" key={kind}>
                <h3>{kind === 'excluded' ? 'Excluded' : 'For later'}</h3>
                {issueLinks(group, kind)}
              </div>
            );
          })}
        </section>
      )}
      {(unclear.length > 0 || missing.length > 0) && (
        <section className="review-part">
          <h2>
            To clarify{' '}
            <span className="summary-total" aria-hidden="true">
              {unclear.length + missing.length}
            </span>
          </h2>
          {unclear.length > 0 && (
            <div className="issue-line vague">
              <h3>Unclear wording</h3>
              {issueLinks(unclear, 'unclear')}
            </div>
          )}
          {missing.length > 0 && (
            <div className="issue-line">
              <h3>Missing decisions</h3>
              {issueLinks(missing, 'missing')}
            </div>
          )}
        </section>
      )}

      <section className="review-part">
        <div className="ask-row">
          <h2>
            Client questions{' '}
            <span className="summary-total" aria-hidden="true">
              {questions.length}
            </span>
          </h2>
          {questions.length > 0 && (
            <button type="button" className="btn primary" onClick={onAsk}>
              Ask client <Icon name="arrow" />
            </button>
          )}
        </div>
        {questions.length ? (
          <ol className="signals next-questions">
            {shown.map(q => (
              <li key={q.id}>
                <button
                  type="button"
                  className="blocker"
                  onClick={() => onFocus(q.id)}
                >
                  <span>{q.text}</span>
                  <Icon name="pen" />
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <p className="empty">No questions in this draft.</p>
        )}
        {questions.length > 3 && (
          <button
            type="button"
            className="btn small ghost more-questions"
            aria-expanded={showAll}
            onClick={() => setShowAll(v => !v)}
          >
            {showAll ? 'Show fewer' : `Show all ${questions.length} questions`}
          </button>
        )}
      </section>

      {!!insights.suggestions?.length && (
        <section
          className="model-hints"
          aria-label="Suggested follow-up questions"
        >
          <h2>Worth checking</h2>
          <p>
            These lines may need a follow-up. Add only the questions you want to
            ask.
          </p>
          {insights.suggestions.map(hint => {
            const added = questions.find(q => q.text === hint.question);
            return (
              <div key={hint.evidence.start} className="hint-line">
                <div>
                  <span>{hint.label}</span>
                  <p>{hint.question}</p>
                </div>
                {added ? (
                  <button
                    type="button"
                    className="btn small"
                    onClick={() => onFocus(added.id)}
                  >
                    Edit question <Icon name="arrow" />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn small"
                    onClick={() => onAddQuestion(hint.question)}
                  >
                    <Icon name="plus" />
                    Add question
                  </button>
                )}
              </div>
            );
          })}
        </section>
      )}
      <details className="diagnostics">
        <summary>More details about the original request</summary>
        <div className="insight-grid">
          <div className="insight">
            <h3 className="eyebrow">Brief health</h3>
            <p className="stat">{insights.health.percent}%</p>
            <div className="segments" aria-hidden="true">
              {insights.health.checks.map((_c, i) => (
                <span
                  key={i}
                  className={
                    i < insights.health.checks.filter(x => x.met).length
                      ? 'filled'
                      : ''
                  }
                />
              ))}
            </div>
            <p className="help">Initial review of the original request.</p>
            <ul className="checks">
              {insights.health.checks.map(c => (
                <li key={c.label}>
                  <span>{c.label}</span>
                  <span className="tag">{c.met ? 'Met' : 'Open'}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="insight">
            <h3 className="eyebrow">Readiness</h3>
            <p className="stat">
              {insights.ready ? 'Ready to share' : 'Not ready yet'}
            </p>
            {otherWarnings.map(text => (
              <p key={text} className="help">
                {text}
              </p>
            ))}
            {priority.size > 0 && (
              <p className="help">
                {priority.size}{' '}
                {priority.size === 1 ? 'question needed' : 'questions needed'}{' '}
                clarification before work could begin.
              </p>
            )}
            <h3 className="eyebrow category-title">Work types</h3>
            <ul className="tags">
              {insights.industries.map(i => (
                <li key={i} className="tag">
                  {i}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="insight-grid">
          <div className="insight">
            <h3 className="eyebrow peach">Scope risks</h3>
            {signalList(insights.scopeRisks, 'No scope risks found.')}
          </div>
          <div className="insight">
            <h3 className="eyebrow">Effort drivers</h3>
            {signalList(insights.costDrivers, 'No effort drivers found.')}
            <p className="help">Possible effort, not a price estimate.</p>
          </div>
        </div>
      </details>
    </section>
  );
}
