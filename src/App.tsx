import { useEffect, useState } from 'react';
import { auth, invitesClient } from '@appdeploy/client';
import { Gateway } from './Portals';
import Desk from './Desk';
import { needsAnswer, type Role } from './deskApi';
import { useDemoInbox } from './demoInbox';
import './desk.css';

type Person = { userId: string; name?: string; email?: string };
const routeKey = 'briefready.next';

function clearHash() {
  if (location.hash)
    history.replaceState(null, '', location.pathname + location.search);
}
function readIntent() {
  try {
    return sessionStorage.getItem(routeKey) || '';
  } catch {
    return '';
  }
}
function clearIntent() {
  try {
    sessionStorage.removeItem(routeKey);
    invitesClient.clearPendingCode();
  } catch {}
  clearHash();
}

export default function App() {
  const [person, setPerson] = useState<Person | null>(null);
  const [mode, setMode] = useState<'start' | 'demo' | 'account'>('start');
  const [side, setSide] = useState<Role>('client');
  const [loading, setLoading] = useState(true);
  const [signing, setSigning] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState('');
  const [target, setTarget] = useState('');
  const [navigation, setNavigation] = useState(0);
  const demoBox = useDemoInbox();
  useEffect(() => {
    let sequence = 0;
    async function init(sameTab = false) {
      const current = ++sequence;
      let code = '';
      try {
        code = invitesClient.getPendingCode() || '';
      } catch {}
      const link = location.hash.match(
        /^#((?:client|developer)\/[a-f0-9-]{36})$/i
      )?.[1];
      const old = readIntent();
      const chosen = link || (code ? 'client' : old);
      const role: Role =
        chosen.split('/')[0] === 'developer' ? 'developer' : 'client';
      const id = chosen.split('/')[1] || '';
      try {
        const user = await auth.getUser();
        if (current !== sequence) return;
        if (sameTab) {
          setNavigation(n => n + 1);
          setError('');
          if (!user) setMode('start');
        }
        setPerson(user);
        setPending(id ? '' : code);
        setTarget(id);
        setSide(role);
        if (user && chosen) {
          setMode('account');
          try {
            sessionStorage.setItem(routeKey, role);
          } catch {}
        }
      } catch {
        if (current === sequence)
          setError(
            'Could not restore your login. Try signing in again or use the demo.'
          );
      } finally {
        if (current === sequence) setLoading(false);
      }
    }
    // An email or invitation opened in this tab may change only the URL fragment.
    function followLink() {
      if (
        /^#(?:client|developer)\/[a-f0-9-]{36}$/i.test(location.hash) ||
        location.hash.startsWith('#/request?')
      ) {
        setLoading(true);
        void init(true);
      }
    }
    void init();
    window.addEventListener('hashchange', followLink);
    return () => {
      ++sequence;
      window.removeEventListener('hashchange', followLink);
    };
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [mode, side, navigation]);
  async function enter(which: Role) {
    setSide(which);
    setError('');
    setSigning(true);
    try {
      const keepTarget = target && which === side;
      if (!keepTarget && (which === 'developer' || target)) {
        clearIntent();
        setTarget('');
        setPending('');
      }
      sessionStorage.setItem(
        routeKey,
        which + (keepTarget ? '/' + target : '')
      );
      if (person) {
        setMode('account');
        setSigning(false);
        return;
      }
      await auth.signInWithRedirect();
    } catch {
      setError(
        'Could not open sign-in. Allow browser storage, then try again.'
      );
      setSigning(false);
    }
  }
  async function leave() {
    if (mode === 'account' || (mode === 'start' && person)) {
      setSigning(true);
      try {
        await auth.signOut();
      } catch {
        setSigning(false);
        setError('Sign-out failed. Please retry before leaving this device.');
        return;
      }
      setPerson(null);
    }
    clearIntent();
    setSigning(false);
    setTarget('');
    setPending('');
    setError('');
    setMode('start');
  }
  if (loading)
    return (
      <main className="restoring" role="status">
        Opening BriefReady…
      </main>
    );
  const demoRequests = demoBox.saved;
  function launchDemo(role: Role) {
    clearIntent();
    setSide(role);
    setError('');
    setPending('');
    const newest = demoRequests.slice().sort((a, b) => b.updated - a.updated);
    const next = role === 'developer' ? newest[0] : newest.find(needsAnswer);
    setTarget(next?.id ?? '');
    setMode('demo');
  }
  if (mode === 'demo' || (mode === 'account' && person))
    return (
      <Desk
        key={mode + side + navigation}
        side={side}
        demo={mode === 'demo'}
        samples={mode === 'demo' ? [...demoRequests, ...demoBox.examples] : []}
        saveDemo={demoBox.save}
        localDemo={demoBox.local}
        who={
          mode === 'demo'
            ? 'Demo'
            : person?.name || person?.email || 'Signed in'
        }
        target={target}
        code={mode === 'demo' ? '' : pending}
        onLeave={() => void leave()}
        exitError={error}
        onConsumed={() => {
          setPending('');
          setTarget('');
          clearIntent();
          try {
            sessionStorage.setItem(routeKey, side);
          } catch {}
        }}
      />
    );
  return (
    <Gateway
      pending={signing}
      signedIn={person ? person.name || person.email || 'Signed in' : undefined}
      linked={target || pending ? side : undefined}
      invite={!!pending}
      sampleCount={demoRequests.length}
      localDemo={demoBox.local}
      resetDemo={demoBox.reset}
      hasQuestions={demoRequests.some(needsAnswer)}
      error={error}
      enter={role => void enter(role)}
      logout={() => void leave()}
      back={() => {
        clearIntent();
        setPending('');
        setTarget('');
        setError('');
      }}
      demo={launchDemo}
    />
  );
}
