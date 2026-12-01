'use client'

import * as React from 'react'
import { flushSync } from 'react-dom'
import { Calendar, NavArrowDown } from 'iconoir-react'
import { Avatar } from '@uisatin/ui/avatar'
import { Badge } from '@uisatin/ui/badge'
import { Button } from '@uisatin/ui/button'
import { Dot, type DotTone } from '@uisatin/ui/dot'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'
import { curve, easeSize, measure } from '@uisatin/ui/pixel-motion'
import { dateTimeFormat } from '@uisatin/ui/relative-time'

/**
 * ChangeHistory, 1:1 with the uiKit `Change history` card (4395:15495): the edits made to one
 * record, newest first, under a title with the number of changes in a small neutral Badge.
 *
 * - The card: bg/popover (one step up from the page in dark, the same surface on a page as in a popover), a 1px border/default edge, radius-md (8), 10px padding, the shadcn/sm
 *   shadow, 312 wide. The title row and the list are 16 apart.
 * - A rail on the left, 12 wide and 10 from the entries: the newest change wears a 12px ring
 *   (a border/default hairline, border/strong in dark so the rail reads on the darker card) round an 8px bg/muted disc, every older one an 8px hairline
 *   circle. Hairlines join them, stopping 4px short of each marker.
 * - Each entry, 16 below the one before: who made the change (a 16px Avatar and their name)
 *   and when (the calendar icon and "30 Nov 2026 09:24", muted), then 8 below them a box
 *   (transparent, a border/subtle hairline, border/default in dark, radius-md, 8px padding, so it sits on whatever surface the card does) with the change: its label,
 *   muted ("Updated:"), the old value struck out in subtle text when `previous` is given, a Dot in
 *   the value's tone and the value.
 *
 * Text is Label/xs (12/12 medium); the title is Label/md (13/18 medium).
 *
 * Long histories fold: past `collapsedCount` (3) entries the card shows the newest three and a
 * tertiary "Show all 6 changes" button under them (its edge on the change boxes' edge, a
 * chevron after it). Opening and folding ease the list's height downward, 300 ms on the pixel
 * grid; under reduced motion it just takes its size. Open, the list holds every entry but shows at most `maxVisible` (5) at once and scrolls
 * the rest inside the card; the button says "Show less". `expanded` / `defaultExpanded` /
 * `onExpandedChange` hold the state.
 */

/** The words Change history says on its own. They join SatinLabels, so the app translates them there. */
export const changeHistoryLabels = {
  /** The card's title. */
  changeHistory: 'Change history',
  /** Before an entry's value when the entry has no `label` of its own. */
  changeUpdated: 'Updated:',
  /** Read after the title, in place of the count badge: "3 changes". */
  changeCount: (count: number) => `${count} ${count === 1 ? 'change' : 'changes'}`,
  /** When there are no entries. */
  noChanges: 'No changes yet',
  /** The fold's button while the list is folded: "Show all 6 changes". */
  showAllChanges: (count: number) => `Show all ${count} changes`,
  /** The fold's button while the list is open. */
  showFewerChanges: 'Show less',
  /** Read before a struck-out old value, for screen readers: "Stage: from Interview to Offer". */
  changeFrom: 'from',
  /** Read before the new value when an old one is shown. */
  changeTo: 'to',
}

type ChangeHistoryLabels = typeof changeHistoryLabels
declare module '@uisatin/ui/labels' {
  interface SatinLabelSet extends ChangeHistoryLabels {}
}

const useLabels = () => {
  const labels = useSatinLabels()
  return React.useMemo(() => ({ ...changeHistoryLabels, ...labels }), [labels])
}

/* ---------- types ---------- */

export interface ChangeHistoryActor {
  /** Shown next to the avatar. Its initials fill the avatar when there is no `avatar`. */
  name: string
  /** In place of the initials, 16px: an Avatar in the person's tone, or their photo. */
  avatar?: React.ReactNode
}

export interface ChangeHistoryEntry {
  id: string
  /** Who made the change: the person, by first and last name. */
  actor: ChangeHistoryActor
  /** When the change was made. */
  at: Date | string | number
  /** Before the value, muted: "Stage:", "Owner:". Defaults to the `changeUpdated` label, "Updated:". */
  label?: React.ReactNode
  /** What the field became. */
  value: React.ReactNode
  /** What the field was before: shown struck out ahead of `value`. Leave it out for a first value. */
  previous?: React.ReactNode
  /** The Dot's tone before the value. `null` leaves the dot out. */
  tone?: DotTone | null
}

/* ---------- parts ---------- */

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => [...word][0]?.toLocaleUpperCase() ?? '')
    .join('')

/** "30 Nov 2026 09:24": the design's order, with the month named in `dateLocale`. In local time unless `timeZone` says otherwise. */
export function formatChangeTime(date: Date, locale: string, timeZone?: string): string {
  const parts: Record<string, string> = {}
  for (const p of dateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).formatToParts(date))
    parts[p.type] = p.value
  return `${parts.day} ${parts.month?.replace(/\.$/, '')} ${parts.year} ${parts.hour}:${parts.minute}`
}

const noSubscribe = () => () => {}
/**
 * False on the server and while hydrating, true after. The server can't know the reader's
 * timezone, so the server and hydration write UTC and the first client render puts the local
 * time in (React doesn't patch text that differs at hydration).
 */
const useHydrated = () =>
  React.useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  )

/** The marker on the rail, centred on the entry's 16px top row, and the hairline down to the next one. */
function Marker({ current }: { current: boolean }) {
  return (
    <span aria-hidden data-slot="change-history-rail" className="relative flex w-3 shrink-0 justify-center">
      <span className="flex h-4 items-center">
        {current ? (
          <span data-slot="change-history-marker" data-current="" className="flex size-3 items-center justify-center rounded-full border border-border-default dark:border-border-strong">
            <span className="size-2 rounded-full bg-bg-muted" />
          </span>
        ) : (
          <span data-slot="change-history-marker" className="size-2 rounded-full border border-border-default dark:border-border-strong" />
        )}
      </span>
      {/* 4px below this marker to 4px above the next one, which sits 16px down in the next entry. */}
      <span
        data-slot="change-history-line"
        className={cn(
          'absolute -bottom-4 left-1/2 -translate-x-1/2 border-s border-border-default dark:border-border-strong [li:last-child>*>&]:hidden',
          current ? 'top-[18px]' : 'top-4',
        )}
      />
    </span>
  )
}

export interface ChangeHistoryItemProps extends Omit<React.ComponentProps<'li'>, 'children'> {
  entry: ChangeHistoryEntry
  /** The newest entry: a ring on the rail instead of a circle. */
  current?: boolean
  /** How the time is written. Defaults to "30 Nov 2026 09:24", in `dateLocale`. */
  formatTime?: (date: Date) => string
}

/** One change: the marker on the rail, who and when, and the box with the value. */
export function ChangeHistoryItem({ entry, current = false, formatTime, className, ...props }: ChangeHistoryItemProps) {
  const labels = useLabels()
  const date = entry.at instanceof Date ? entry.at : new Date(entry.at)
  const hydrated = useHydrated()
  const time = formatTime ? formatTime(date) : formatChangeTime(date, labels.dateLocale, hydrated ? undefined : 'UTC')
  const tone = entry.tone === undefined ? 'sky' : entry.tone
  return (
    <li data-slot="change-history-item" className={cn('flex gap-2.5', className)} {...props}>
      <Marker current={current} />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex min-w-0 items-center gap-2 text-xs leading-3 font-medium tracking-normal">
          <span className="flex min-w-0 items-center gap-1.5">
            {/* Hidden, like the rail: the name says who. */}
            <span aria-hidden className="flex size-4 shrink-0 items-center justify-center overflow-clip rounded-full">
              {entry.actor.avatar ?? <Avatar initials={initialsOf(entry.actor.name)} size={16} />}
            </span>
            <span data-slot="change-history-actor" className="truncate text-text-default">
              {entry.actor.name}
            </span>
          </span>
          <time
            data-slot="change-history-time"
            dateTime={date.toISOString()}
            className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-text-muted tabular-nums"
            suppressHydrationWarning
          >
            <Calendar aria-hidden className="size-3.5 shrink-0" strokeWidth={1.875} />
            {time}
          </time>
        </div>
        <div data-slot="change-history-change" className="rounded-md border border-border-subtle dark:border-border-default p-2 text-xs leading-3 font-medium tracking-normal">
          {/* 16 high with or without the Dot, so every box is the same height. */}
          <div className="flex min-h-4 min-w-0 items-center gap-1">
            <span className="shrink-0 text-text-muted">{entry.label ?? labels.changeUpdated}</span>
            {entry.previous != null && (
              // The old value, struck out in subtle text; it gives way first when the row is tight.
              <del className="min-w-0 shrink-[2] truncate text-text-subtle line-through">
                <span className="sr-only">{labels.changeFrom} </span>
                {entry.previous}
              </del>
            )}
            <span className="flex min-w-0 items-center gap-1 text-text-default">
              {entry.previous != null && <span className="sr-only">{labels.changeTo} </span>}
              {tone && <Dot tone={tone} />}
              <span className="truncate">{entry.value}</span>
            </span>
          </div>
        </div>
      </div>
    </li>
  )
}

/* ---------- the card ---------- */

/** The fold eases like Activity timeline's: 300 ms on the sliding pill's curve. */
const FOLD_MS = 300
const FOLD = curve(0.32, 0.72, 0, 1)

export interface ChangeHistoryProps extends Omit<React.ComponentProps<'section'>, 'title' | 'children'> {
  /** The changes, newest first. The first one is drawn as the current one. */
  entries: ChangeHistoryEntry[]
  /** Defaults to the `changeHistory` label, "Change history". */
  title?: React.ReactNode
  /** The number in the badge. Defaults to the number of entries; `false` hides the badge. */
  count?: number | false
  /** How each time is written. Defaults to "30 Nov 2026 09:24", in `dateLocale`. */
  formatTime?: (date: Date) => string
  /** The title's heading level. */
  titleAs?: 'h2' | 'h3' | 'h4'
  /** How many entries show while the list is folded. `false` never folds. */
  collapsedCount?: number | false
  /** How many entries show at once while open; past that the list scrolls. `false` never scrolls. */
  maxVisible?: number | false
  /** Whether the whole list shows (controlled). */
  expanded?: boolean
  defaultExpanded?: boolean
  onExpandedChange?: (expanded: boolean) => void
}

/**
 * The card: the title and count, and the entries on their rail. `ref` and other props go to the
 * `section`, which is named by the title.
 */
export function ChangeHistory({
  entries,
  title,
  count,
  formatTime,
  titleAs: TitleTag = 'h3',
  collapsedCount = 3,
  maxVisible = 5,
  expanded: expandedProp,
  defaultExpanded = false,
  onExpandedChange,
  className,
  ...props
}: ChangeHistoryProps) {
  const labels = useLabels()
  const titleId = React.useId()
  const listId = React.useId()
  const shown = count === undefined ? entries.length : count

  const [expandedState, setExpandedState] = React.useState(defaultExpanded)
  const expanded = expandedProp ?? expandedState
  const setExpanded = (next: boolean) => {
    if (expandedProp === undefined) setExpandedState(next)
    onExpandedChange?.(next)
  }
  // While the list folds, every entry stays until the box has eased up past them.
  const [closing, setClosing] = React.useState(false)
  const [seen, setSeen] = React.useState(expanded)
  if (seen !== expanded) {
    setSeen(expanded)
    setClosing(!expanded)
  }
  const folds = collapsedCount !== false && entries.length > collapsedCount
  const visible = folds && !expanded && !closing ? entries.slice(0, collapsedCount) : entries
  const scrolls = maxVisible !== false && visible.length > maxVisible

  const listRef = React.useRef<HTMLOListElement>(null)
  const scrollRef = React.useRef<HTMLDivElement>(null)
  /** From the top of the list to the bottom of its `n`th entry, unrounded. */
  const heightThrough = React.useCallback((n: number) => {
    const list = listRef.current
    const last = list?.children[n - 1]
    return list && last ? last.getBoundingClientRect().bottom - list.getBoundingClientRect().top : undefined
  }, [])

  // The scroll window ends at the bottom of the last entry that fits, so exactly that many show.
  const [windowHeight, setWindowHeight] = React.useState<number>()
  React.useLayoutEffect(() => {
    const list = listRef.current
    if (!scrolls || !list) return setWindowHeight(undefined)
    const update = () => setWindowHeight(heightThrough(Number(maxVisible)))
    update()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(update)
    observer.observe(list)
    return () => observer.disconnect()
  }, [scrolls, maxVisible, heightThrough])

  // Opening and folding ease the box's height on the pixel grid, so the card grows and shrinks
  // downward from the entries already there (MOTION.md rule 1, through pixel-motion).
  const lastHeight = React.useRef<number>(undefined)
  const wasExpanded = React.useRef(expanded)
  React.useLayoutEffect(() => {
    const box = scrollRef.current
    const from = lastHeight.current
    if (wasExpanded.current === expanded) return
    wasExpanded.current = expanded
    if (!box || from === undefined || collapsedCount === false) return setClosing(false)
    if (!expanded) box.scrollTop = 0
    const all = listRef.current ? measure(listRef.current).height : from
    const to = expanded ? (scrolls ? (heightThrough(Number(maxVisible)) ?? all) : all) : (heightThrough(collapsedCount) ?? from)
    const animation = easeSize(box, { from, to, duration: FOLD_MS, ease: FOLD })
    if (expanded) return
    if (!animation) return setClosing(false)
    // Landed: easeSize has just put the box's own overflow back, so drop the folded entries in this
    // same microtask, before a paint shows the five-entry scroll window (and its scrollbar) again.
    // Cancelled by a new call (opened again mid-way): that call owns the box, nothing to drop.
    animation.finished.then(
      () => flushSync(() => setClosing(false)),
      () => {},
    )
  }, [expanded, scrolls, maxVisible, collapsedCount, heightThrough])
  // The box's height after every commit: where the next fold starts from. Declared last, so it
  // runs after the fold above has read the height before this commit.
  React.useLayoutEffect(() => {
    if (scrollRef.current) lastHeight.current = measure(scrollRef.current).height
  })

  return (
    <section
      data-slot="change-history"
      aria-labelledby={titleId}
      className={cn(
        'flex w-[312px] max-w-full flex-col gap-4 rounded-md bg-bg-popover p-2.5 [border:var(--border-width-strong)_solid_var(--border-default)]',
        '[box-shadow:0_1px_3px_0_var(--effect-shadow-sm),0_1px_2px_-1px_var(--effect-shadow-sm)]',
        className,
      )}
      {...props}
    >
      <div className="flex items-center gap-1">
        <TitleTag id={titleId} className="m-0 text-sm leading-[18px] font-medium text-text-default">
          {title ?? labels.changeHistory}
          {shown !== false && <span className="sr-only">, {labels.changeCount(shown)}</span>}
        </TitleTag>
        {shown !== false && (
          <Badge aria-hidden size="sm" className="px-1.5 py-0.5 text-xs leading-3">
            {new Intl.NumberFormat(labels.dateLocale).format(shown)}
          </Badge>
        )}
      </div>
      {entries.length ? (
        <div className="flex flex-col gap-2">
          <div
            ref={scrollRef}
            data-slot="change-history-scroll"
            data-scrolls={scrolls ? '' : undefined}
            // A scrolling window takes focus so the keyboard can scroll it; it is named by the title.
            tabIndex={scrolls ? 0 : undefined}
            role={scrolls ? 'group' : undefined}
            aria-labelledby={scrolls ? titleId : undefined}
            // 4px of slack each side (-mx-1 px-1): the box clips while it eases and scrolls, and
            // the rail's ring sits on its left edge, where a clip would shave its hairline.
            className={cn('relative -mx-1 px-1', scrolls && 'overflow-y-auto overscroll-contain rounded-md outline-none focus-visible:shadow-border-focus')}
            style={scrolls && windowHeight ? { maxHeight: windowHeight } : undefined}
          >
            {/* role="list": with list-style none, Safari would drop the list semantics. */}
            <ol ref={listRef} id={listId} role="list" data-slot="change-history-list" className="m-0 flex list-none flex-col gap-4 p-0">
              {visible.map((entry, i) => (
                <ChangeHistoryItem key={entry.id} entry={entry} current={i === 0} formatTime={formatTime} />
              ))}
            </ol>
          </div>
          {folds && (
            <Button
              variant="tertiary"
              size="xs"
              data-slot="change-history-fold"
              aria-expanded={expanded}
              aria-controls={listId}
              onClick={() => setExpanded(!expanded)}
              // Its edge lines up with the change boxes': past the rail (12) and its gap (10).
              className="ms-[22px] self-start text-xs text-text-muted"
            >
              {expanded ? labels.showFewerChanges : labels.showAllChanges(entries.length)}
              <NavArrowDown aria-hidden className={cn('[stroke-width:1.875]', expanded && 'rotate-180')} />
            </Button>
          )}
        </div>
      ) : (
        <p className="text-xs leading-3 font-medium text-text-muted">{labels.noChanges}</p>
      )}
    </section>
  )
}
