'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'
import { dateTimeFormat } from '@uisatin/ui/relative-time'
import { TooltipBubble } from '@uisatin/ui/tooltip'

/**
 * Heatmap: how busy something was, as a grid of tinted cells, for a team lead reading when the
 * workspace is active. Two layouts:
 *
 * - `variant="calendar"` (default): one cell a day, a column a week, a row a weekday, for the
 *   streaks and gaps over months. `data` is `{ date, value }[]` (a `Date` or a local
 *   'YYYY-MM-DD'; values on the same day add up). The range is `start` to `end`, by default the
 *   52 weeks up to `end`, which defaults to `now`. Rows start on `weekStart` (Monday by default);
 *   Mon, Wed and Fri are labelled at the start, the months on top (a month label closer than
 *   three columns to the next is left out, and one the scroll box cuts is hidden). It scrolls
 *   sideways in its own box and opens scrolled to the end, on the latest week.
 * - `variant="matrix"`: `values[row][column]`, by default a row a weekday and a column an hour
 *   (labelled every third), for the busy hours of the week. `rows` and `columns` rename them.
 *
 * Cells are 12px (20px in the matrix), 2px apart. Five steps of one ramp: nothing on bg/pressed
 * (a neutral fill that shows on both card surfaces, so an empty day is still a cell), then
 * chart/1 mixed into it at 30, 55 and 80%, and chart/1 itself. By default the steps split
 * the largest value in four; `thresholds` sets where steps 1–4 begin. A legend
 * ("Less ▢▢▢▢▢ More") sits under the grid (`legend={false}` hides it).
 *
 * `shape="dot"` draws each cell as a centred circle in the same slot, growing with its step
 * (4, 6, 8, 10 and 12px; 6, 10, 14, 16 and 20px in the matrix) on the same ramp, so a busier day
 * is both bigger and deeper. The slot stays the hover and focus target, and the legend's marks
 * follow the shape. `lens` adds a 72px glass circle over the hovered or focused cell that shows
 * the grid under it at 2.5×, centred on that cell; it is hidden from screen readers, ignores the
 * pointer, glides from cell to cell and goes when the grid scrolls. The tooltip then sits above
 * the lens.
 *
 * The grid is one tab stop (`role="grid"`); arrows move between cells. Hover or keyboard focus
 * shows one shared tooltip on the cell with the same words a screen reader hears: "14 updates on
 * Thu, Nov 19"; the latest of the two wins. The row labels sit beside the scrolling box, so they
 * stay in view while it scrolls. `label` is the metric's noun ("update" / "updates");
 * `formatValue(value, date)` writes the amount another way ("3 h 20 min"). Numbers and dates are
 * written in the labels' `dateLocale`; every word is in SatinLabels.
 *
 * `aria-label` / `aria-labelledby` name the grid; other props, `ref` included, go to the root `div`.
 */

/** The words the Heatmap says on its own. They join SatinLabels, so the app translates them there. */
export const heatmapLabels = {
  /** The calendar grid's name when the app gives none. */
  heatmapCalendarName: 'Activity by day',
  /** The matrix grid's name when the app gives none. */
  heatmapMatrixName: 'Activity by day and hour',
  /** The metric's noun when `label` isn't set: "1 event", "14 events". */
  heatmapUnit: (value: number): string => (value === 1 ? 'event' : 'events'),
  /** A calendar cell, read out and shown in the tooltip: "14 updates on Thu, Nov 19". */
  heatmapDay: (amount: string, date: string): string => `${amount} on ${date}`,
  /** A matrix cell: "14 runs on Mon at 9 AM". */
  heatmapSlot: (amount: string, row: string, column: string): string => `${amount} on ${row} at ${column}`,
  /** The matrix's corner header, over the row headers (screen readers only). */
  heatmapRowHeader: 'Day',
  /** The legend's ends. */
  heatmapLess: 'Less',
  heatmapMore: 'More',
}

type HeatmapLabels = typeof heatmapLabels
declare module '@uisatin/ui/labels' {
  interface SatinLabelSet extends HeatmapLabels {}
}

const useLabels = () => {
  const labels = useSatinLabels()
  return React.useMemo(() => ({ ...heatmapLabels, ...labels }), [labels])
}
type Labels = ReturnType<typeof useLabels>

/* ---------- types ---------- */

/** One day's value. `date` is a `Date` or a local 'YYYY-MM-DD'. */
export interface HeatmapDatum {
  date: Date | string
  value: number
}

/** 0 is nothing (bg/pressed), 1–4 the ramp. */
export type HeatmapLevel = 0 | 1 | 2 | 3 | 4

/** The day a week starts on: 0 Sunday … 6 Saturday. */
export type HeatmapWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6

interface HeatmapCommonProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  /** The metric's noun, or a function for its plural: `(n) => (n === 1 ? 'update' : 'updates')`. Default "event(s)". */
  label?: string | ((value: number) => string)
  /** Writes a cell's amount instead of "14 updates": `(value, date) => …`. `date` is undefined in the matrix. */
  formatValue?: (value: number, date?: Date) => string
  /** Where steps 1, 2, 3 and 4 begin, e.g. `[1, 5, 10, 20]`. By default the largest value split in four. */
  thresholds?: readonly [number, number, number, number]
  /** Shows "Less ▢▢▢▢▢ More" under the grid. Default true. */
  legend?: boolean
  /** The day rows start on (calendar) and the default rows' order (matrix). Default 1, Monday. */
  weekStart?: HeatmapWeekday
  /** Square cells, or dots that grow with the step. Default "square". */
  shape?: 'square' | 'dot'
  /** Magnifies the grid 2.5× in a glass circle over the hovered or focused cell. Default false. */
  lens?: boolean
}

export interface HeatmapCalendarProps extends HeatmapCommonProps {
  variant?: 'calendar'
  data: readonly HeatmapDatum[]
  /** First day shown. Default 52 weeks before `end` (364 days). */
  start?: Date | string
  /** Last day shown. Default `now`. */
  end?: Date | string
  /** Today, for the default `end`. Without it the clock is read after mount. */
  now?: Date
}

export interface HeatmapMatrixProps extends HeatmapCommonProps {
  variant: 'matrix'
  /** `values[row][column]`. Missing entries count as 0. */
  values: readonly (readonly number[])[]
  /** Row headers. Default the weekdays from `weekStart`, short ("Mon"). */
  rows?: readonly string[]
  /** Column headers. Default the 24 hours ("9 AM"). */
  columns?: readonly string[]
  /** Every how many columns a header shows; the others are read out only. Default 3 for the hours, else 1. */
  columnLabelStep?: number
}

export type HeatmapProps = HeatmapCalendarProps | HeatmapMatrixProps

/* ---------- intensity ---------- */

// Whole strings, so the build can prefix the variables. Step 0 is bg/pressed, not bg/muted: in
// Dark bg/muted is within a few levels of the popover a Card draws, and an empty day vanished.
const LEVEL_FILL: Record<HeatmapLevel, string> = {
  0: 'var(--bg-pressed)',
  1: 'color-mix(in oklab, var(--chart-1) 30%, var(--bg-pressed))',
  2: 'color-mix(in oklab, var(--chart-1) 55%, var(--bg-pressed))',
  3: 'color-mix(in oklab, var(--chart-1) 80%, var(--bg-pressed))',
  4: 'var(--chart-1)',
}
const fillStyle = (level: HeatmapLevel): React.CSSProperties => ({ background: LEVEL_FILL[level] })

// Dot diameters per step: the calendar's 12px slot, and the matrix's 20px one (the same sizes
// scaled by 20/12 to even pixels, so every dot sits centred on whole pixels).
const CALENDAR_DOTS = [4, 5.5, 7, 8.5, 10]
const MATRIX_DOTS = [6, 8.5, 11, 13.5, 16]
const dotStyle = (level: HeatmapLevel, sizes: number[]): React.CSSProperties => ({
  width: sizes[level],
  height: sizes[level],
  borderRadius: '50%',
  background: LEVEL_FILL[level],
})

/** A value's step: past each threshold one step up; without thresholds, quarters of `max`. */
export function heatmapLevel(value: number, max: number, thresholds?: readonly [number, number, number, number]): HeatmapLevel {
  if (!(value > 0)) return 0
  if (thresholds) return thresholds.filter((t) => value >= t).length as HeatmapLevel
  if (!(max > 0)) return 0
  return Math.min(4, Math.max(1, Math.ceil((value / max) * 4))) as HeatmapLevel
}

/* ---------- dates ---------- */

const pad = (n: number) => String(n).padStart(2, '0')
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** A `Date`, or 'YYYY-MM-DD' read as a local date (not UTC midnight), at the start of its day. */
export function heatmapDate(value: Date | string): Date {
  if (typeof value === 'string') {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
    if (m) return new Date(+m[1], +m[2] - 1, +m[3])
    value = new Date(value)
  }
  return new Date(value.getFullYear(), value.getMonth(), value.getDate())
}

const addDays = (d: Date, n: number) => {
  const next = new Date(d)
  next.setDate(next.getDate() + n)
  return next
}

/** Today, read after mount (null before), unless the app passes it. */
function useToday(fixed: Date | undefined, needed: boolean) {
  const [today, setToday] = React.useState<Date | null>(null)
  React.useEffect(() => {
    if (!fixed && needed) setToday(new Date())
  }, [fixed, needed])
  return fixed ?? today
}

/* ---------- model ---------- */

type Cell = { pos: string; text: string; level: HeatmapLevel }
type Model = {
  /** Row-major; null is a padding cell (before the start or after the end). */
  grid: (Cell | null)[][]
  /** Row labels: calendar ones are visual only, matrix ones are row headers. */
  rowLabels: (string | null)[]
  /** Calendar: month labels over their columns. */
  months: { col: number; text: string }[]
  /** Matrix: column headers and whether each shows. */
  columns: { text: string; shown: boolean }[]
  first: string
  last: string
}

/**
 * Writes an amount. The functions are read through a ref, so an inline `label` or `formatValue`
 * doesn't rebuild the model (and close the tooltip) on every render; a string `label`, or switching
 * between a function and none, does.
 */
function useAmount(labels: Labels, label: HeatmapCommonProps['label'], formatValue: HeatmapCommonProps['formatValue']) {
  const fns = React.useRef({ label, formatValue })
  fns.current = { label, formatValue }
  const labelKey = typeof label === 'function' ? true : label
  const formats = !!formatValue
  return React.useMemo(() => {
    const nf = new Intl.NumberFormat(labels.dateLocale)
    return (value: number, date?: Date) => {
      const { label: l, formatValue: f } = fns.current
      if (f) return f(value, date)
      const unit = typeof l === 'function' ? l(value) : typeof l === 'string' ? l : labels.heatmapUnit(value)
      return `${nf.format(value)} ${unit}`
    }
  }, [labels, labelKey, formats])
}

const weekdayName = (locale: string, weekday: number) =>
  // 2023-01-01 was a Sunday.
  dateTimeFormat(locale, { weekday: 'short' }).format(new Date(2023, 0, 1 + weekday))

function calendarModel(
  data: readonly HeatmapDatum[],
  from: Date,
  to: Date,
  weekStart: number,
  thresholds: HeatmapCommonProps['thresholds'],
  amount: (value: number, date?: Date) => string,
  labels: Labels,
): Model {
  const sums = new Map<string, number>()
  for (const d of data) {
    const key = dayKey(heatmapDate(d.date))
    sums.set(key, (sums.get(key) ?? 0) + (Number.isFinite(d.value) ? d.value : 0))
  }
  const gridStart = addDays(from, -((from.getDay() - weekStart + 7) % 7))
  const fromKey = +from
  const toKey = +to
  let max = 0
  for (let d = new Date(from); +d <= toKey; d.setDate(d.getDate() + 1)) max = Math.max(max, sums.get(dayKey(d)) ?? 0)

  const whenFormat = dateTimeFormat(labels.dateLocale, { weekday: 'short', month: 'short', day: 'numeric' })
  const monthFormat = dateTimeFormat(labels.dateLocale, { month: 'short' })
  const grid: (Cell | null)[][] = Array.from({ length: 7 }, () => [])
  const months: Model['months'] = []
  let first = ''
  let last = ''
  let prevMonth = -1
  for (let col = 0; ; col++) {
    const weekFirst = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + col * 7)
    if (+weekFirst > toKey) break
    for (let row = 0; row < 7; row++) {
      const date = new Date(weekFirst.getFullYear(), weekFirst.getMonth(), weekFirst.getDate() + row)
      if (+date < fromKey || +date > toKey) {
        grid[row].push(null)
        continue
      }
      const value = sums.get(dayKey(date)) ?? 0
      const pos = `${row}:${col}`
      if (!first) first = pos
      last = pos
      grid[row].push({ pos, text: labels.heatmapDay(amount(value, date), whenFormat.format(date)), level: heatmapLevel(value, max, thresholds) })
      // A month is labelled over the first column that holds its first day.
      if (date.getMonth() !== prevMonth && (date.getDate() === 1 || prevMonth === -1)) {
        prevMonth = date.getMonth()
        months.push({ col, text: monthFormat.format(date) })
      }
    }
  }
  // A label closer than three columns to the next would run into it.
  const shownMonths = months.filter((m, i) => !months[i + 1] || months[i + 1].col - m.col >= 3)
  const rowLabels = Array.from({ length: 7 }, (_, row) => {
    const weekday = (weekStart + row) % 7
    return weekday === 1 || weekday === 3 || weekday === 5 ? weekdayName(labels.dateLocale, weekday) : null
  })
  return { grid, rowLabels, months: shownMonths, columns: [], first, last }
}

function matrixModel(
  values: readonly (readonly number[])[],
  rowsProp: readonly string[] | undefined,
  columnsProp: readonly string[] | undefined,
  step: number | undefined,
  weekStart: number,
  thresholds: HeatmapCommonProps['thresholds'],
  amount: (value: number, date?: Date) => string,
  labels: Labels,
): Model {
  const hourFormat = dateTimeFormat(labels.dateLocale, { hour: 'numeric' })
  const rows = rowsProp ?? Array.from({ length: 7 }, (_, i) => weekdayName(labels.dateLocale, (weekStart + i) % 7))
  const columns = columnsProp ?? Array.from({ length: 24 }, (_, h) => hourFormat.format(new Date(2023, 0, 1, h)))
  const every = Math.max(1, step ?? (columnsProp ? 1 : 3))
  const at = (r: number, c: number) => {
    const v = values[r]?.[c]
    return typeof v === 'number' && Number.isFinite(v) ? v : 0
  }
  let max = 0
  rows.forEach((_, r) => columns.forEach((_, c) => (max = Math.max(max, at(r, c)))))
  const grid = rows.map((row, r) =>
    columns.map((column, c) => ({
      pos: `${r}:${c}`,
      text: labels.heatmapSlot(amount(at(r, c)), row, column),
      level: heatmapLevel(at(r, c), max, thresholds),
    })),
  )
  return {
    grid,
    rowLabels: [...rows],
    months: [],
    columns: columns.map((text, c) => ({ text, shown: c % every === 0 })),
    first: rows.length && columns.length ? '0:0' : '',
    last: rows.length && columns.length ? `${rows.length - 1}:${columns.length - 1}` : '',
  }
}

/* ---------- cells ---------- */

// 12px cells and 2px gaps make a 14px column; month labels sit on that pitch.
const CALENDAR_PITCH = 14

// The standard ring, 2px off the cell so its fill doesn't swallow it; the scroll box's 4px
// padding holds the 4px it reaches out, so it isn't clipped.
const cellClass =
  'shrink-0 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action-focus-ring focus-visible:outline-solid focus-visible:ring-0'

/**
 * Every cell, rendered only when the model changes: moving focus swaps `tabindex` on the DOM
 * (see Heatmap's onFocus), so an arrow key doesn't re-render 371 cells. `activeRef` is read here
 * so a re-render keeps the roving tab stop where it is.
 */
const CalendarCells = React.memo(function CalendarCells({ model, activeRef, dot }: { model: Model; activeRef: React.RefObject<string>; dot: boolean }) {
  const active = validActive(model, activeRef.current)
  activeRef.current = active
  return model.grid.map((cells, row) => (
    <div key={row} role="row" className="flex gap-0.5">
      {cells.map((cell, col) =>
        cell ? (
          <div
            key={col}
            role="gridcell"
            data-pos={cell.pos}
            data-level={cell.level}
            tabIndex={cell.pos === active ? 0 : -1}
            aria-label={cell.text}
            className={cn('size-3 rounded-[1.5px]', dot && 'flex items-center justify-center', cellClass)}
            style={dot ? undefined : fillStyle(cell.level)}
          >
            {dot && <span style={dotStyle(cell.level, CALENDAR_DOTS)} />}
          </div>
        ) : (
          <div key={col} aria-hidden className="size-3 shrink-0" />
        ),
      )}
    </div>
  ))
})

const MatrixCells = React.memo(function MatrixCells({
  model,
  activeRef,
  corner,
  dot,
}: {
  model: Model
  activeRef: React.RefObject<string>
  corner: string
  dot: boolean
}) {
  const active = validActive(model, activeRef.current)
  activeRef.current = active
  return (
    <>
      <div role="row" className="flex gap-0.5">
        {/* The corner and the row headers are read out only: their visible copies sit beside the
            scrolling box (see Heatmap), so they stay in view. */}
        <div role="columnheader" className="sr-only">
          {corner}
        </div>
        {model.columns.map((column, c) => (
          <div key={c} role="columnheader" className="h-4 w-5 shrink-0 text-2xs leading-4 font-medium whitespace-nowrap text-text-muted">
            <span className={column.shown ? undefined : 'sr-only'}>{column.text}</span>
          </div>
        ))}
      </div>
      {model.grid.map((cells, r) => (
        <div key={r} role="row" className="flex gap-0.5">
          <div role="rowheader" className="sr-only">
            {model.rowLabels[r]}
          </div>
          {cells.map((cell, c) =>
            cell ? (
              <div
                key={c}
                role="gridcell"
                data-pos={cell.pos}
                data-level={cell.level}
                tabIndex={cell.pos === active ? 0 : -1}
                aria-label={cell.text}
                className={cn('size-5 rounded-xs', dot && 'flex items-center justify-center', cellClass)}
                style={dot ? undefined : fillStyle(cell.level)}
              >
                {dot && <span style={dotStyle(cell.level, MATRIX_DOTS)} />}
              </div>
            ) : null,
          )}
        </div>
      ))}
    </>
  )
})

/* ---------- lens ---------- */

const LENS = 72
const ZOOM = 2

/** Where a cell's slot starts in the lens's copy: on the grid's pitch, mirrored in right-to-left. */
const slotAt = (model: Model, pos: string, slot: number, rtl: boolean) => {
  const [r, c] = pos.split(':').map(Number)
  const cols = model.grid[0]?.length ?? 0
  return { x: (rtl ? cols - 1 - c : c) * (slot + 2), y: r * (slot + 2) }
}

/**
 * The lens's copy of the cells: marks only, with no roles, tab stops or names, laid out
 * absolutely on the grid's pitch so the lens can centre any cell by arithmetic.
 */
const LensCells = React.memo(function LensCells({ model, dot, slot, rtl }: { model: Model; dot: boolean; slot: number; rtl: boolean }) {
  const sizes = slot === 12 ? CALENDAR_DOTS : MATRIX_DOTS
  return model.grid.flatMap((cells) =>
    cells.map((cell) => {
      if (!cell) return null
      const { x, y } = slotAt(model, cell.pos, slot, rtl)
      const size = dot ? sizes[cell.level] : slot
      const inset = (slot - size) / 2
      return (
        <span
          key={cell.pos}
          style={{
            position: 'absolute',
            left: x + inset,
            top: y + inset,
            width: size,
            height: size,
            borderRadius: dot ? '50%' : slot === 12 ? '1.5px' : 'var(--radius-xs)',
            background: LEVEL_FILL[cell.level],
          }}
        />
      )
    }),
  )
})

// --ease-out, for the one animation run from script (WAAPI takes no variables).
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
const GLIDE: React.CSSProperties = { transitionProperty: 'transform', transitionDuration: '120ms', transitionTimingFunction: 'var(--ease-out)' }

/**
 * The glass circle, in a fixed layer on body so the scroll box doesn't clip it. It and its
 * content glide on the same transform transition, so the magnified cell stays on its centre
 * through a move. It fades up 4px when it appears; under reduced motion it doesn't (and the
 * glide is cut by the reduced-motion rule on data-slot).
 */
function Lens({ x, y, tx, ty, children }: { x: number; y: number; tx: number; ty: number; children: React.ReactNode }) {
  const glass = React.useRef<HTMLDivElement>(null)
  React.useLayoutEffect(() => {
    const el = glass.current
    if (!el?.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    el.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 150, easing: EASE_OUT })
  }, [])
  return createPortal(
    <div
      aria-hidden
      data-slot="heatmap-lens"
      style={{ ...GLIDE, position: 'fixed', left: 0, top: 0, zIndex: 59, pointerEvents: 'none', transform: `translate(${x}px, ${y}px)` }}
    >
      <div
        ref={glass}
        style={{
          position: 'relative',
          width: LENS,
          height: LENS,
          borderRadius: '50%',
          overflow: 'hidden',
          background: 'color-mix(in oklab, var(--bg-popover) 70%, transparent)',
          backdropFilter: 'blur(6px) saturate(1.4)',
          // --shadow-lg's two drops, spelled out: the build only prefixes Satin's own variables.
          boxShadow: '0 1px 3px 0 var(--effect-shadow-ambient), 0 16px 40px -12px var(--effect-shadow-lg)',
        }}
      >
        <div style={{ ...GLIDE, position: 'absolute', left: 0, top: 0, transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) scale(${ZOOM})` }}>
          {children}
        </div>
        {/* The glass: a 1px edge, a light rim at the top, a soft shade at the bottom and a sheen. */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            boxShadow:
              'inset 0 0 0 1px var(--border-default), inset 0 1px 0 1px color-mix(in oklab, var(--text-on-solid) 45%, transparent), inset 0 -10px 14px -10px var(--effect-shadow-md)',
            background: 'radial-gradient(circle at 30% 22%, color-mix(in oklab, var(--text-on-solid) 22%, transparent), transparent 55%)',
          }}
        />
      </div>
    </div>,
    document.body,
  )
}

/**
 * The tooltip follows the cell, or the lens over it, like a magnet: it sits 8px above the box
 * (below when there is no room, and kept 8px inside the window's sides) and glides there on a
 * longer ease-out than the lens's own (240ms against 120ms), so it trails a beat behind and
 * settles. Transform only; reduced motion cuts the glide through data-slot.
 */
const TIP_FOLLOW: React.CSSProperties = { transitionProperty: 'transform', transitionDuration: '240ms', transitionTimingFunction: 'var(--ease-out)' }
function FollowTip({ box, text }: { box: { x: number; y: number; width: number; height: number }; text: string }) {
  const tip = React.useRef<HTMLDivElement>(null)
  const [width, setWidth] = React.useState(0)
  React.useLayoutEffect(() => {
    const el = tip.current
    if (!el?.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: EASE_OUT })
  }, [])
  React.useLayoutEffect(() => setWidth(tip.current?.getBoundingClientRect().width ?? 0), [text])
  // Room for a one-line bubble (28px) and its 8px gap above the box, else it goes under it.
  const below = box.y - 8 - 28 < 8
  const top = below ? box.y + box.height + 8 : box.y - 8
  const half = width / 2
  const centre = Math.min(Math.max(box.x + box.width / 2, 8 + half), document.documentElement.clientWidth - 8 - half)
  return createPortal(
    <div
      aria-hidden
      data-slot="heatmap-tip"
      style={{ ...TIP_FOLLOW, position: 'fixed', left: 0, top: 0, zIndex: 60, pointerEvents: 'none', transform: `translate(${centre}px, ${top}px)` }}
    >
      <div ref={tip} style={{ transform: below ? 'translateX(-50%)' : 'translate(-50%, -100%)', width: 'max-content' }}>
        <TooltipBubble label={text} />
      </div>
    </div>,
    document.body,
  )
}

const hasCell = (model: Model, pos: string) => {
  const [r, c] = pos.split(':').map(Number)
  return !!model.grid[r]?.[c]
}
const validActive = (model: Model, pos: string) => (pos && hasCell(model, pos) ? pos : model.last)

function focusVisible(el: Element) {
  try {
    return el.matches(':focus-visible')
  } catch {
    return true
  }
}

/* ---------- Heatmap ---------- */

export function Heatmap(props: HeatmapProps) {
  const labels = useLabels()
  const {
    variant = 'calendar',
    label,
    formatValue,
    thresholds,
    legend = true,
    weekStart = 1,
    shape = 'square',
    lens = false,
    className,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    ...rest
  } = props
  // The variant-only props stay out of the root's attributes.
  const {
    data,
    start,
    end,
    now,
    values,
    rows,
    columns,
    columnLabelStep,
    ...divProps
  } = rest as unknown as Omit<HeatmapCalendarProps, keyof HeatmapCommonProps | 'variant'> &
    Omit<HeatmapMatrixProps, keyof HeatmapCommonProps | 'variant'> &
    React.ComponentProps<'div'>
  const calendar = variant === 'calendar'
  const amount = useAmount(labels, label, formatValue)
  // Keyed on the values, so an inline `thresholds` array doesn't rebuild the model.
  const thresholdsKey = thresholds?.join(',')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stableThresholds = React.useMemo(() => thresholds, [thresholdsKey])

  const today = useToday(now, calendar && end === undefined)
  const endKey = end !== undefined ? dayKey(heatmapDate(end)) : today ? dayKey(today) : ''
  const startKey = start !== undefined ? dayKey(heatmapDate(start)) : ''

  const model = React.useMemo<Model | null>(() => {
    if (!calendar) return matrixModel(values ?? [], rows, columns, columnLabelStep, weekStart, stableThresholds, amount, labels)
    if (!endKey) return null
    const to = heatmapDate(endKey)
    const from = startKey ? heatmapDate(startKey) : addDays(to, -364)
    return calendarModel(data ?? [], from, to, weekStart, stableThresholds, amount, labels)
  }, [calendar, values, rows, columns, columnLabelStep, data, startKey, endKey, weekStart, stableThresholds, amount, labels])

  const gridRef = React.useRef<HTMLDivElement>(null)
  const boxRef = React.useRef<HTMLDivElement>(null)
  const monthsRef = React.useRef<HTMLDivElement>(null)
  const activeRef = React.useRef('')

  /* the shared tooltip: on the cell of the latest hover or keyboard move */
  type Tip = { el: HTMLElement; text: string; from: 'pointer' | 'keyboard'; rect: DOMRect; rtl: boolean }
  const [tip, setTip] = React.useState<Tip | null>(null)
  const hovered = React.useRef<HTMLElement | null>(null)
  const keyed = React.useRef<HTMLElement | null>(null)
  const showFor = (el: HTMLElement, from: Tip['from']) =>
    setTip({ el, text: el.getAttribute('aria-label') ?? '', from, rect: el.getBoundingClientRect(), rtl: lens && getComputedStyle(el).direction === 'rtl' })
  React.useEffect(() => {
    // New data: the anchored cell may be gone, and its words changed.
    hovered.current = keyed.current = null
    setTip(null)
  }, [model])

  /* opens on the latest week, at once */
  const cols = model?.grid[0]?.length ?? 0
  React.useLayoutEffect(() => {
    const box = boxRef.current
    if (!box || !calendar) return
    const end = box.scrollWidth - box.clientWidth
    box.scrollLeft = getComputedStyle(box).direction === 'rtl' ? -end : end
  }, [calendar, cols, endKey])

  /** Hides a month label the scroll box cuts, so a part of one ("ar") never shows at an edge. */
  const fitMonths = React.useCallback(() => {
    const box = boxRef.current
    const months = monthsRef.current
    if (!box || !months) return
    const b = box.getBoundingClientRect()
    for (const span of months.children as HTMLCollectionOf<HTMLElement>) {
      const r = span.getBoundingClientRect()
      span.style.visibility = r.left < b.left - 0.5 || r.right > b.right + 0.5 ? 'hidden' : ''
    }
  }, [])
  React.useLayoutEffect(() => {
    const box = boxRef.current
    if (!box || !calendar) return
    fitMonths()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(fitMonths)
    observer.observe(box)
    return () => observer.disconnect()
  }, [calendar, model, fitMonths])

  /** Scrolls the box just enough to show the cell and its focus ring. */
  const revealing = React.useRef(false)
  const reveal = (el: HTMLElement) => {
    const box = boxRef.current
    if (!box) return
    const b = box.getBoundingClientRect()
    const r = el.getBoundingClientRect()
    const room = 4
    const before = box.scrollLeft
    if (r.left < b.left + room) box.scrollLeft -= b.left + room - r.left
    else if (r.right > b.right - room) box.scrollLeft += r.right - (b.right - room)
    // The lens was placed after this scroll; its scroll event mustn't hide it.
    if (box.scrollLeft !== before) revealing.current = true
  }

  // The tooltip (and the lens) is placed once per cell, so a scroll that moves the grid hides
  // it, except the one a keyboard move makes to reveal its cell.
  const tipShown = !!tip
  React.useEffect(() => {
    if (!tipShown) return
    const onScroll = (e: Event) => {
      const target = e.target as Node
      if (target !== document && !target.contains?.(gridRef.current)) return
      if (revealing.current) {
        revealing.current = false
        return
      }
      hovered.current = null
      setTip(null)
    }
    window.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return () => window.removeEventListener('scroll', onScroll, { capture: true })
  }, [tipShown])

  const cellAt = (pos: string) => gridRef.current?.querySelector<HTMLElement>(`[data-pos="${pos}"]`) ?? null

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!model) return
    const cell = (e.target as HTMLElement).closest<HTMLElement>('[data-pos]')
    if (!cell) return
    if (e.key === 'Escape') {
      if (tip) {
        e.preventDefault()
        keyed.current = null
        setTip(null)
      }
      return
    }
    const [row, col] = (cell.dataset.pos ?? '').split(':').map(Number)
    const rtl = getComputedStyle(cell).direction === 'rtl'
    const ctrl = e.ctrlKey || e.metaKey
    const rowCells = model.grid[row] ?? []
    let to: string | null | undefined
    switch (e.key) {
      case 'ArrowRight':
        to = rowCells[col + (rtl ? -1 : 1)]?.pos
        break
      case 'ArrowLeft':
        to = rowCells[col + (rtl ? 1 : -1)]?.pos
        break
      case 'ArrowDown':
        to = model.grid[row + 1]?.[col]?.pos
        break
      case 'ArrowUp':
        to = model.grid[row - 1]?.[col]?.pos
        break
      case 'Home':
        to = ctrl ? model.first : rowCells.find(Boolean)?.pos
        break
      case 'End':
        to = ctrl ? model.last : [...rowCells].reverse().find(Boolean)?.pos
        break
      default:
        return
    }
    // At an edge the key does nothing, and doesn't scroll the page either.
    e.preventDefault()
    const el = to ? cellAt(to) : null
    if (!el) return
    keyed.current = el
    // Revealed first, so the tooltip and the lens are placed where the cell ends up.
    reveal(el)
    el.focus({ preventScroll: true })
  }

  const onFocus = (e: React.FocusEvent<HTMLDivElement>) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-pos]')
    if (!el || !gridRef.current?.contains(el)) return
    const pos = el.dataset.pos ?? ''
    if (pos !== activeRef.current) {
      const prev = cellAt(activeRef.current)
      if (prev) prev.tabIndex = -1
      el.tabIndex = 0
      activeRef.current = pos
    }
    // A keyboard move is the latest thing the reader did: it takes the tooltip from a hovered cell.
    if (keyed.current === el || focusVisible(el)) {
      keyed.current = el
      showFor(el, 'keyboard')
    }
  }

  const onBlur = (e: React.FocusEvent<HTMLDivElement>) => {
    if (gridRef.current?.contains(e.relatedTarget as Node | null)) return
    keyed.current = null
    setTip((t) => (t?.from === 'keyboard' ? null : t))
  }

  const onPointerOver = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-pos]')
    if (!el || el === hovered.current) return
    hovered.current = el
    showFor(el, 'pointer')
  }

  // Leaving clears the pointer's tooltip; one a later keyboard move put up stays.
  const onPointerLeave = () => {
    hovered.current = null
    setTip((t) => (t?.from === 'pointer' ? null : t))
  }

  // The lens: centred on the cell, its copy shifted so that cell's centre lands on its centre.
  const slot = calendar ? 12 : 20
  const lensAt = tip && lens && model ? tip : null
  const lensBox = lensAt && {
    x: lensAt.rect.left + lensAt.rect.width / 2 - LENS / 2,
    y: lensAt.rect.top + lensAt.rect.height / 2 - LENS / 2,
  }
  let lensLayer: React.ReactNode = null
  if (lensAt && lensBox && model) {
    const at = slotAt(model, lensAt.el.dataset.pos ?? '', slot, lensAt.rtl)
    lensLayer = (
      <Lens x={lensBox.x} y={lensBox.y} tx={LENS / 2 - ZOOM * (at.x + slot / 2)} ty={LENS / 2 - ZOOM * (at.y + slot / 2)}>
        <LensCells model={model} dot={shape === 'dot'} slot={slot} rtl={lensAt.rtl} />
      </Lens>
    )
  }

  const gridName = ariaLabelledBy ? undefined : (ariaLabel ?? (calendar ? labels.heatmapCalendarName : labels.heatmapMatrixName))
  const width = cols * CALENDAR_PITCH - 2

  const grid = (
    <div
      ref={gridRef}
      role="grid"
      aria-label={gridName}
      aria-labelledby={ariaLabelledBy}
      data-slot="heatmap-grid"
      className="flex flex-col gap-0.5"
      onKeyDown={onKeyDown}
      onFocus={onFocus}
      onBlur={onBlur}
      onPointerOver={onPointerOver}
      onPointerLeave={onPointerLeave}
    >
      {model &&
        (calendar ? (
          <CalendarCells model={model} activeRef={activeRef} dot={shape === 'dot'} />
        ) : (
          <MatrixCells model={model} activeRef={activeRef} corner={labels.heatmapRowHeader} dot={shape === 'dot'} />
        ))}
    </div>
  )

  // Row labels beside the scrolling box, so they stay in view while it scrolls. Visual only: the
  // calendar's cells say their dates, the matrix has real row headers (read out only).
  const rowLabels = (model?.rowLabels ?? []).map((text, row) => (
    <div key={row} className={cn('whitespace-nowrap', calendar ? 'h-3 leading-3' : 'h-5 leading-5')}>
      {text}
    </div>
  ))

  return (
    <div {...divProps} data-slot="heatmap" data-variant={variant} data-shape={shape} className={cn('flex min-w-0 flex-col gap-4', className)}>
      <div className="flex min-w-0">
        <div aria-hidden className={cn('flex shrink-0 flex-col text-2xs font-medium text-text-muted', calendar ? 'gap-2' : 'gap-0.5')} style={{ width: 36 }}>
          <div className="h-4" />
          {calendar ? <div className="flex flex-col gap-0.5">{rowLabels}</div> : rowLabels}
        </div>
        {/* -m-1 p-1: room for the 4px focus ring without moving the cells off the content edge. */}
        <div ref={boxRef} data-slot="heatmap-scroll" className="-m-1 min-w-0 overflow-x-auto p-1" onScroll={calendar ? fitMonths : undefined}>
          {calendar ? (
            <div className="flex w-max flex-col gap-2">
              <div ref={monthsRef} aria-hidden className="relative h-4 text-2xs leading-4 font-medium whitespace-nowrap text-text-muted" style={{ width: Math.max(0, width) }}>
                {model?.months.map((m) => (
                  <span key={m.col} className="absolute top-0" style={{ insetInlineStart: m.col * CALENDAR_PITCH }}>
                    {m.text}
                  </span>
                ))}
              </div>
              {grid}
            </div>
          ) : (
            <div className="w-max">{grid}</div>
          )}
        </div>
      </div>
      {legend && (
        <div aria-hidden data-slot="heatmap-legend" className="flex items-center justify-start gap-1.5 text-2xs leading-4 text-text-muted">
          <span>{labels.heatmapLess}</span>
          <span className="flex gap-0.5">
            {([0, 1, 2, 3, 4] as const).map((level) =>
              shape === 'dot' ? (
                <span key={level} className="flex size-3 shrink-0 items-center justify-center">
                  <span style={dotStyle(level, CALENDAR_DOTS)} />
                </span>
              ) : (
                <span key={level} className="size-3 shrink-0 rounded-[1.5px]" style={fillStyle(level)} />
              ),
            )}
          </span>
          <span>{labels.heatmapMore}</span>
        </div>
      )}
      {lensLayer}
      {tip && (
        <FollowTip
          box={lensBox ? { x: lensBox.x, y: lensBox.y, width: LENS, height: LENS } : { x: tip.rect.left, y: tip.rect.top, width: tip.rect.width, height: tip.rect.height }}
          text={tip.text}
        />
      )}
    </div>
  )
}
