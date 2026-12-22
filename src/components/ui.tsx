'use client';
import { useEffect, useRef, useId, type ReactNode } from 'react';
import { api } from '@appdeploy/client';

const icons = {
  play: 'M7 4l13 8L7 20z',
  chat: 'M3 4h18v13H10l-5 4v-4H3zM8 9h8m-8 4h5',
  bread:
    'M3 13a9 9 0 0118 0v4a2 2 0 01-2 2H5a2 2 0 01-2-2zM6 7l3 4m1-6 3 4m2-4 3 4',
  pen: 'M4 15 16 3l5 5L9 20l-6 1zM13 6l5 5M4 15l5 5',
  video: 'M3 5h18v14H3zM3 9h18M6 5l2 4m3-4 2 4m3-4 2 4',
  clinic: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 11v5m0-9v.8',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  refresh: 'M20 10a8 8 0 1 0 0 5m0-11v6h-6',
  panel: 'M3 4h18v16H3zM9 4v16M15 9l-3 3 3 3',
  switch: 'M3 8h17l-4-4M21 16H4l4 4',
  mail: 'M3 5h18v14H3zM3 5l9 8 9-8',
  copy: 'M8 8h12v13H8z M4 16H3V3h12v1',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  branch:
    'M4 20v-3a5 5 0 0 1 5-5h5a5 5 0 0 0 5-5V3m-4 4 4-4 4 4M4 19V4m-3 3 3-3 3 3',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  folder: 'M3 5h7l2 3h9v11H3z',
  close: 'M5 5l14 14M19 5 5 19',
  undo: 'M8 5 3 10l5 5M3 10h12a6 6 0 0 1 0 12',
  save: 'M5 3h14v18l-7-5-7 5z',
  paste: 'M8 5H5v16h14V5h-3M9 3h6v4H9zM9 11h6m-6 5h4',
  pip: 'M3 5v14h18V9l-5-4H3zm13 0v5h5M8 11v2m5-2v2M9 16q2 1 3 0',
  sample: 'M5 3h14v18H5zM9 8h6m-6 4h6m-6 4h3',
  jump: 'M5 19 18 6H8m10 0v10',
  plus: 'M4 12h16M12 4v16',
};
export function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icons[name]} />
    </svg>
  );
}
export function Modal({
  title,
  close,
  children,
  wide = false,
  locked = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
  locked?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const modal = ref.current!;
    modal.showModal();
    return () => modal.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={'modal' + (wide ? ' wide' : '')}
      aria-labelledby={id}
      onCancel={e => {
        e.preventDefault();
        if (!locked) close();
      }}
      onClick={e => {
        if (e.target === e.currentTarget && !locked) close();
      }}
    >
      <div className="modal-content">
        <header>
          <h2 id={id}>{title}</h2>
          <button
            className="btn ghost close"
            disabled={locked}
            type="button"
            aria-label="Close"
            onClick={close}
          >
            <Icon name="close" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export async function post<T = unknown>(
  action: 'review',
  data: unknown,
  signal: AbortSignal
): Promise<T> {
  if (signal.aborted) throw new Error('Cancelled');
  let timer: ReturnType<typeof setTimeout> | undefined;
  let cancel: () => void = () => {};
  const interrupt = new Promise<never>((_, reject) => {
    cancel = () => reject(new Error('Cancelled'));
    signal.addEventListener('abort', cancel, { once: true });
    timer = setTimeout(() => reject(new Error('Deadline exceeded')), 22000);
  });
  try {
    const response = await Promise.race([
      api.post('/api/' + action, data),
      interrupt,
    ]);
    if (response.data?.error) throw new Error('Request failed');
    return response.data;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', cancel);
  }
}
export function explain(e: unknown) {
  const status = (e as { response?: { status?: number } })?.response?.status;
  if (status === 429) return 'Too many reviews. Please try again in a minute.';
  if (status === 400 || status === 413)
    return 'Check your request and its length, then try again.';
  return 'Could not complete the review. Your text is still here. Please try again.';
}
export function download(data: Blob, name: string) {
  const href = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = href;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href), 30000);
}
