'use client'

import * as React from 'react'
import { ArrowSeparateVertical, Check, Copy } from 'iconoir-react'
import { Badge } from '@uisatin/ui/badge'
import { Button } from '@uisatin/ui/button'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'
import { SegmentedControl, SegmentedControlSegment } from '@uisatin/ui/segmented-control'
import { Tooltip } from '@uisatin/ui/tooltip'

/**
 * Diff viewer: what changed in one file, for someone deciding whether to accept it (a teammate's
 * or an agent's edit to a config, a component, a policy). CodeBlock's `view="diff"` shows a
 * short, already-made diff inside docs; this one computes the diff and is built for reviewing.
 *
 * - `oldValue` / `newValue`: the diff is worked out here, line by line (Myers), with no
 *   dependency. Past 5,000 lines between the two, or 1,000 changed lines, it stops comparing and
 *   shows the whole file replaced, with a line saying so: each side's first 200 lines, then a
 *   "Show 200 more lines" row that opens the next 200 the way a fold does. Or pass `hunks`, a unified diff's
 *   hunks (`{ oldStart, newStart, lines }`, each line starting with "+", "-" or a space), which
 *   wins over the values; the lines between hunks read "12 unchanged lines" and don't open.
 * - Rows are CodeBlock's diff rows: Geist Mono 13/20, 24 high, 16px side padding, a
 *   right-aligned number column (20px, wider for longer numbers) 8px from an 8px sign column;
 *   added rows on status green bg with green numbers and "+", removed on status red bg with red
 *   numbers and "−". Unchanged numbers are text/subtle. The sign is hidden from screen
 *   readers, which hear "added" or "removed" instead.
 * - `wordDiff` (on by default): when a run of removed lines is followed by as many added lines,
 *   each pair marks the words that changed with a stronger tint of the same status colour. A pair
 *   that shares too little (under 40% of its characters) or is over 500 characters is left
 *   whole, as is a run with unequal counts.
 * - `context` (3) unchanged lines stay around each change; longer runs collapse into a full-width
 *   "Show 12 unchanged lines" row. Pressing it puts the lines in its place (they fade in, nothing
 *   slides) and moves focus to the first of them. It sits in the DOM between its neighbouring lines
 *   (in split, in Before), so it is read and tabbed to in place.
 * - `view` / `defaultView`: "unified" (old and new numbers side by side, one column of lines) or
 *   "split" (Before on the left, After on the right, changes paired across). Under 560px wide
 *   (each side then keeps about 26 characters of code next to its numbers) split shows unified,
 *   and the Split segment says why in a Tooltip and in its description (`aria-disabled`, still
 *   focusable, no hover or pressed fill). In code mode each side is a focusable region that
 *   scrolls sideways, and the two scroll together.
 * - `wrap`: prose (a policy, an offer, docs). Lines wrap in the proportional font, nothing
 *   scrolls sideways, and in split the two sides share each row's height.
 * - Header: file icon, `filename`, "+8 −3" badges (read as "8 additions, 3 deletions"), the view
 *   switch and Copy, which copies the new version (CodeBlock's Copy). Under 480px the header
 *   takes two rows: the file and its badges, then the view switch and Copy. `meta` adds a line
 *   under the header ("Edited by Assistant").
 *
 * No syntax colours. Every word is in SatinLabels. Other props, `ref` included, go to the root `div`.
 */

/** The words Diff viewer says on its own. They join SatinLabels, so the app translates them there. */
export const diffViewerLabels = {
  /** The view switch's name. */
  diffViewerView: 'Diff view',
  diffViewerUnified: 'Unified',
  diffViewerSplit: 'Split',
  /** The Split segment's Tooltip while the viewer is too narrow for two sides. */
  diffViewerSplitTooNarrow: 'Too narrow for side by side',
  /** Read in place of the "+8 −3" badges. */
  diffViewerSummary: (added: number, removed: number): string =>
    `${added} ${added === 1 ? 'addition' : 'additions'}, ${removed} ${removed === 1 ? 'deletion' : 'deletions'}`,
  /** The unified view's region (and the wrapped split's): "satin.config.ts changes". */
  diffViewerRegion: (filename?: string): string => (filename ? `${filename} changes` : 'Changes'),
  /** The split view's left region in code mode. */
  diffViewerBefore: (filename?: string): string => (filename ? `${filename} before` : 'Before'),
  /** The split view's right region in code mode. */
  diffViewerAfter: (filename?: string): string => (filename ? `${filename} after` : 'After'),
  /** The row that opens a collapsed run. */
  diffViewerShowUnchanged: (count: number): string => `Show ${count} unchanged ${count === 1 ? 'line' : 'lines'}`,
  /** Over the input cap, after the lines of a side shown so far: the next lines of that side. */
  diffViewerShowMore: (count: number): string => `Show ${count} more ${count === 1 ? 'line' : 'lines'}`,
  /** Between precomputed hunks, where the lines aren't there to show. */
  diffViewerHidden: (count: number): string => `${count} unchanged ${count === 1 ? 'line' : 'lines'}`,
  /** Both values empty, or no hunks. */
  diffViewerNoChanges: 'No changes',
  /** Over the input cap: the file is shown as replaced. */
  diffViewerTooLarge: 'Too many changes to compare line by line, shown as replaced',
}

type DiffViewerLabels = typeof diffViewerLabels
declare module '@uisatin/ui/labels' {
  interface SatinLabelSet extends DiffViewerLabels {}
}

export type DiffView = 'unified' | 'split'
export type DiffLineKind = 'context' | 'added' | 'removed'

/** One line of a diff. A removed line has only `oldNumber`, an added one only `newNumber`. */
export interface DiffLine {
  kind: DiffLineKind
  text: string
  oldNumber?: number
  newNumber?: number
}

/** A hunk of a unified diff: where it starts on each side, and its lines with "+", "-" or " " first. */
export interface DiffHunk {
  oldStart: number
  newStart: number
  lines: string[]
}

/** A piece of a line in a word diff; `changed` pieces are marked. */
export interface DiffSegment {
  text: string
  changed: boolean
}

// ---- Diffing -----------------------------------------------------------------------------------

/** Lines (old + new, after the common start and end) past which the diff gives up. */
const MAX_LINES = 5000
/** Changed lines past which the diff gives up. Keeps the trace under ~1M numbers. */
const MAX_EDITS = 1000
/** Characters per line past which a pair gets no word diff. */
const MAX_WORD_LINE = 500
const MAX_WORD_EDITS = 200

const EQUAL = 0
const DELETE = 1
const INSERT = 2
type Op = typeof EQUAL | typeof DELETE | typeof INSERT

/**
 * Myers' O(ND) diff of two sequences, trimmed of their common start and end first. Null when it
 * would take more than `maxEdits` edits. Within each run of edits, deletions come first.
 */
function myers<T>(a: readonly T[], b: readonly T[], maxEdits: number, maxLength = Infinity): Op[] | null {
  let start = 0
  while (start < a.length && start < b.length && a[start] === b[start]) start++
  let endA = a.length
  let endB = b.length
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--
    endB--
  }
  const n = endA - start
  const m = endB - start
  if (n + m > maxLength) return null
  const middle: Op[] = []
  if (n === 0 || m === 0) {
    for (let i = 0; i < n; i++) middle.push(DELETE)
    for (let i = 0; i < m; i++) middle.push(INSERT)
  } else {
    const limit = Math.min(n + m, maxEdits)
    const off = limit + 2
    const v = new Int32Array(2 * limit + 5)
    // trace[d] is V as it stood before step d, for k from -d-1 to d+1 (index k + d + 1).
    const trace: Int32Array[] = []
    let found = -1
    search: for (let d = 0; d <= limit; d++) {
      trace.push(v.slice(off - d - 1, off + d + 2))
      for (let k = -d; k <= d; k += 2) {
        let x = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? v[off + k + 1] : v[off + k - 1] + 1
        let y = x - k
        while (x < n && y < m && a[start + x] === b[start + y]) {
          x++
          y++
        }
        v[off + k] = x
        if (x >= n && y >= m) {
          found = d
          break search
        }
      }
    }
    if (found < 0) return null
    const back: Op[] = []
    let x = n
    let y = m
    for (let d = found; d > 0; d--) {
      const before = trace[d]
      const at = (k: number) => before[k + d + 1]
      const k = x - y
      const prevK = k === -d || (k !== d && at(k - 1) < at(k + 1)) ? k + 1 : k - 1
      const prevX = at(prevK)
      const prevY = prevX - prevK
      while (x > prevX && y > prevY) {
        back.push(EQUAL)
        x--
        y--
      }
      back.push(x === prevX ? INSERT : DELETE)
      x = prevX
      y = prevY
    }
    for (; x > 0; x--) back.push(EQUAL)
    middle.push(...back.reverse())
  }
  const ops: Op[] = []
  for (let i = 0; i < start; i++) ops.push(EQUAL)
  // Each run of edits reads as its deletions, then its insertions.
  for (let i = 0; i < middle.length; ) {
    if (middle[i] === EQUAL) {
      ops.push(EQUAL)
      i++
      continue
    }
    let j = i
    let inserts = 0
    while (j < middle.length && middle[j] !== EQUAL) {
      if (middle[j] === INSERT) inserts++
      j++
    }
    for (let c = 0; c < j - i - inserts; c++) ops.push(DELETE)
    for (let c = 0; c < inserts; c++) ops.push(INSERT)
    i = j
  }
  for (let i = endA; i < a.length; i++) ops.push(EQUAL)
  return ops
}

function splitLines(value: string): string[] {
  if (value === '') return []
  return value.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n')
}

function lineDiff(oldValue: string, newValue: string): { lines: DiffLine[]; capped: boolean } {
  const a = splitLines(oldValue)
  const b = splitLines(newValue)
  const ops = myers(a, b, MAX_EDITS, MAX_LINES)
  const lines: DiffLine[] = []
  if (!ops) {
    a.forEach((text, i) => lines.push({ kind: 'removed', text, oldNumber: i + 1 }))
    b.forEach((text, i) => lines.push({ kind: 'added', text, newNumber: i + 1 }))
    return { lines, capped: true }
  }
  let i = 0
  let j = 0
  for (const op of ops) {
    if (op === EQUAL) lines.push({ kind: 'context', text: b[j], oldNumber: ++i, newNumber: ++j })
    else if (op === DELETE) lines.push({ kind: 'removed', text: a[i], oldNumber: ++i })
    else lines.push({ kind: 'added', text: b[j], newNumber: ++j })
  }
  return { lines, capped: false }
}

/**
 * The line diff of two texts: every line of both, in order, as context, removed or added, with
 * its numbers. Past 5,000 lines (or 1,000 changed) every old line is removed and every new one added.
 */
export function diffLines(oldValue: string, newValue: string): DiffLine[] {
  return lineDiff(oldValue, newValue).lines
}

const WORD = /\s+|[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu

/** Whitespace between two changes joins them; neighbours of the same kind merge. */
function joinSegments(segments: DiffSegment[]): DiffSegment[] {
  const marked = segments.map((s, i) =>
    !s.changed && !s.text.trim() && segments[i - 1]?.changed && segments[i + 1]?.changed ? { ...s, changed: true } : s,
  )
  return marked.reduce<DiffSegment[]>((out, s) => {
    const last = out[out.length - 1]
    if (last && last.changed === s.changed) last.text += s.text
    else out.push({ ...s })
    return out
  }, [])
}

/**
 * The word diff of a removed line and the added line that replaced it: [before, after], each cut
 * into unchanged and changed pieces. Null when either is over 500 characters or the two share
 * under 40% of their (non-space) characters, where marking words would mark nearly everything.
 */
export function diffWords(before: string, after: string): [DiffSegment[], DiffSegment[]] | null {
  if (before.length > MAX_WORD_LINE || after.length > MAX_WORD_LINE) return null
  const a = before.match(WORD) ?? []
  const b = after.match(WORD) ?? []
  const ops = myers(a, b, MAX_WORD_EDITS)
  if (!ops) return null
  const left: DiffSegment[] = []
  const right: DiffSegment[] = []
  let i = 0
  let j = 0
  let shared = 0
  for (const op of ops) {
    if (op === EQUAL) {
      if (a[i].trim()) shared += a[i].length
      left.push({ text: a[i++], changed: false })
      right.push({ text: b[j++], changed: false })
    } else if (op === DELETE) left.push({ text: a[i++], changed: true })
    else right.push({ text: b[j++], changed: true })
  }
  const longest = Math.max(before.replace(/\s/g, '').length, after.replace(/\s/g, '').length)
  if (!longest || shared / longest < 0.4) return null
  return [joinSegments(left), joinSegments(right)]
}

// ---- Rows --------------------------------------------------------------------------------------

type Row = DiffLine & { id: number }
type Item = Row | { kind: 'gap'; count: number }

/** The lines of precomputed hunks, with a gap item where lines were left out. */
function fromHunks(hunks: DiffHunk[]): Item[] {
  const items: Item[] = []
  let id = 0
  let nextOld = 1
  for (const hunk of hunks) {
    const skipped = hunk.oldStart - nextOld
    if (skipped > 0) items.push({ kind: 'gap', count: skipped })
    let o = hunk.oldStart
    let n = hunk.newStart
    for (const raw of hunk.lines) {
      const sign = raw[0]
      if (sign === '\\') continue // "\ No newline at end of file"
      const text = raw.slice(1)
      if (sign === '-') items.push({ id: id++, kind: 'removed', text, oldNumber: o++ })
      else if (sign === '+') items.push({ id: id++, kind: 'added', text, newNumber: n++ })
      else items.push({ id: id++, kind: 'context', text: sign === ' ' ? text : raw, oldNumber: o++, newNumber: n++ })
    }
    nextOld = o
  }
  return items
}

type Entry =
  | { type: 'line'; line: Row; revealed: boolean }
  | { type: 'fold'; id: number; count: number; more?: boolean }
  | { type: 'gap'; count: number }

const isChange = (item: Item | undefined) => !!item && (item.kind === 'added' || item.kind === 'removed')

/** Collapses each unchanged run to `context` lines next to a change; `open` folds show. */
function foldItems(items: Item[], context: number, open: ReadonlySet<number>): Entry[] {
  const out: Entry[] = []
  for (let i = 0; i < items.length; ) {
    const item = items[i]
    if (item.kind === 'gap') {
      out.push({ type: 'gap', count: item.count })
      i++
      continue
    }
    if (item.kind !== 'context') {
      out.push({ type: 'line', line: item, revealed: false })
      i++
      continue
    }
    let end = i
    while (end < items.length && items[end].kind === 'context') end++
    const run = items.slice(i, end) as Row[]
    const head = isChange(items[i - 1]) ? context : 0
    const tail = isChange(items[end]) ? context : 0
    const hidden = run.length - head - tail
    if (hidden < 2) run.forEach((line) => out.push({ type: 'line', line, revealed: false }))
    else {
      const folded = run.slice(head, head + hidden)
      const id = folded[0].id
      run.slice(0, head).forEach((line) => out.push({ type: 'line', line, revealed: false }))
      if (open.has(id)) folded.forEach((line) => out.push({ type: 'line', line, revealed: true }))
      else out.push({ type: 'fold', id, count: hidden })
      run.slice(head + hidden).forEach((line) => out.push({ type: 'line', line, revealed: false }))
    }
    i = end
  }
  return out
}

/** Over the input cap, lines of each side shown at first and per press of "Show N more lines". */
const CAPPED_CHUNK = 200

/**
 * Over the input cap (every old line removed, every new one added): each side's first 200 lines,
 * then a "Show 200 more lines" fold; each opened fold shows the next 200. Rows stay bounded.
 */
function foldCapped(items: Item[], open: ReadonlySet<number>): Entry[] {
  const out: Entry[] = []
  const rows = items.filter((item): item is Row => item.kind !== 'gap')
  for (const kind of ['removed', 'added'] as const) {
    const side = rows.filter((r) => r.kind === kind)
    for (let i = 0; i < side.length; i++) {
      if (i >= CAPPED_CHUNK && i % CAPPED_CHUNK === 0 && !open.has(side[i].id)) {
        out.push({ type: 'fold', id: side[i].id, count: Math.min(CAPPED_CHUNK, side.length - i), more: true })
        break
      }
      out.push({ type: 'line', line: side[i], revealed: i >= CAPPED_CHUNK })
    }
  }
  return out
}

/** Word pieces per row id: for each run of removed lines followed by as many added ones. */
function pairWords(items: Item[]): Map<number, DiffSegment[]> {
  const words = new Map<number, DiffSegment[]>()
  for (let i = 0; i < items.length; ) {
    if (!isChange(items[i])) {
      i++
      continue
    }
    let end = i
    while (isChange(items[end])) end++
    const run = items.slice(i, end) as Row[]
    const removed = run.filter((r) => r.kind === 'removed')
    const added = run.filter((r) => r.kind === 'added')
    if (removed.length === added.length) {
      removed.forEach((r, k) => {
        const pair = diffWords(r.text, added[k].text)
        if (!pair) return
        words.set(r.id, pair[0])
        words.set(added[k].id, pair[1])
      })
    }
    i = end
  }
  return words
}

type SplitEntry =
  | { type: 'pair'; left?: Row; right?: Row; revealed: boolean }
  | { type: 'fold'; id: number; count: number; more?: boolean }
  | { type: 'gap'; count: number }

/** Unified entries as side-by-side rows: context on both sides, each change run paired across. */
function toSplit(entries: Entry[]): SplitEntry[] {
  const out: SplitEntry[] = []
  for (let i = 0; i < entries.length; ) {
    const e = entries[i]
    if (e.type !== 'line') {
      out.push(e)
      i++
      continue
    }
    if (e.line.kind === 'context') {
      out.push({ type: 'pair', left: e.line, right: e.line, revealed: e.revealed })
      i++
      continue
    }
    const removed: Row[] = []
    const added: Row[] = []
    while (i < entries.length) {
      const c = entries[i]
      if (c.type !== 'line' || c.line.kind === 'context') break
      ;(c.line.kind === 'removed' ? removed : added).push(c.line)
      i++
    }
    for (let k = 0; k < Math.max(removed.length, added.length); k++) {
      out.push({ type: 'pair', left: removed[k], right: added[k], revealed: false })
    }
  }
  return out
}

// ---- Rendering ---------------------------------------------------------------------------------

/**
 * Under this width (px) split shows unified. Each side is half of it: 16px padding either side,
 * the number column, the sign and their gaps take ~76px, which leaves ~204px, about 26 characters
 * of Geist Mono 13, enough for an indented config line; the rest scrolls sideways.
 */
const NARROW = 560
/** Under this width (px) the header wraps: the file and its badges, then the actions. */
const COMPACT = 480

// The word tint: a stronger step of the line's own status colour, calm in both themes.
const WORD_TINT: Record<'added' | 'removed', string> = {
  added: 'color-mix(in oklab, var(--status-green-fg) 18%, var(--status-green-bg))',
  removed: 'color-mix(in oklab, var(--status-red-fg) 18%, var(--status-red-bg))',
}

const focusRing = 'outline-none focus-visible:[box-shadow:inset_0_0_0_2px_var(--action-focus-ring)]'
const fade = 'animate-[satin-fade-in_var(--duration-base)_var(--ease-out)]'
const rowTint = (kind?: DiffLineKind) => (kind === 'added' ? 'bg-status-green-bg' : kind === 'removed' ? 'bg-status-red-bg' : undefined)
const markFg = (kind?: DiffLineKind) =>
  kind === 'added' ? 'text-status-green-fg' : kind === 'removed' ? 'text-status-red-fg' : 'text-text-subtle'
/** A collapsed run's row (and a hunk gap's): full width, one line of muted UI text. */
const band = 'flex h-6 w-full items-center gap-2 bg-bg-muted px-4 font-sans text-sm text-text-muted'

/** The file icon from CodeBlock (fileCode, 16 at 1.25). */
function FileCodeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden className="shrink-0 text-text-muted">
      <path
        d="M13.333 5.333L9.333 1.333H4C3.264 1.333 2.667 1.93 2.667 2.667V13.333C2.667 14.07 3.264 14.667 4 14.667H12C12.736 14.667 13.333 14.07 13.333 13.333V5.333ZM9.333 1.333V5.333H13.333M6.667 8.333L5.333 9.667L6.667 11M9.333 8.333L10.667 9.667L9.333 11"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export interface DiffViewerProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  /** The text before the change. */
  oldValue?: string
  /** The text after the change; Copy copies it. */
  newValue?: string
  /** A unified diff's hunks instead of the two values; wins over them. */
  hunks?: DiffHunk[]
  filename?: string
  /** A line under the header: who made the change, when. */
  meta?: React.ReactNode
  view?: DiffView
  defaultView?: DiffView
  onViewChange?: (view: DiffView) => void
  /** Unchanged lines kept around each change; longer runs collapse. */
  context?: number
  /** Marks the changed words of paired removed and added lines. */
  wordDiff?: boolean
  /** Prose: lines wrap in the proportional font, nothing scrolls sideways. */
  wrap?: boolean
  /** The view switch and Copy. */
  showActions?: boolean
}

export function DiffViewer({
  oldValue = '',
  newValue = '',
  hunks,
  filename,
  meta,
  view: viewProp,
  defaultView = 'unified',
  onViewChange,
  context = 3,
  wordDiff = true,
  wrap = false,
  showActions = true,
  className,
  ref,
  ...props
}: DiffViewerProps) {
  const labels = useSatinLabels()
  const l = React.useMemo(() => ({ ...diffViewerLabels, ...labels }), [labels])

  // The model follows the content, not the identity of an inline `hunks` array.
  const contentKey = hunks ? JSON.stringify(hunks) : `${oldValue}\u0000${newValue}`
  const model = React.useMemo(() => {
    if (hunks) return { items: fromHunks(hunks) as Item[], capped: false }
    const { lines, capped } = lineDiff(oldValue, newValue)
    return { items: lines.map((line, id) => ({ ...line, id })) as Item[], capped }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentKey])
  // A whole file replaced (over the cap) gets no word diff: its pairs aren't edits of each other.
  const words = React.useMemo(
    () => (wordDiff && !model.capped ? pairWords(model.items) : new Map<number, DiffSegment[]>()),
    [model, wordDiff],
  )

  const rows = model.items.filter((item): item is Row => item.kind !== 'gap')
  const added = rows.filter((r) => r.kind === 'added').length
  const removed = rows.filter((r) => r.kind === 'removed').length
  // A reduce, not Math.max(...rows): spreading 150k arguments overflows the stack.
  const digits = String(rows.reduce((most, r) => Math.max(most, r.oldNumber ?? 0, r.newNumber ?? 0), 1)).length
  const numberWidth = { width: `${digits}ch` }
  const count = React.useMemo(() => new Intl.NumberFormat(l.dateLocale), [l.dateLocale])

  // Opened folds, by the id of their first line; a new diff starts folded again.
  const [opened, setOpened] = React.useState<{ key: string; ids: ReadonlySet<number> }>({ key: contentKey, ids: new Set() })
  const open = React.useMemo(() => (opened.key === contentKey ? opened.ids : new Set<number>()), [opened, contentKey])
  const entries = React.useMemo(
    () => (model.capped ? foldCapped(model.items, open) : foldItems(model.items, context, open)),
    [model, context, open],
  )

  const [innerView, setInnerView] = React.useState<DiffView>(defaultView)
  const chosen = viewProp ?? innerView
  const rootRef = React.useRef<HTMLDivElement>(null)
  // The width bucket: 'narrow' has no split, 'compact' also wraps the header.
  const [fit, setFit] = React.useState<'wide' | 'narrow' | 'compact'>('wide')
  const narrow = fit !== 'wide'
  const compact = fit === 'compact'
  const tooNarrowId = React.useId()
  React.useLayoutEffect(() => {
    const el = rootRef.current
    if (!el) return
    const measure = () => {
      const w = el.clientWidth
      setFit(w <= 0 || w >= NARROW ? 'wide' : w < COMPACT ? 'compact' : 'narrow')
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const view: DiffView = narrow ? 'unified' : chosen
  const setView = (next: string) => {
    if (next !== 'unified' && next !== 'split') return
    if (next === 'split' && narrow) return
    if (viewProp == null) setInnerView(next)
    onViewChange?.(next)
  }

  const setRoot = React.useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node
      if (typeof ref === 'function') ref(node)
      else if (ref) ref.current = node
    },
    [ref],
  )

  // Opening a fold moves focus to its first line, or the region if that line isn't there.
  const focusNext = React.useRef<number | null>(null)
  const regionRef = React.useRef<HTMLDivElement | null>(null)
  const expand = (id: number) => {
    focusNext.current = id
    setOpened({ key: contentKey, ids: new Set(open).add(id) })
  }
  React.useLayoutEffect(() => {
    const id = focusNext.current
    if (id == null) return
    focusNext.current = null
    const line = rootRef.current?.querySelector<HTMLElement>(`[data-row="${id}"]`)
    ;(line ?? regionRef.current)?.focus({ preventScroll: true })
  })

  // The two sides of the split code view scroll sideways together. Each side remembers the
  // position it was last given (as it landed, clamped to its own width): a scroll event that finds
  // it there is the echo of that write and goes no further, so it can't pull the other side back.
  const panes = React.useRef<(HTMLDivElement | null)[]>([])
  const given = React.useRef<(number | null)[]>([null, null])
  const syncScroll = (from: number) => () => {
    const a = panes.current[from]
    const b = panes.current[1 - from]
    if (!a || !b) return
    if (given.current[from] === a.scrollLeft) {
      given.current[from] = null
      return
    }
    given.current[from] = null
    const was = b.scrollLeft
    if (was === a.scrollLeft) return
    b.scrollLeft = a.scrollLeft
    // Only a write that moved it fires an event to swallow.
    if (b.scrollLeft !== was) given.current[1 - from] = b.scrollLeft
  }

  const [copied, setCopied] = React.useState(false)
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  React.useEffect(() => () => clearTimeout(timer.current), [])
  const copy = async () => {
    // Copies the new version of the file.
    const text = hunks ? rows.filter((r) => r.kind !== 'removed').map((r) => r.text).join('\n') : newValue
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 1500)
    } catch {
      setCopied(false)
    }
  }

  // A change of view after the first render dissolves the new rows in, as CodeBlock does. The
  // content isn't part of it: a streamed edit updates the rows in place (focus and scroll stay).
  const shape = `${view}|${wrap}|${filename ?? ''}`
  const firstShape = React.useRef(shape)
  const fadeBody = firstShape.current !== shape

  /** One line's cells after the numbers: the sign (read as "added"/"removed") and the text. */
  const lineBody = (line: Row) => {
    const pieces = words.get(line.id)
    const tint = line.kind === 'added' || line.kind === 'removed' ? WORD_TINT[line.kind] : undefined
    return (
      <>
        <span aria-hidden className={cn('w-2 shrink-0 text-center select-none', markFg(line.kind))}>
          {line.kind === 'added' ? '+' : line.kind === 'removed' ? '−' : ' '}
        </span>
        {line.kind === 'added' && <span className="sr-only">{l.added}</span>}
        {line.kind === 'removed' && <span className="sr-only">{l.removed}</span>}
        <span className={wrap ? 'min-w-0 flex-1 font-sans break-words whitespace-pre-wrap' : 'whitespace-pre'}>
          {line.text === ''
            ? '​'
            : pieces
              ? pieces.map((p, i) =>
                  p.changed ? (
                    <span key={i} data-word className="rounded-xs" style={{ backgroundColor: tint }}>
                      {p.text}
                    </span>
                  ) : (
                    p.text
                  ),
                )
              : line.text}
        </span>
      </>
    )
  }

  const number = (value: number | undefined, kind: DiffLineKind | undefined) => (
    <span aria-hidden className={cn('min-w-5 shrink-0 text-right select-none', markFg(kind))} style={numberWidth}>
      {value}
    </span>
  )

  const rowClass = (kind: DiffLineKind | undefined, revealed: boolean) =>
    cn(
      wrap ? 'flex min-h-6 items-start gap-2 px-4 py-0.5' : 'flex h-6 items-center gap-2 px-4',
      rowTint(kind),
      revealed && fade,
    )

  /** A row's own focus target after its fold opens (the first line of it). */
  const lineFocus = (line: Row | undefined, revealed: boolean) =>
    revealed && line && open.has(line.id) ? { tabIndex: -1, 'data-row': line.id } : { 'data-row': line?.id }

  const foldButton = (e: { id: number; count: number; more?: boolean }, style?: React.CSSProperties, extra?: string) => (
    <button
      key={`fold-${e.id}`}
      type="button"
      data-slot="diff-viewer-fold"
      onClick={() => expand(e.id)}
      className={cn(band, 'cursor-pointer satin-hover:text-text-default', focusRing, extra)}
      style={style}
    >
      <ArrowSeparateVertical aria-hidden width={16} height={16} strokeWidth={1.5} className="shrink-0" />
      {e.more ? l.diffViewerShowMore(e.count) : l.diffViewerShowUnchanged(e.count)}
    </button>
  )

  const gapBand = (countHidden: number, key: React.Key, extra?: string, style?: React.CSSProperties) => (
    <div key={key} className={cn(band, extra)} style={style}>
      {l.diffViewerHidden(countHidden)}
    </div>
  )

  const regionName = l.diffViewerRegion(filename)
  const empty = rows.length === 0
  const split = view === 'split'
  const splitEntries = split ? toSplit(entries) : []

  let body: React.ReactNode
  if (empty) {
    body = <p className="px-4 font-sans text-sm text-text-muted">{l.diffViewerNoChanges}</p>
  } else if (wrap && !split) {
    body = (
      <div ref={regionRef} role="region" aria-label={regionName} tabIndex={-1} className={focusRing}>
        {entries.map((e, i) =>
          e.type === 'fold' ? (
            foldButton(e)
          ) : e.type === 'gap' ? (
            gapBand(e.count, `gap-${i}`)
          ) : (
            <div key={e.line.id} data-line={e.line.kind} {...lineFocus(e.line, e.revealed)} className={cn(rowClass(e.line.kind, e.revealed), focusRing)}>
              {number(e.line.oldNumber, e.line.kind)}
              {number(e.line.newNumber, e.line.kind)}
              {lineBody(e.line)}
            </div>
          ),
        )}
      </div>
    )
  } else if (wrap) {
    // Wrapped split: one grid, so both sides of a row share its height.
    body = (
      <div ref={regionRef} role="region" aria-label={regionName} tabIndex={-1} className={cn('grid grid-cols-2', focusRing)}>
        {splitEntries.map((e, i) =>
          e.type === 'fold' ? (
            foldButton(e, undefined, 'col-span-full')
          ) : e.type === 'gap' ? (
            gapBand(e.count, `gap-${i}`, 'col-span-full')
          ) : (
            <React.Fragment key={`${e.left?.id}-${e.right?.id}`}>
              {([e.left, e.right] as const).map((line, side) => (
                <div
                  key={side}
                  data-line={line?.kind}
                  aria-hidden={line ? undefined : true}
                  {...lineFocus(line, e.revealed)}
                  className={cn('min-w-0', rowClass(line?.kind, e.revealed), side === 1 && 'border-s border-border-default', focusRing)}
                >
                  {line && (
                    <>
                      {number(side === 0 ? line.oldNumber : line.newNumber, line.kind)}
                      {lineBody(line)}
                    </>
                  )}
                </div>
              ))}
            </React.Fragment>
          ),
        )}
      </div>
    )
  } else {
    // Code: fixed 24px rows in sideways-scrolling regions. A fold or a gap is a spacer row in
    // the region holding its full-width band, so the band sits in reading and tab order between
    // its neighbouring lines (in split, in Before only). The band is absolute against the
    // `relative` wrapper outside the regions, which aren't positioned: so it spans both sides,
    // isn't clipped by a region's overflow and doesn't scroll sideways with it.
    const spacer = (e: SplitEntry | Entry, i: number, withBand: boolean) => {
      const top = { top: `${i * 1.5}rem` }
      return (
        <div key={`spacer-${i}`} className="h-6">
          {withBand && e.type === 'fold' && foldButton(e, top, 'absolute inset-x-0')}
          {withBand && e.type === 'gap' && gapBand(e.count, 'band', 'absolute inset-x-0', top)}
        </div>
      )
    }
    const region = (side: 0 | 1 | null, children: React.ReactNode) => (
      <div
        key={side ?? 'unified'}
        ref={(node) => {
          if (side === null || side === 0) regionRef.current = node
          if (side !== null) panes.current[side] = node
        }}
        dir="ltr"
        tabIndex={0}
        role="region"
        aria-label={side === null ? regionName : side === 0 ? l.diffViewerBefore(filename) : l.diffViewerAfter(filename)}
        onScroll={side === null ? undefined : syncScroll(side)}
        className={cn('min-w-0 flex-1 overflow-x-auto', side === 1 && 'border-s border-border-default', focusRing)}
      >
        <div className="w-max min-w-full">{children}</div>
      </div>
    )
    body = (
      <div className="relative">
        {split ? (
          <div className="flex">
            {([0, 1] as const).map((side) =>
              region(
                side,
                splitEntries.map((e, i) => {
                  if (e.type !== 'pair') return spacer(e, i, side === 0)
                  const line = side === 0 ? e.left : e.right
                  return (
                    <div
                      key={`${e.left?.id}-${e.right?.id}`}
                      data-line={line?.kind}
                      aria-hidden={line ? undefined : true}
                      {...lineFocus(line, e.revealed)}
                      className={cn(rowClass(line?.kind, e.revealed), focusRing)}
                    >
                      {line && (
                        <>
                          {number(side === 0 ? line.oldNumber : line.newNumber, line.kind)}
                          {lineBody(line)}
                        </>
                      )}
                    </div>
                  )
                }),
              ),
            )}
          </div>
        ) : (
          region(
            null,
            entries.map((e, i) =>
              e.type !== 'line' ? (
                spacer(e, i, true)
              ) : (
                <div key={e.line.id} data-line={e.line.kind} {...lineFocus(e.line, e.revealed)} className={cn(rowClass(e.line.kind, e.revealed), focusRing)}>
                  {number(e.line.oldNumber, e.line.kind)}
                  {number(e.line.newNumber, e.line.kind)}
                  {lineBody(e.line)}
                </div>
              ),
            ),
          )
        )}
      </div>
    )
  }

  return (
    <div
      ref={setRoot}
      data-slot="diff-viewer"
      data-view={view}
      className={cn('flex flex-col overflow-hidden rounded-2xl border border-border-default bg-bg-card pb-3', className)}
      {...props}
    >
      {/* Compact: the actions take a row of their own under the file and its badges. */}
      <div className={'flex flex-wrap items-center gap-x-2 gap-y-1 ps-4 pe-2 pt-2 pb-1'}>
        <FileCodeIcon />
        <span className="min-w-0 flex-1 truncate text-sm leading-[18px] font-medium text-text-default">{filename}</span>
        <span className="flex shrink-0 items-center gap-1">
          <Badge aria-hidden tone="green" size="sm" className="font-mono">
            +{count.format(added)}
          </Badge>
          <Badge aria-hidden tone="red" size="sm" className="font-mono">
            −{count.format(removed)}
          </Badge>
          <span className="sr-only">{l.diffViewerSummary(added, removed)}</span>
        </span>
        {showActions && (
          <div className={cn('flex shrink-0 items-center gap-2', compact && 'w-full justify-between')}>
            <SegmentedControl size="xs" value={view} onValueChange={setView} aria-label={l.diffViewerView}>
              <SegmentedControlSegment value="unified">{l.diffViewerUnified}</SegmentedControlSegment>
              {/* Too narrow: the segment stays focusable and says why. */}
              <Tooltip label={l.diffViewerSplitTooNarrow} open={narrow ? undefined : false}>
                <span className="flex">
                  {/* data-disabled: no hover or pressed fill (satin-hover/-pressed skip it), as on a
                      Button with aria-disabled; keyboard focus keeps its ring. */}
                  <SegmentedControlSegment
                    value="split"
                    aria-disabled={narrow || undefined}
                    aria-describedby={narrow ? tooNarrowId : undefined}
                    data-disabled={narrow ? '' : undefined}
                    className={narrow ? 'text-text-subtle satin-focus:text-text-subtle' : undefined}
                  >
                    {l.diffViewerSplit}
                  </SegmentedControlSegment>
                </span>
              </Tooltip>
            </SegmentedControl>
            <Button variant="tertiary" size="xs" onClick={copy} className="text-text-default">
              {copied ? <Check /> : <Copy />}
              <span aria-live="polite">{copied ? l.copied : l.copy}</span>
            </Button>
            {narrow && (
              <span id={tooNarrowId} className="sr-only">
                {l.diffViewerSplitTooNarrow}
              </span>
            )}
          </div>
        )}
      </div>
      {(meta || model.capped) && (
        <div className="flex flex-col px-4 pb-2 text-sm text-text-muted">
          {meta && <div>{meta}</div>}
          {model.capped && <p>{l.diffViewerTooLarge}</p>}
        </div>
      )}
      <div
        key={shape}
        className={cn(
          'pt-1 font-mono text-sm leading-(--text-sm--line-height) font-normal tracking-normal text-text-default',
          fadeBody && fade,
        )}
      >
        {body}
      </div>
    </div>
  )
}
