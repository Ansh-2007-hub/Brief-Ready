import { rows, type Draft, type Row } from './draft'
export type Block = {
  kind: 'title' | 'heading' | 'source' | 'detail' | 'row' | 'evidence'
  text: string
  checked?: boolean
}
export function blocks(draft: Draft) {
  const items = rows(draft)
  const out: Block[] = [
    { kind: 'title', text: draft.title + (draft.title === draft.baseline.title ? '' : ' (edited)') },
    { kind: 'heading', text: 'Original request' },
    { kind: 'source', text: draft.baseline.original },
  ]
  function section(title: string, include: (r: Row) => boolean) {
    const matches = items.filter(include)
    if (!matches.length) return
    out.push({ kind: 'heading', text: title })
    for (const r of matches) {
      const suffix =
        r.origin === 'added' ? ' (added by you)' : r.origin === 'edited' ? ' (edited by you)' : ''
      out.push({ kind: 'row', text: r.text + suffix, checked: r.checked })
      if (r.reason && r.origin === 'source') out.push({ kind: 'detail', text: r.reason })
      if (r.evidence)
        out.push({
          kind: 'evidence',
          text: (r.origin === 'source' ? 'Source' : 'Original context') + ' “' + r.evidence.quote + '”',
        })
    }
  }
  section('Confirmed requirements', (r) => r.section === 'confirmed' && r.origin === 'source')
  section('Your proposed changes', (r) => r.section === 'confirmed' && r.origin !== 'source')
  section('Unclear wording', (r) => r.section === 'unclear')
  section('Missing decisions', (r) => r.section === 'missing')
  section('Excluded', (r) => r.section === 'boundaries' && r.boundary === 'excluded')
  section('Possible later work', (r) => r.section === 'boundaries' && r.boundary === 'future')
  section('Deliverables', (r) => r.section === 'deliverables')
  section('Client questions', (r) => r.section === 'questions')
  return out
}
// Escape source content before adding Markdown syntax. Keep user line breaks
// inside the quote or list item so content cannot create new document sections.
function safe(s: string) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/[\\\x60*_{}[\]()#+.!|~=-]/g, '\\$&')
    .replace(/\r\n?/g, '\n')
}
export function markdown(d: Draft) {
  return (
    blocks(d)
      .map((b) => {
        const value = safe(b.text)
        if (b.kind === 'source') return '> ' + value.replace(/\n/g, '\n> ')
        if (b.kind === 'title') return '# ' + value.replace(/\n/g, ' ')
        if (b.kind === 'heading') return '## ' + value
        const prefix =
          b.kind !== 'row' ? '  ' : b.checked === undefined ? '- ' : b.checked ? '- [x] ' : '- [ ] '
        return prefix + value.replace(/\n/g, '  \n  ')
      })
      .join('\n\n') + '\n'
  )
}
