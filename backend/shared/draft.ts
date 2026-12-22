import { ReviewSchema, type Review, type Evidence } from './contract'

export const sections = [
  'confirmed',
  'unclear',
  'missing',
  'boundaries',
  'deliverables',
  'questions',
] as const
export type Section = (typeof sections)[number]
export type Origin = 'source' | 'edited' | 'added'
type Addition = { id: string; section: Section; text: string; boundary?: 'excluded' | 'future' }
type Change = { text?: string; removed?: boolean; checked?: boolean }
export type Draft = {
  readonly baseline: Review
  readonly title: string
  readonly additions: readonly Addition[]
  readonly changes: Readonly<Record<string, Change>>
}
export type Row = Addition & {
  origin: Origin
  evidence?: Evidence
  checked?: boolean
  reason?: string
  links?: string[]
}

function freeze<T>(x: T): T {
  if (x && typeof x === 'object') {
    for (const child of Object.values(x)) freeze(child)
    Object.freeze(x)
  }
  return x
}
export function createDraft(review: Review): Draft {
  // Parsing creates a separate copy. Freezing never mutates the caller's review.
  const baseline = freeze(ReviewSchema.parse(review))
  return { baseline, title: baseline.title, additions: [], changes: {} }
}
function clean(text: string) {
  if (!text.trim() || text.length > 800) throw RangeError('Enter between 1 and 800 characters')
  return text.trim()
}

export function rows(draft: Draft): Row[] {
  const visible = new Map<string, Row>()
  for (const section of sections) {
    for (const item of draft.baseline[section]) {
      const c = draft.changes[item.id] ?? {}
      if (c.removed) continue
      const links =
        'confirmedIds' in item ? item.confirmedIds : 'issueIds' in item ? item.issueIds : undefined
      if (links?.some((id) => !visible.has(id))) continue
      const parent = links?.length === 1 ? visible.get(links[0]) : undefined
      const mirrored =
        section === 'deliverables' &&
        parent?.origin === 'edited' &&
        draft.baseline.confirmed.some(
          (f) => f.id === parent.id && 'text' in item && item.text === f.text,
        )
      const text = 'decision' in item ? item.decision : item.text
      const boundary =
        'kind' in item && (item.kind === 'excluded' || item.kind === 'future') ? item.kind : undefined
      visible.set(item.id, {
        id: item.id,
        section,
        boundary,
        links,
        text: c.text ?? (mirrored ? parent!.text : text),
        origin: c.text || mirrored ? 'edited' : 'source',
        evidence: 'evidence' in item ? item.evidence : undefined,
        reason: 'reason' in item ? item.reason : undefined,
        checked: section === 'deliverables' ? (c.checked ?? false) : undefined,
      })
    }
  }
  for (const item of draft.additions) {
    const c = draft.changes[item.id] ?? {}
    if (!c.removed)
      visible.set(item.id, {
        ...item,
        origin: 'added',
        text: c.text ?? item.text,
        checked: item.section === 'deliverables' ? (c.checked ?? false) : undefined,
      })
  }
  return [...visible.values()]
}
export function editTitle(draft: Draft, title: string): Draft {
  if (title.length > 160) throw RangeError('Title too long')
  return { ...draft, title: clean(title) }
}
export function addItem(
  draft: Draft,
  section: Section,
  text: string,
  boundary?: 'excluded' | 'future',
): Draft {
  if (section === 'boundaries' && !boundary) throw Error('Choose excluded or future')
  const item = { id: 'manual-' + (draft.additions.length + 1), section, text: clean(text), boundary }
  return { ...draft, additions: [...draft.additions, item] }
}
function change(draft: Draft, id: string, patch: Change): Draft {
  const row = rows(draft).find((r) => r.id === id)
  if (!row || ('checked' in patch && row.section !== 'deliverables')) throw Error('Invalid draft action')
  return { ...draft, changes: { ...draft.changes, [id]: { ...draft.changes[id], ...patch } } }
}
export const editItem = (draft: Draft, id: string, text: string) =>
  change(draft, id, { text: clean(text) })
export const removeItem = (draft: Draft, id: string) => change(draft, id, { removed: true })
export const checkItem = (draft: Draft, id: string, checked: boolean) => change(draft, id, { checked })

export function formatQuestions(draft: Draft): string {
  const questions = rows(draft).filter((x) => x.section === 'questions')
  if (!questions.length) return ''
  return [
    'Hi! Could you clarify a few details about the project?',
    '',
    ...questions.map((q, i) => i + 1 + '. ' + q.text),
    '',
    'Thank you!',
  ].join('\n')
}

export function formatBrief(draft: Draft): string {
  const items = rows(draft)
  const output = [
    draft.title + (draft.title !== draft.baseline.title ? ' [Edited by you]' : ''),
    '',
    'Original request',
    draft.baseline.original,
  ]
  function group(name: string, filter: (item: Row) => boolean) {
    const matches = items.filter(filter)
    if (!matches.length) return
    output.push('', name)
    for (const row of matches) {
      const bullet = row.checked === undefined ? '- ' : row.checked ? '[x] ' : '[ ] '
      const note =
        row.origin === 'added' ? ' [Added by you]' : row.origin === 'edited' ? ' [Edited by you]' : ''
      const open = row.section === 'missing' || row.section === 'unclear'
      output.push(bullet + row.text + note + (open ? ' (To be confirmed)' : ''))
      if (row.reason && row.origin === 'source') output.push('  ' + row.reason)
      if (row.evidence)
        output.push(
          '  ' +
            (row.origin === 'edited' ? 'Original context' : 'Source') +
            ' “' +
            row.evidence.quote +
            '”',
        )
    }
  }
  group('Confirmed requirements', (x) => x.section === 'confirmed' && x.origin === 'source')
  group('Your proposed changes', (x) => x.section === 'confirmed' && x.origin !== 'source')
  group('Unclear wording', (x) => x.section === 'unclear')
  group('Missing decisions', (x) => x.section === 'missing')
  group('Excluded', (x) => x.boundary === 'excluded' && x.section === 'boundaries')
  group('Possible later work', (x) => x.boundary === 'future' && x.section === 'boundaries')
  group('Deliverables', (x) => x.section === 'deliverables')
  group('Client questions', (x) => x.section === 'questions')
  return output.join('\n')
}
