import { type ReactNode, type ComponentProps } from 'react';
import Pip from './Pip';
import { Icon } from './ui';
import { MAX_INPUT } from '../shared/contract';

export function Brand() {
  return (
    <div className="brand">
      <svg width="31" height="34" viewBox="0 0 32 35" aria-hidden="true">
        <path d="M1 6 19 2l6 26L7 33z" fill="#ffb58a" />
        <path
          d="M7 1.5h15l8 8v22H7z"
          fill="#abb4ff"
          stroke="#101322"
          strokeWidth="1.5"
        />
        <path d="M22 2v8h8" fill="#e0e2ff" />
        <path d="M12 15h13m-13 5h9" stroke="#131630" strokeWidth="2.4" />
      </svg>
      <span className="wordmark">BriefReady</span>
    </div>
  );
}

export function PaperScene({ thinking = false }: { thinking?: boolean }) {
  return (
    <div className="paper-scene" aria-hidden="true">
      <svg className="sketch" viewBox="0 0 380 252" fill="none">
        <path
          d="M29 166C8 143 11 106 38 106c36 0 22 44-3 22C14 112 42 71 84 51"
          stroke="#969fe6"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeDasharray="4 7"
        />
        <g transform="translate(52 40) rotate(-12)">
          <path d="m0 7 72-7-31 42L25 24z" fill="#b9c0ff" />
          <path d="M26 39 72 0 19 20z" fill="#818cdb" />
          <path d="M26 39V23l12 5z" fill="#5363a9" />
          <path d="M26 23 72 0 42 38z" fill="#e0dfff" />
        </g>
        <path
          fill="#ffbd93"
          d="M309 46q2 15 14 17-12 1-14 16-2-15-14-16 12-2 14-17M73 176q2 10 10 11-8 1-10 11-1-10-9-11 8-1 9-11"
        />
        <path
          fill="#b0b8ff"
          d="M324 164q2 10 10 11-8 1-10 11-1-10-9-11 8-1 9-11M31 61q1 7 7 8-6 1-7 8-1-7-7-8 6-1 7-8"
        />
        <path
          d="m323 118 17-8m-15 18 20 2m-25 8 11 8"
          stroke="#ffb78f"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      <Pip pose={thinking ? 'think' : 'wave'} />
    </div>
  );
}

// Kbd and KbdGroup adapted from shadcn/ui, with BriefReady styles.
/*
MIT License

Copyright (c) 2023 shadcn

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
 to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
function Kbd({ className = '', ...props }: ComponentProps<'kbd'>) {
  return <kbd data-slot="kbd" className={'key ' + className} {...props} />;
}
function KbdGroup({ className = '', ...props }: ComponentProps<'span'>) {
  return (
    <span data-slot="kbd-group" className={'keys ' + className} {...props} />
  );
}

const examples = [
  {
    name: 'Bakery website',
    icon: 'bread',
    request:
      'I need a modern bakery website with a gallery and online ordering. Ready ASAP.',
  },
  {
    name: 'Brand identity',
    icon: 'pen',
    request:
      'Can you design a logo and a brand guide for our coffee shop? Include a color palette and typography. Will share the files. We have ₹20,000. Packaging can wait until next month.',
  },
  {
    name: 'Promo video',
    icon: 'video',
    request:
      'We need a 30-second promo video for our launch. I’ll share the footage. Please add captions and music. Can we have it by Friday?',
  },
  {
    name: 'Clinic website',
    icon: 'clinic',
    request:
      'I need a modern website for my clinic. Patients should be able to book appointments online. Keep it simple and affordable. We might add online payments later. Need it ASAP.',
  },
] as const;

type StudioProps = {
  note?: ReactNode;
  input: string;
  edit: (text: string) => void;
  error: string | null;
  review: () => void;
  paste: () => void;
  pipSettings: () => void;
};
export function Studio({
  note,
  input,
  edit,
  error,
  review,
  paste,
  pipSettings,
}: StudioProps) {
  const invalid = input.length > MAX_INPUT;
  const selected = examples.find(example => example.request === input);
  function loadExample(text: string) {
    if (
      input.trim() &&
      !selected &&
      !window.confirm('Replace your request with this example?')
    )
      return;
    edit(text);
    document.getElementById('request')?.focus();
  }
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  return (
    <main className="studio">
      {note}
      <div className="hero">
        <div className="hero-copy">
          <h1>
            Turn a request
            <br />
            into a{' '}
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
          <p className="lede">
            See what’s confirmed, what’s missing and what to ask your client
            next.
          </p>
        </div>
        <PaperScene thinking={!!input.trim()} />
      </div>
      <form
        className="composer request-pad"
        onSubmit={e => {
          e.preventDefault();
          review();
        }}
      >
        <div className="composer-head">
          <label htmlFor="request">
            <Icon name="chat" />
            Client request
          </label>
          <div className="pad-tools">
            {input && (
              <button
                type="button"
                className="btn small ghost"
                onClick={() => {
                  edit('');
                  document.getElementById('request')?.focus();
                }}
              >
                Clear
              </button>
            )}
            <button type="button" className="btn small ghost" onClick={paste}>
              <Icon name="paste" />
              Paste
            </button>
          </div>
        </div>
        <textarea
          id="request"
          rows={5}
          value={input}
          placeholder="Paste or type your client’s message here…"
          aria-invalid={invalid}
          aria-describedby="composer-help counter"
          onChange={e => edit(e.target.value)}
          onKeyDown={e => {
            if (
              e.key === 'Enter' &&
              (e.ctrlKey || e.metaKey) &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              review();
            }
          }}
        />
        <div className="composer-foot">
          <span id="counter" className={invalid ? 'count over' : 'count'}>
            {input.length.toLocaleString('en-US')} /{' '}
            {MAX_INPUT.toLocaleString('en-US')}
            <span className="sr-only"> characters</span>
          </span>
          <KbdGroup aria-hidden="true">
            <Kbd>{mac ? '⌘' : 'Ctrl'}</Kbd>
            <Kbd>Enter</Kbd>
          </KbdGroup>
          <button
            type="submit"
            className="btn primary"
            disabled={invalid}
            aria-keyshortcuts="Control+Enter Meta+Enter"
          >
            Review brief <Icon name="arrow" />
          </button>
        </div>
      </form>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div
        className="examples"
        role="group"
        aria-label="Example client messages"
      >
        <span>Try an example</span>
        {examples.map(ex => (
          <button
            key={ex.name}
            className="btn example"
            type="button"
            aria-pressed={selected === ex}
            onClick={() => loadExample(ex.request)}
          >
            <Icon name={ex.icon} />
            {ex.name}
          </button>
        ))}
      </div>
      <footer className="studio-base">
        <p id="composer-help">
          <Icon name="info" />
          <span>
            Copy or export this brief before leaving. No message will be sent.
          </span>
        </p>
        <button
          type="button"
          className="btn ghost small"
          aria-label="Pip settings"
          onClick={pipSettings}
        >
          <Icon name="pip" />
          Pip settings
        </button>
      </footer>
    </main>
  );
}
