import { useState } from 'react';
import { Brand, PaperScene } from './components/Studio';
import { PipColors } from './components/Pip';
import { Icon, Modal } from './components/ui';
import { needsAnswer, status, type Role, type Summary } from './deskApi';

export function RoleArt({ side }: { side: Role }) {
  return (
    <svg
      viewBox="0 0 56 52"
      width="52"
      height="50"
      fill="none"
      aria-hidden="true"
    >
      {side === 'client' ? (
        <>
          <path d="m3 21 50-17-11 44-16-12-9 8 1-15z" fill="#ffbd94" />
          <path d="M18 29 53 4 23 34l-6 10z" fill="#cf7b5b" />
          <path d="m23 34 3 2-9 8z" fill="#995840" />
          <path d="M23 34 53 4 42 48z" fill="#ffdbc2" />
        </>
      ) : (
        <>
          <path d="M5 19h45v28H5z" fill="#646da7" />
          <path d="M11 4h25l8 8v24H11z" fill="#d4daff" />
          <path d="M36 4v9h8" fill="#98a3f1" />
          <path d="M17 17h18m-18 6h11" stroke="#6570b6" strokeWidth="2.5" />
          <path d="M3 27h16l4 6h10l4-6h16l-3 20H6z" fill="#a2afff" />
          <path d="M22 39h12" stroke="#505889" strokeWidth="2.5" />
        </>
      )}
    </svg>
  );
}

type GateProps = {
  linked?: Role;
  invite: boolean;
  pending: boolean;
  signedIn?: string;
  error: string;
  enter: (role: Role) => void;
  demo: (role: Role) => void;
  back: () => void;
  logout: () => void;
  sampleCount: number;
  localDemo: boolean;
  resetDemo: () => void;
  hasQuestions: boolean;
};
export function Gateway({
  linked,
  invite,
  pending,
  signedIn,
  error,
  enter,
  demo,
  back,
  logout,
  sampleCount,
  localDemo,
  resetDemo,
  hasQuestions,
}: GateProps) {
  const [help, setHelp] = useState(false);
  const [prefs] = useState(() => {
    try {
      return localStorage.getItem('briefready.pip') || 'auto';
    } catch {
      return 'auto';
    }
  });
  const roles: Role[] = linked ? [linked] : ['client', 'developer'];
  return (
    <div className="application gate" data-pip={prefs}>
      <PipColors />
      <header className="topbar">
        <Brand />
        {signedIn ? (
          <button
            type="button"
            className="btn small ghost"
            disabled={pending}
            onClick={logout}
          >
            Sign out
          </button>
        ) : (
          <button
            type="button"
            className="btn small ghost"
            onClick={() => setHelp(true)}
          >
            <Icon name="info" />
            How it works
          </button>
        )}
      </header>
      <main className="gateway">
        <div className="gate-art">
          <PaperScene />
          <h1>
            From request
            <br />
            to{' '}
            <em>
              clear brief.
              <svg
                aria-hidden="true"
                viewBox="0 0 312 18"
                preserveAspectRatio="none"
              >
                <path
                  fill="currentColor"
                  d="M1 14C49 2 194-4 302 7Q316 10 309 11C194 6 90 8 5 17Z"
                />
              </svg>
            </em>
          </h1>
        </div>
        <section className="login-panel" aria-label="Workspace login">
          <h2>
            {signedIn
              ? 'Welcome back'
              : linked
                ? 'Open your request'
                : 'Sign in'}
          </h2>
          {signedIn && <p className="signed-name">{signedIn}</p>}
          <p className="gate-caption">
            {linked
              ? invite
                ? 'Your developer shared a request link. Sign in as the customer to start.'
                : linked === 'client'
                  ? 'Sign in as the customer to open your project conversation.'
                  : 'Sign in as the developer to open this request.'
              : 'Choose your workspace to continue.'}
          </p>
          <div className="role-choices">
            {roles.map(role => {
              const title =
                (role === 'client' ? 'Customer' : 'Developer') +
                (signedIn ? ' workspace' : ' login');
              return (
                <button
                  className="role-door"
                  key={role}
                  type="button"
                  data-role={role}
                  disabled={pending}
                  aria-label={title}
                  aria-describedby={'about-' + role}
                  onClick={() => enter(role)}
                >
                  <RoleArt side={role} />
                  <span>
                    <strong>{title}</strong>
                    <small id={'about-' + role}>
                      {role === 'client'
                        ? 'Send a request and answer questions.'
                        : 'Manage requests and build briefs.'}
                    </small>
                  </span>
                  <Icon name="arrow" />
                </button>
              );
            })}
          </div>
          {pending && <p role="status">Opening sign-in…</p>}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {linked ? (
            <button
              className="btn ghost other-login"
              type="button"
              onClick={back}
              disabled={pending}
            >
              Back to login
            </button>
          ) : (
            <div className="sample-gate">
              <h3>Try a demo without signing in</h3>
              <div>
                <button
                  className={hasQuestions ? 'btn primary' : 'btn'}
                  type="button"
                  disabled={pending}
                  onClick={() => demo('client')}
                >
                  <Icon name="play" />
                  Customer demo
                </button>
                <button
                  className={
                    sampleCount && !hasQuestions ? 'btn primary' : 'btn'
                  }
                  type="button"
                  disabled={pending}
                  onClick={() => demo('developer')}
                >
                  <Icon name="play" />
                  Developer demo
                </button>
              </div>
              <p role="status">
                {hasQuestions
                  ? 'Open Customer demo to answer your developer’s questions.'
                  : sampleCount
                    ? `${sampleCount} ${sampleCount === 1 ? 'request' : 'requests'} in Developer demo. Open it to review.`
                    : 'Choose Developer demo to review a brief right away.'}
              </p>
              {sampleCount > 0 && (
                <p className="demo-reset">
                  {localDemo
                    ? 'Saved in this browser for 24 hours.'
                    : 'Available in this tab only.'}{' '}
                  <button type="button" onClick={resetDemo}>
                    Reset demo
                  </button>
                </p>
              )}
            </div>
          )}
        </section>
      </main>
      {help && (
        <Modal title="How BriefReady works" close={() => setHelp(false)}>
          <div className="gate-help">
            <h3>For customers</h3>
            <p>
              Open your developer’s link or sign in with a developer code.
              Describe your project and choose Send request. You can answer
              follow-up questions in My requests or use the link in your email.
            </p>
            <h3>For developers</h3>
            <p>
              Sign in and invite a customer. Open a request in your inbox,
              review the brief and choose which questions to send. You can also
              paste a message directly into a new brief.
            </p>
            <h3>Exploring the demo</h3>
            <p>
              To see both sides, exit one demo and choose the other on this
              screen. Use the same browser for both demos. Demo requests are
              local to this browser and no email is sent.
            </p>
          </div>
        </Modal>
      )}
    </div>
  );
}

type ListProps = {
  items: Summary[];
  refresh: () => void;
  create: () => void;
  choose: (id: string) => void;
  more?: () => void;
  date: (time: number) => string;
};
export function CustomerList({
  items,
  refresh,
  create,
  choose,
  more,
  date,
}: ListProps) {
  const pending = items.filter(t => needsAnswer(t));
  return (
    <main className="customer-list">
      <div className="list-title">
        <div>
          <h1>My requests</h1>
          <p>
            {pending.length === 0
              ? 'Your projects and replies in one place.'
              : pending.length === 1
                ? 'One request needs your reply.'
                : pending.length + ' requests need your reply.'}
          </p>
        </div>
        <button className="btn primary" type="button" onClick={create}>
          <Icon name="plus" />
          New request
        </button>
      </div>
      <div className="customer-toolbar">
        <span>
          {items.length} {items.length === 1 ? 'request' : 'requests'}
        </span>
        <button type="button" className="btn ghost small" onClick={refresh}>
          <Icon name="refresh" />
          Refresh
        </button>
      </div>
      {!items.length ? (
        <div className="customer-empty">
          <RoleArt side="client" />
          <h2>No requests yet</h2>
          <p>Start with a message about your project.</p>
        </div>
      ) : (
        [...pending, ...items.filter(t => !needsAnswer(t))].map(item => (
          <button
            type="button"
            key={item.id}
            className="customer-project"
            onClick={() => choose(item.id)}
          >
            <span>
              <strong>{item.title}</strong>
              <small>
                To {item.developer} · {date(item.updated)}
              </small>
            </span>
            <span
              className={
                'thread-state ' + (needsAnswer(item) ? 'needs-answer' : '')
              }
            >
              {status(item, 'client')}
            </span>
            <Icon name="arrow" />
          </button>
        ))
      )}
      {more && (
        <button className="btn" type="button" onClick={more}>
          Load more
        </button>
      )}
    </main>
  );
}
