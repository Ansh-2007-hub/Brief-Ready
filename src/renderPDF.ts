import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import regularURL from '@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff?inline'
import boldURL from '@fontsource/noto-sans/files/noto-sans-latin-700-normal.woff?inline'
import hindiURL from '@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-400-normal.woff?inline'
import { blocks } from './shared/export'
import type { Draft } from './shared/draft'

// Export the current edits on the device without uploading the user's changes.
export async function renderPDF(draft: Draft) {
  const doc = await PDFDocument.create()
  doc.setTitle(draft.title)
  doc.setAuthor('BriefReady')
  doc.registerFontkit(fontkit)
  async function embed(url: string) {
    const bytes = Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0))
    return doc.embedFont(bytes, { subset: true })
  }
  const [regular, bold, hindi] = await Promise.all([regularURL, boldURL, hindiURL].map(embed))
  const ink = rgb(0.07, 0.09, 0.16)
  const accent = rgb(0.32, 0.26, 0.62)
  const detail = rgb(0.27, 0.31, 0.4)
  const width = 595
  let page: PDFPage
  let y = 0
  function begin() {
    page = doc.addPage([width, 842])
    page.drawRectangle({ x: 0, y: 791, width, height: 51, color: ink })
    page.drawText('BriefReady', { x: 43, y: 809, font: bold, size: 14, color: rgb(1, 1, 1) })
    page.drawText('DRAFT   /   ' + doc.getPageCount(), {
      x: 474,
      y: 811,
      font: bold,
      size: 10,
      color: rgb(0.82, 0.81, 1),
    })
    y = 758
  }
  begin()
  for (const b of blocks(draft)) {
    const title = b.kind === 'title'
    const heading = b.kind === 'heading'
    const row = b.kind === 'row'
    const size = title ? 19 : heading ? 13 : b.kind === 'evidence' ? 9 : 11
    const x = title || heading || b.kind === 'source' ? 43 : 61
    const color = heading ? accent : row || title ? ink : detail
    const step = size * 1.53
    if (heading) y -= 8
    if (y < (heading ? 95 : 52)) begin()
    let first = true
    for (const paragraph of b.text.replace(/\r\n?/g, '\n').split('\n')) {
      let used = 0
      let runs: { font: PDFFont; text: string; w: number }[] = []
      function line() {
        if (y < 52) begin()
        if (row && first) {
          if (b.checked === undefined) page.drawCircle({ x: 48, y: y + 4, size: 1.8, color: accent })
          else {
            page.drawRectangle({
              x: 43,
              y: y - 1,
              width: 10,
              height: 10,
              borderWidth: 1,
              borderColor: accent,
            })
            if (b.checked) page.drawText('x', { x: 45, y: y + 1, font: bold, size: 10, color: accent })
          }
        }
        let at = x
        for (const run of runs) {
          page.drawText(run.text, { x: at, y, font: run.font, size, color })
          at += run.w
        }
        y -= step
        used = 0
        runs = []
        first = false
      }
      function word(text: string) {
        const font = /[\u0900-\u097f₹]/u.test(text) ? hindi : heading || title ? bold : regular
        const w = font.widthOfTextAtSize(text, size)
        if (w > width - x - 47 && Array.from(text).length > 1) {
          for (const c of text) word(c)
          return
        }
        if (used && used + w > width - x - 47) line()
        if (!used && !text.trim()) return
        const last = runs[runs.length - 1]
        if (last?.font === font) {
          last.text += text
          last.w += w
        } else runs.push({ text, font, w })
        used += w
      }
      for (const token of paragraph
        .replace(/\t/g, '  ')
        .match(/[\u0900-\u097f₹]+|[^\s\u0900-\u097f₹]+|\s+/gu) ?? [])
        word(token)
      line()
    }
    y -= row || heading ? 4 : 2
  }
  const bytes = await doc.save()
  return new Blob([new Uint8Array(bytes)], { type: 'application/pdf' })
}
