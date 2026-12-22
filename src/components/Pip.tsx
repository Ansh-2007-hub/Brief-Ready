'use client';

export type PipPose = 'wave' | 'think' | 'ready' | 'celebrate';

const POSES: Record<PipPose, { src: string; className: string }> = {
  wave: {
    src: import.meta.env.BASE_URL + 'resources/pip-waving.webp',
    className: 'pip-wave',
  },
  think: {
    src: import.meta.env.BASE_URL + 'resources/pip-thinking.webp',
    className: 'pip-think',
  },
  ready: {
    src: import.meta.env.BASE_URL + 'resources/pip-waving.webp',
    className: 'pip-ready',
  },
  celebrate: {
    src: import.meta.env.BASE_URL + 'resources/pip-waving.webp',
    className: 'pip-celebrate',
  },
};

export default function Pip({
  pose,
  size = 'md',
}: {
  pose: PipPose;
  size?: 'md' | 'sm';
}) {
  const p = POSES[pose];
  return (
    <img
      className={`pip ${p.className}${size === 'sm' ? ' pip-sm' : ''}`}
      src={p.src}
      alt=""
    />
  );
}

export function PipPaper({
  text,
  action,
  onAction,
}: {
  text: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="pip-paper">
      <p>{text}</p>
      {action && onAction && (
        <button type="button" className="btn small" onClick={onAction}>
          {action}
        </button>
      )}
    </div>
  );
}

export type Preference = 'auto' | 'still' | 'hide';
export function PipColors() {
  // Tint only the cool paper folds and blend the dark photo background into the desk.
  return (
    <svg
      aria-hidden="true"
      style={{ position: 'absolute', width: 0, height: 0 }}
    >
      <defs>
        <filter id="paper-tone" colorInterpolationFilters="sRGB">
          <feColorMatrix
            in="SourceGraphic"
            type="matrix"
            values="-1 1 0 0 0  -1 1 0 0 0  -1 1 0 0 0  0 0 0 0 1"
            result="mint"
          />
          <feColorMatrix
            in="mint"
            type="matrix"
            values=".38 0 0 0 0  0 0 0 0 0  .48 0 0 0 0  0 0 0 0 1"
            result="tint"
          />
          <feComposite
            in="SourceGraphic"
            in2="tint"
            operator="arithmetic"
            k2="1"
            k3="1"
            result="colored"
          />
          <feColorMatrix
            in="colored"
            type="matrix"
            values="1 0 0 0 0  0 -1 0 0 1  0 0 1 0 0  0 0 0 0 1"
            result="inverted"
          />
          <feColorMatrix
            in="mint"
            type="matrix"
            values="0 0 0 0 0  .72 0 0 0 0  0 0 0 0 0  0 0 0 0 1"
            result="reduce"
          />
          <feComposite
            in="inverted"
            in2="reduce"
            operator="arithmetic"
            k2="1"
            k3="1"
          />
          <feColorMatrix
            type="matrix"
            values="1 0 0 0 0  0 -1 0 0 1  0 0 1 0 0  0 0 0 0 1"
          />
        </filter>
      </defs>
    </svg>
  );
}
