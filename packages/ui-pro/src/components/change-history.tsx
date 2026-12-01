'use client'

import * as React from 'react'
import { Calendar } from 'iconoir-react'
import { Avatar } from '@uisatin/ui/avatar'
import { Badge } from '@uisatin/ui/badge'
import { Dot, type DotTone } from '@uisatin/ui/dot'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'
import { dateTimeFormat } from '@uisatin/ui/relative-time'

/**
 * ChangeHistory, 1:1 with the uiKit `Change history` card (4395:15495): the edits made to one
 * record, newest first, under a title with the number of changes in a small neutral Badge.
 *
 * - The card: bg/card, a 1px border/default edge, radius-md (8), 10px padding, the shadcn/sm
 *   shadow, 312 wide. The title row and the list are 16 apart.
 * - A rail on the left, 12 wide and 10 from the entries: the newest change wears a 12px ring
 *   (a border/default hairline) round an 8px bg/muted disc, every older one an 8px hairline
 *   circle. Hairlines join them, stopping 4px short of each marker.
 * - Each entry, 16 below the one before: who made the change (a 16px Avatar and their name)
 *   and when (the calendar icon and "30 Nov 2026 09:24", muted), then 8 below them a box
 *   (bg/card, a border/subtle hairline, radius-md, 8px padding) with the change: its label,
 *   muted ("Updated:"), a Dot in the value's tone and the value.
 *
 * Text is Label/xs (12/12 medium); the title is Label/md (13/18 medium). Nothing moves.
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
  /** In place of the initials, 16px: an Avatar in the person's tone, a photo, an automation's mark. */
  avatar?: React.ReactNode
}

export interface ChangeHistoryEntry {
  id: string
  /** Who made the change: a person, or an automation with a name of its own. */
  actor: ChangeHistoryActor
  /** When the change was made. */
  at: Date | string | number
  /** Before the value, muted: "Stage:", "Owner:". Defaults to the `changeUpdated` label, "Updated:". */
  label?: React.ReactNode
  /** What the field became. */
  value: React.ReactNode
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
          <span data-slot="change-history-marker" data-current="" className="flex size-3 items-center justify-center rounded-full border border-border-default">
            <span className="size-2 rounded-full bg-bg-muted" />
          </span>
        ) : (
          <span data-slot="change-history-marker" className="size-2 rounded-full border border-border-default" />
        )}
      </span>
      {/* 4px below this marker to 4px above the next one, which sits 16px down in the next entry. */}
      <span
        data-slot="change-history-line"
        className={cn(
          'absolute -bottom-4 left-1/2 -translate-x-1/2 border-s border-border-default [li:last-child>*>&]:hidden',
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
        <div data-slot="change-history-change" className="rounded-md border border-border-subtle bg-bg-card p-2 text-xs leading-3 font-medium tracking-normal">
          {/* 16 high with or without the Dot, so every box is the same height. */}
          <div className="flex min-h-4 min-w-0 items-center gap-1">
            <span className="shrink-0 text-text-muted">{entry.label ?? labels.changeUpdated}</span>
            <span className="flex min-w-0 items-center gap-1 text-text-default">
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
}

/**
 * The card: the title and count, and the entries on their rail. `ref` and other props go to the
 * `section`, which is named by the title.
 */
export function ChangeHistory({ entries, title, count, formatTime, titleAs: TitleTag = 'h3', className, ...props }: ChangeHistoryProps) {
  const labels = useLabels()
  const titleId = React.useId()
  const shown = count === undefined ? entries.length : count
  return (
    <section
      data-slot="change-history"
      aria-labelledby={titleId}
      className={cn(
        'flex w-[312px] max-w-full flex-col gap-4 rounded-md bg-bg-card p-2.5 [border:var(--border-width-strong)_solid_var(--border-default)]',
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
        // role="list": with list-style none, Safari would drop the list semantics.
        <ol role="list" data-slot="change-history-list" className="m-0 flex list-none flex-col gap-4 p-0">
          {entries.map((entry, i) => (
            <ChangeHistoryItem key={entry.id} entry={entry} current={i === 0} formatTime={formatTime} />
          ))}
        </ol>
      ) : (
        <p className="text-xs leading-3 font-medium text-text-muted">{labels.noChanges}</p>
      )}
    </section>
  )
}
