import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, screen, within } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { DiffViewer, diffLines, diffWords, type DiffHunk } from '../components/diff-viewer'

const lines = (n: number, prefix = 'line') => Array.from({ length: n }, (_, i) => `${prefix} ${i + 1}`)

const OLD = ['export default {', "  theme: 'light',", '  radius: 1,', '  legacyTokens: true,', '}'].join('\n')
const NEW = ['export default {', "  theme: 'dark',", '  radius: 1,', "  density: 'compact',", '}'].join('\n')

const kinds = (old: string, next: string) => diffLines(old, next).map((l) => `${l.kind[0]}${l.oldNumber ?? '-'}/${l.newNumber ?? '-'} ${l.text}`)

describe('diffLines', () => {
  it('diffs lines with numbers on each side, deletions before insertions', () => {
    expect(kinds(OLD, NEW)).toEqual([
      'c1/1 export default {',
      "r2/-   theme: 'light',",
      "a-/2   theme: 'dark',",
      'c3/3   radius: 1,',
      'r4/-   legacyTokens: true,',
      "a-/4   density: 'compact',",
      'c5/5 }',
    ])
  })

  it('handles empty sides, identical text and a trailing newline', () => {
    expect(diffLines('', '')).toEqual([])
    expect(kinds('', 'a\nb')).toEqual(['a-/1 a', 'a-/2 b'])
    expect(kinds('a\nb', '')).toEqual(['r1/- a', 'r2/- b'])
    expect(kinds('a\nb\n', 'a\nb')).toEqual(['c1/1 a', 'c2/2 b'])
    expect(kinds('a\r\nb', 'a\nb')).toEqual(['c1/1 a', 'c2/2 b'])
    expect(kinds('\n', '')).toEqual(['r1/- '])
  })

  it('finds the shortest edit script (insertion in the middle, moved line)', () => {
    expect(kinds('a\nb\nc', 'a\nx\nb\nc')).toEqual(['c1/1 a', 'a-/2 x', 'c2/3 b', 'c3/4 c'])
    const d = diffLines('a\nb\nc\nd', 'b\nc\nd\na')
    expect(d.filter((l) => l.kind !== 'context')).toHaveLength(2)
    // Reassembling either side gives the input back.
    const pairs: [string, string][] = [
      ['a\nb\nc\na\nb\nb\na', 'c\nb\na\nb\na\nc'],
      [lines(30).join('\n'), [...lines(10), 'new', ...lines(20).slice(12)].join('\n')],
    ]
    for (const [a, b] of pairs) {
      const out = diffLines(a, b)
      expect(out.filter((l) => l.kind !== 'added').map((l) => l.text).join('\n')).toBe(a)
      expect(out.filter((l) => l.kind !== 'removed').map((l) => l.text).join('\n')).toBe(b)
    }
    // ABCABBA → CBABAC has an edit distance of 5.
    expect(diffLines('a\nb\nc\na\nb\nb\na', 'c\nb\na\nb\na\nc').filter((l) => l.kind !== 'context')).toHaveLength(5)
  })

  it('past the input cap, shows the whole file replaced', () => {
    const a = lines(3000, 'old').join('\n')
    const b = lines(3000, 'new').join('\n')
    const out = diffLines(a, b)
    expect(out.slice(0, 3000).every((l) => l.kind === 'removed')).toBe(true)
    expect(out.slice(3000).every((l) => l.kind === 'added')).toBe(true)
  })
})

describe('diffWords', () => {
  it('marks only the changed words, joining changes split by a space', () => {
    const pair = diffWords("  theme: 'light',", "  theme: 'dark',")!
    expect(pair[0]).toEqual([
      { text: "  theme: '", changed: false },
      { text: 'light', changed: true },
      { text: "',", changed: false },
    ])
    expect(pair[1].filter((s) => s.changed).map((s) => s.text)).toEqual(['dark'])
    const prose = diffWords('Refunds within 14 days of purchase.', 'Refunds within 30 calendar days of purchase.')!
    expect(prose[1].filter((s) => s.changed).map((s) => s.text)).toEqual(['30 calendar'])
  })

  it('leaves lines whole when they share too little or are too long', () => {
    expect(diffWords('const a = 1', 'return fetchEverything()')).toBeNull()
    expect(diffWords('x'.repeat(600), 'y'.repeat(600))).toBeNull()
  })
})

const region = (name: string) => screen.getByRole('region', { name })

describe('DiffViewer', () => {
  afterEach(() => vi.restoreAllMocks())

  it('renders a unified diff with a summary, signs read as words', () => {
    renderWithSatin(<DiffViewer filename="satin.config.ts" oldValue={OLD} newValue={NEW} />)
    expect(screen.getByText('2 additions, 2 deletions')).toBeTruthy()
    const body = region('satin.config.ts changes')
    expect(body.querySelectorAll('[data-line="added"]')).toHaveLength(2)
    expect(body.querySelectorAll('[data-line="removed"]')).toHaveLength(2)
    const added = body.querySelector('[data-line="added"]') as HTMLElement
    expect(within(added).getByText('added').className).toContain('sr-only')
    // The word that changed is marked; the rest of the line isn't.
    const marked = [...added.querySelectorAll<HTMLElement>('[data-word]')].map((s) => s.textContent)
    expect(marked).toEqual(['dark'])
    // "legacyTokens: true" against "density: 'compact'" shares too little to mark.
    const lastAdded = body.querySelectorAll('[data-line="added"]')[1]
    expect(lastAdded.querySelectorAll('[data-word]')).toHaveLength(0)
  })

  it('marks words only for runs with as many added as removed lines', () => {
    renderWithSatin(<DiffViewer oldValue={'a b c\nkeep'} newValue={'a x c\na y c\nkeep'} />)
    expect(document.querySelectorAll('[data-line] [data-word]')).toHaveLength(0)
  })

  it('wordDiff={false} marks nothing', () => {
    renderWithSatin(<DiffViewer oldValue={OLD} newValue={NEW} wordDiff={false} />)
    expect(document.querySelectorAll('[data-line] [data-word]')).toHaveLength(0)
  })

  it('collapses long unchanged runs and opens one in place, focusing its first line', async () => {
    const old = lines(20).join('\n')
    const next = lines(20).map((l, i) => (i === 9 ? 'changed 10' : l)).join('\n')
    const { user } = renderWithSatin(<DiffViewer filename="a.txt" oldValue={old} newValue={next} />)
    // Lines 1–6 and 14–20 fold; 7–9 and 11–13 stay as context.
    const folds = screen.getAllByRole('button', { name: /unchanged lines/ })
    expect(folds.map((b) => b.textContent)).toEqual(['Show 6 unchanged lines', 'Show 7 unchanged lines'])
    expect(screen.queryByText('line 1')).toBeNull()
    await user.click(folds[0])
    expect(screen.queryByRole('button', { name: 'Show 6 unchanged lines' })).toBeNull()
    expect(screen.getByText('line 1')).toBeTruthy()
    const first = screen.getByText('line 1').closest('[data-row]') as HTMLElement
    expect(document.activeElement).toBe(first)
    expect(first.tabIndex).toBe(-1)
    // From the keyboard too.
    screen.getByRole('button', { name: 'Show 7 unchanged lines' }).focus()
    await user.keyboard('{Enter}')
    expect(document.activeElement).toBe(screen.getByText('line 14').closest('[data-row]'))
  })

  it('puts each fold in reading and tab order between its neighbouring lines', async () => {
    const old = lines(20).join('\n')
    const next = lines(20).map((l, i) => (i === 9 ? 'changed 10' : l)).join('\n')
    const follows = (a: Element, b: Element) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    const row = (text: string) => screen.getByText(text).closest('[data-row]')!
    const { user, unmount } = renderWithSatin(<DiffViewer filename="a.txt" oldValue={old} newValue={next} showActions={false} />)
    const body = region('a.txt changes')
    const [top, bottom] = within(body).getAllByRole('button', { name: /unchanged lines/ })
    expect(follows(top, row('line 7'))).toBe(true)
    expect(follows(row('line 13'), bottom)).toBe(true)
    expect(follows(bottom, row('line 13'))).toBe(false)
    // Tab: the region, then its folds in order.
    await user.tab()
    expect(document.activeElement).toBe(body)
    await user.tab()
    expect(document.activeElement).toBe(top)
    await user.tab()
    expect(document.activeElement).toBe(bottom)
    unmount()
    // Split: in Before, between the same lines; After has none.
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(900)
    renderWithSatin(<DiffViewer filename="a.txt" oldValue={old} newValue={next} defaultView="split" showActions={false} />)
    const before = region('a.txt before')
    const folds = within(before).getAllByRole('button', { name: /unchanged lines/ })
    expect(folds).toHaveLength(2)
    expect(within(region('a.txt after')).queryAllByRole('button')).toHaveLength(0)
    const leftRow = (text: string) => within(before).getByText(text).closest('[data-row]')!
    expect(follows(folds[0], leftRow('line 7'))).toBe(true)
    expect(follows(leftRow('line 13'), folds[1])).toBe(true)
  })

  it('over the cap, shows each side\'s first 200 lines and opens the rest 200 at a time', async () => {
    // 150,000 lines: Math.max(...rows) would overflow the stack, and every row would render.
    const old = lines(75000, 'old').join('\n')
    const next = lines(75000, 'new').join('\n')
    const { user } = renderWithSatin(<DiffViewer filename="big.txt" oldValue={old} newValue={next} />)
    expect(screen.getByText('Too many changes to compare line by line, shown as replaced')).toBeTruthy()
    const body = region('big.txt changes')
    expect(body.querySelectorAll('[data-line="removed"]')).toHaveLength(200)
    expect(body.querySelectorAll('[data-line="added"]')).toHaveLength(200)
    expect(body.querySelectorAll('[data-word]')).toHaveLength(0)
    const more = within(body).getAllByRole('button', { name: 'Show 200 more lines' })
    expect(more).toHaveLength(2)
    // The removed side's fold sits after its 200th line, before the first added one.
    expect(screen.getByText('old 200').closest('[data-row]')!.compareDocumentPosition(more[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await user.click(more[0])
    expect(body.querySelectorAll('[data-line="removed"]')).toHaveLength(400)
    expect(document.activeElement).toBe(screen.getByText('old 201').closest('[data-row]'))
    expect(within(body).getAllByRole('button', { name: 'Show 200 more lines' })).toHaveLength(2)
  })

  it('updates rows in place when the content changes, without remounting the body', () => {
    const { rerender } = renderWithSatin(<DiffViewer filename="a.ts" oldValue={OLD} newValue={NEW} />)
    const body = region('a.ts changes')
    body.focus()
    rerender(<DiffViewer filename="a.ts" oldValue={OLD} newValue={`${NEW}\n// streamed`} />)
    expect(region('a.ts changes')).toBe(body)
    expect(document.activeElement).toBe(body)
    expect(screen.getByText('// streamed')).toBeTruthy()
  })

  it('keeps a single unchanged line rather than folding it, and honours context', () => {
    const old = lines(9).join('\n')
    const next = lines(9).map((l, i) => (i === 4 ? 'x' : l)).join('\n')
    renderWithSatin(<DiffViewer oldValue={old} newValue={next} />)
    expect(screen.queryByRole('button', { name: /unchanged/ })).toBeNull()
    renderWithSatin(<DiffViewer oldValue={old} newValue={next} context={1} />)
    expect(screen.getAllByRole('button', { name: /unchanged/ }).map((b) => b.textContent)).toEqual([
      'Show 3 unchanged lines',
      'Show 3 unchanged lines',
    ])
  })

  it('switches to split: Before and After regions, changes paired across', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(900)
    const onViewChange = vi.fn()
    const { user } = renderWithSatin(<DiffViewer filename="satin.config.ts" oldValue={OLD} newValue={NEW} onViewChange={onViewChange} />)
    await user.click(screen.getByRole('radio', { name: 'Split' }))
    expect(onViewChange).toHaveBeenCalledWith('split')
    const before = region('satin.config.ts before')
    const after = region('satin.config.ts after')
    expect(before.querySelectorAll('[data-line="removed"]')).toHaveLength(2)
    expect(before.querySelectorAll('[data-line="added"]')).toHaveLength(0)
    expect(after.querySelectorAll('[data-line="added"]')).toHaveLength(2)
    // Same number of rows on both sides.
    expect(before.firstElementChild!.children.length).toBe(after.firstElementChild!.children.length)
    // Scrolling one side scrolls the other.
    before.scrollLeft = 40
    before.dispatchEvent(new Event('scroll'))
    expect(after.scrollLeft).toBe(40)
  })

  it('offers split at the docs stage width (600px), not under 560px', async () => {
    const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600)
    const { user, unmount } = renderWithSatin(<DiffViewer filename="a.ts" oldValue={OLD} newValue={NEW} />)
    const split = screen.getByRole('radio', { name: 'Split' })
    expect(split.hasAttribute('aria-disabled')).toBe(false)
    expect(split.hasAttribute('aria-describedby')).toBe(false)
    await user.click(split)
    expect(region('a.ts before')).toBeTruthy()
    unmount()
    width.mockReturnValue(559)
    renderWithSatin(<DiffViewer filename="a.ts" oldValue={OLD} newValue={NEW} defaultView="split" />)
    expect(screen.getByRole('radio', { name: 'Split' }).getAttribute('aria-disabled')).toBe('true')
  })

  it('keeps the two split sides together: echoes and clamped writes never pull the other side back', () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(900)
    renderWithSatin(<DiffViewer filename="a.ts" oldValue={OLD} newValue={NEW} defaultView="split" />)
    const before = region('a.ts before')
    const after = region('a.ts after')
    const scroll = (el: HTMLElement) => el.dispatchEvent(new Event('scroll'))
    // Back to back: the After echo of 40 arrives after Before has moved on to 80.
    before.scrollLeft = 40
    scroll(before)
    expect(after.scrollLeft).toBe(40)
    before.scrollLeft = 80
    scroll(after)
    expect(before.scrollLeft).toBe(80)
    scroll(before)
    expect(after.scrollLeft).toBe(80)
    scroll(after)
    expect(before.scrollLeft).toBe(80)
    // After is narrower and stops at 100: its clamped echo leaves Before at 300.
    let afterLeft = after.scrollLeft
    Object.defineProperty(after, 'scrollLeft', {
      configurable: true,
      get: () => afterLeft,
      set: (v: number) => (afterLeft = Math.min(v, 100)),
    })
    before.scrollLeft = 300
    scroll(before)
    expect(after.scrollLeft).toBe(100)
    scroll(after)
    expect(before.scrollLeft).toBe(300)
    // A real scroll of After still leads.
    after.scrollLeft = 20
    scroll(after)
    expect(before.scrollLeft).toBe(20)
  })

  it('falls back to unified when narrow; Split stays focusable and says why', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(400)
    const onViewChange = vi.fn()
    const { user } = renderWithSatin(<DiffViewer filename="a.ts" oldValue={OLD} newValue={NEW} defaultView="split" onViewChange={onViewChange} />)
    expect(region('a.ts changes')).toBeTruthy()
    const split = screen.getByRole('radio', { name: 'Split' })
    expect(split.getAttribute('aria-disabled')).toBe('true')
    expect(split.hasAttribute('disabled')).toBe(false)
    // The reason is its description, not only the Tooltip; no hover or pressed fill.
    expect(document.getElementById(split.getAttribute('aria-describedby')!)?.textContent).toBe('Too narrow for side by side')
    expect(split.hasAttribute('data-disabled')).toBe(true)
    await user.click(split)
    expect(onViewChange).not.toHaveBeenCalled()
    expect(screen.queryByRole('region', { name: 'a.ts before' })).toBeNull()
    await user.click(screen.getByRole('radio', { name: 'Unified' }))
    await user.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(split)
    expect(await screen.findByRole('tooltip')).toBeTruthy()
    expect(screen.getAllByText('Too narrow for side by side').length).toBeGreaterThan(0)
  })

  it('wraps prose in one region; split wrap shares rows in one grid', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(900)
    const { rerender } = renderWithSatin(<DiffViewer filename="Refund policy.md" oldValue={'One.\nTwo.'} newValue={'One.\nTwo, three.'} wrap />)
    expect(region('Refund policy.md changes').querySelector('.whitespace-pre-wrap')).toBeTruthy()
    rerender(<DiffViewer filename="Refund policy.md" oldValue={'One.\nTwo.'} newValue={'One.\nTwo, three.'} wrap view="split" />)
    const grid = region('Refund policy.md changes')
    expect(grid.className).toContain('grid-cols-2')
    expect(screen.queryByRole('region', { name: 'Refund policy.md before' })).toBeNull()
    expect(grid.querySelectorAll('[data-line="removed"]')).toHaveLength(1)
    expect(grid.querySelectorAll('[data-line="added"]')).toHaveLength(1)
  })

  it('shows precomputed hunks with the gap between them', () => {
    const hunks: DiffHunk[] = [
      { oldStart: 3, newStart: 3, lines: [' c', '-d', '+D', ' e'] },
      { oldStart: 20, newStart: 20, lines: [' t', '+u', '\\ No newline at end of file'] },
    ]
    renderWithSatin(<DiffViewer hunks={hunks} filename="h.txt" />)
    expect(screen.getByText('2 additions, 1 deletion')).toBeTruthy()
    // Before the first hunk (lines 1–2) and between them (lines 6–19).
    expect(screen.getAllByText('2 unchanged lines').length).toBeGreaterThan(0)
    expect(screen.getAllByText('14 unchanged lines').length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /unchanged/ })).toBeNull()
  })

  it('copies the new version', async () => {
    const { user } = renderWithSatin(<DiffViewer oldValue={OLD} newValue={NEW} />)
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    await user.click(screen.getByRole('button', { name: 'Copy' }))
    expect(writeText).toHaveBeenCalledWith(NEW)
    expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy()
  })

  it('says when there are no changes, and when the input is over the cap', () => {
    renderWithSatin(<DiffViewer oldValue="" newValue="" />)
    expect(screen.getByText('No changes')).toBeTruthy()
    renderWithSatin(<DiffViewer oldValue={lines(3000, 'a').join('\n')} newValue={lines(3000, 'b').join('\n')} context={0} />)
    expect(screen.getByText('Too many changes to compare line by line, shown as replaced')).toBeTruthy()
  })

  it('shows meta under the header', () => {
    renderWithSatin(<DiffViewer oldValue="a" newValue="b" meta="Edited by Assistant" />)
    expect(screen.getByText('Edited by Assistant')).toBeTruthy()
  })

  it('takes its words from labels', () => {
    renderWithSatin(<DiffViewer filename="a.ts" oldValue={lines(12).join('\n')} newValue={[...lines(11), 'x'].join('\n')} />, {
      labels: {
        diffViewerSummary: (a: number, r: number) => `${a} dodane, ${r} usunięte`,
        diffViewerShowUnchanged: (n: number) => `Pokaż ${n} linii`,
        diffViewerRegion: (f?: string) => `Zmiany w ${f}`,
        added: 'dodano',
      },
    })
    expect(screen.getByText('1 dodane, 1 usunięte')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Pokaż 8 linii' })).toBeTruthy()
    expect(within(region('Zmiany w a.ts')).getByText('dodano')).toBeTruthy()
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(900)
    const old = lines(20).join('\n')
    const next = lines(20).map((l, i) => (i === 9 ? 'changed 10' : l)).join('\n')
    renderWithSatin(
      <>
        <DiffViewer filename="a.txt" oldValue={old} newValue={next} meta="Edited by Assistant" />
        <DiffViewer filename="b.txt" oldValue={old} newValue={next} defaultView="split" />
        <DiffViewer filename="c.md" oldValue={old} newValue={next} defaultView="split" wrap />
      </>,
      { theme },
    )
    await act(async () => {})
    await expectNoAxeViolations()
  })
})
