import { api } from '@appdeploy/client';

export type Role = 'client' | 'developer';
export type Summary = {
  id: string;
  title: string;
  client: string;
  developer: string;
  updated: number;
  revision: number;
  waiting?: boolean;
};
export type Thread = Summary & {
  original: string;
  created: number;
  messages: {
    id: string;
    sender: Role;
    text: string;
    at: number;
    update?: boolean;
    decision?: 'accept' | 'keep';
  }[];
};
export type Page = { items: Summary[]; after?: string };
export type Delivery = 'demo' | 'accepted' | 'unavailable' | 'saved';
export type ReviewContext = {
  original: string;
  client: string;
  waiting: boolean;
  demo: boolean;
  onSend: (text: string) => Promise<void>;
  onPolish?: (text: string) => Promise<string>;
};

export async function desk<T>(
  route:
    | 'link'
    | 'check'
    | 'open'
    | 'submit'
    | 'list'
    | 'message'
    | 'scope'
    | 'polish',
  body: object
): Promise<T> {
  try {
    const result = await api.post('/api/desk/' + route, body);
    return result.data;
  } catch (reason) {
    const e = reason as {
      response?: {
        status?: number;
        data?: { error?: string; message?: string };
      };
    };
    const data = e.response?.data;
    if (e.response?.status === 401)
      throw Error('Sign in again to open your requests.');
    if (e.response?.status === 429)
      throw Error('The usage limit was reached. Try again later.');
    const msg = data?.error || data?.message;
    if (typeof msg === 'string' && msg.length < 180) throw Error(msg);
    throw Error(
      route === 'polish'
        ? 'AI is unavailable. Keep editing your original message.'
        : 'Could not complete this action. Check your connection and retry.'
    );
  }
}
export function demoRequest(
  id: string,
  original: string,
  client = 'Demo client',
  created = Date.now()
): Thread {
  return {
    id,
    original,
    client,
    developer: 'Demo developer',
    created,
    updated: created,
    revision: 0,
    messages: [],
    title: original.replace(/\s+/g, ' ').slice(0, 90),
  };
}
export function sampleThreads() {
  const now = Date.now();
  return [
    demoRequest(
      'demo-film',
      'We need a short product video with captions and music. Launching next month.',
      'Mira · Demo',
      now - 7200000
    ),
    demoRequest(
      'demo-studio',
      'Design a logo for our photography studio. We need something premium. No website.',
      'Aman · Demo',
      now - 86400000
    ),
  ];
}
// Inbox summaries written before project updates used alternating turn numbers.
export function needsAnswer(r: Summary) {
  return r.waiting ?? r.revision % 2 === 1;
}
export function status(r: Summary, side: Role) {
  if (!r.revision) return side === 'client' ? 'Sent' : 'New';
  if (needsAnswer(r))
    return side === 'client' ? 'Reply needed' : 'Awaiting client';
  return side === 'client' ? 'Answered' : 'Client replied';
}
export function friendly(error: unknown) {
  return error instanceof Error ? error.message : 'Please try again.';
}
