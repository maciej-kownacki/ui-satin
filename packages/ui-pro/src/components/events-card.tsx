'use client'

import * as React from 'react'
import { Calendar, NavArrowLeft, NavArrowRight } from 'iconoir-react'
import type { BadgeTone } from '@uisatin/ui/badge'
import { Button } from '@uisatin/ui/button'
import { cardVariants } from '@uisatin/ui/card'
import { Dot } from '@uisatin/ui/dot'
import { EmptyState } from '@uisatin/ui/empty-state'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'

/**
 * EventsCard: the next few events from a calendar, as a card for a dashboard or an agent's
 * reply. A title ("Coming up") with optional previous and next buttons, then one group per day
 * split by a dashed rule: the date on the left (the day's number, month and weekday, a brand
 * dot on today), its events on the right.
 *
 * - The shell is Card's (`cardVariants`: bg/popover, a border/default edge, radius-2xl, 16px in,
 *   12px at `size="sm"`), full width of its container. The title is Card's (Label/lg); the
 *   previous and next buttons are tertiary icon Buttons, named "Previous events" and "Next
 *   events" in SatinLabels.
 * - An event (`EventsCardEvent`): a 3px bar in its tone's `tone/fg` (Badge's tones, brand by
 *   default, the same colour the Scheduler gives it), the title in 13px medium and its time
 *   range ("3:00 – 3:45 PM", written in `dateLocale`) in text/muted, with an optional
 *   `location` after it and `meta` (an AvatarGroup, a Badge) at the row's end. With `href` or
 *   `onClick` the title is a link or a button stretched over the row, with List Item's
 *   bg/hover and a 2px focus ring inside the row; `meta` stays its own control on top.
 * - A featured row (`EventsCardFeatured`): a bg/muted panel with a picture, a title, a line under
 *   it and an action, for a demo meeting or an invite to answer.
 * - In a container under 400px (an agent's reply, a narrow column) or at `size="sm"`, each date
 *   sits above its events instead of beside them.
 * - Nothing to show: an EmptyState, "No upcoming events" (or your `empty`).
 *
 * Two ways in: `events` (one array, grouped by day and sorted for you) or the parts
 * (`EventsCardDay` holding `EventsCardEvent`s and `EventsCardFeatured`). Today is the client's
 * own day, worked out after hydration so a server render never disagrees; pass `today` to fix
 * it (tests, another time zone). Times are the browser's local ones.
 *
 * Screen readers: the card is a `group` named by its title. The days are a list; each day's
 * date is a `<time dateTime>` read in full ("Friday, December 11, today", with
 * `aria-current="date"` on today), and it names that day's list of events. An interactive
 * event's link or button is named by its title and described by its time. No motion beyond the
 * rows' colour on hover.
 *
 * Other props, `ref` included, go to the card's root `div` (EventsCard) or each part's own
 * element: the day's `li`, the event's `li`, the featured row's `li`.
 */

/** The words the Events card says on its own. They join SatinLabels, so the app translates them there. */
export const eventsCardLabels = {
  /** The card's title when it isn't given. */
  eventsCardTitle: 'Coming up',
  /** The header's buttons. */
  eventsCardPrevious: 'Previous events',
  eventsCardNext: 'Next events',
  /** The card with no events. */
  eventsCardEmpty: 'No upcoming events',
  eventsCardEmptyDescription: 'Meetings and events on your calendar show up here.',
  /** An event's time when it lasts all day. */
  eventsCardAllDay: 'All day',
  /** A day read in full: "Friday, December 11, today". `date` is written in `dateLocale`. */
  eventsCardDay: (date: string, today: boolean) => (today ? `${date}, today` : date),
}

type EventsCardLabels = typeof eventsCardLabels
declare module '@uisatin/ui/labels' {
  interface SatinLabelSet extends EventsCardLabels {}
}

const useLabels = () => {
  const labels = useSatinLabels()
  return React.useMemo(() => ({ ...eventsCardLabels, ...labels }), [labels])
}

/** Badge's tones: the colour of an event's bar. */
export type EventsCardTone = BadgeTone

/** A date as a `Date`, or as a string: `2026-12-11` is that local day, anything else goes to `new Date()`. */
export type EventsCardDate = Date | string

const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/
const toDate = (value: EventsCardDate) => {
  if (value instanceof Date) return value
  if (DAY_ONLY.test(value)) {
    const [y, m, d] = value.split('-').map(Number)
    return new Date(y, m - 1, d)
  }
  return new Date(value)
}

/** A day's local date as `YYYY-MM-DD`: the `dateTime` of its `<time>` and the key events are grouped by. */
const dayKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

// Today on the client, as a key that only changes when the day does. The server has no today:
// nothing is marked until hydration, so the two renders always agree.
const noSubscribe = () => () => {}
const clientToday = () => dayKey(new Date())
const serverToday = () => null

interface EventsCardContextValue {
  today: string | null
  stacked: boolean
}
const EventsCardContext = React.createContext<EventsCardContextValue>({ today: null, stacked: false })

/* ---------- day ---------- */

export interface EventsCardDayProps extends React.ComponentProps<'li'> {
  /** The day. */
  date: EventsCardDate
  /** Marks the day as today (the dot and "today" read out). Default: whether `date` is the card's today. */
  today?: boolean
}

/**
 * One day: its date (number, month, weekday) and a list of its events, which are the
 * `children` (`EventsCardEvent`, `EventsCardFeatured`). Other props, `ref` included, go to its `li`.
 */
export function EventsCardDay({ date: dateProp, today: todayProp, className, children, ...props }: EventsCardDayProps) {
  const labels = useLabels()
  const { today: todayKey, stacked } = React.useContext(EventsCardContext)
  const date = toDate(dateProp)
  const key = dayKey(date)
  const isToday = todayProp ?? key === todayKey
  const labelId = React.useId()
  const locale = labels.dateLocale
  const month = new Intl.DateTimeFormat(locale, { month: 'long' }).format(date)
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(date)
  const full = new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric' }).format(date)

  return (
    <li
      data-slot="events-card-day"
      data-today={isToday || undefined}
      aria-current={isToday ? 'date' : undefined}
      className={cn(
        'flex gap-4 border-t border-dashed border-border-default p-(--card-pad) first:border-t-0',
        stacked ? 'flex-col gap-2' : '@max-[399px]:flex-col @max-[399px]:gap-2',
        className,
      )}
      {...props}
    >
      <time data-slot="events-card-date" dateTime={key} className={cn('flex shrink-0 items-start gap-2', !stacked && 'w-28 @max-[399px]:w-auto')}>
        <span aria-hidden className="text-2xl leading-8 font-semibold text-text-default tabular-nums">
          {date.getDate()}
        </span>
        <span aria-hidden className="flex min-w-0 flex-col pt-0.5">
          <span className="flex items-center gap-1 text-sm leading-4 font-medium text-text-default">
            <span className="truncate">{month}</span>
            {isToday && <Dot data-tone="brand" className="-mx-1" />}
          </span>
          <span className="text-sm leading-4 text-text-muted">{weekday}</span>
        </span>
        <span id={labelId} className="sr-only">
          {labels.eventsCardDay(full, isToday)}
        </span>
      </time>
      <ul aria-labelledby={labelId} className="flex min-w-0 flex-1 flex-col gap-1">
        {children}
      </ul>
    </li>
  )
}

/* ---------- event ---------- */

export interface EventsCardEventProps extends Omit<React.ComponentProps<'li'>, 'title' | 'onClick'> {
  title: React.ReactNode
  /** When it starts. Without `end` only the start time shows. */
  start: EventsCardDate
  /** When it ends: the row shows the range, "3:00 – 3:45 PM". */
  end?: EventsCardDate
  /** Shows "All day" in place of the times. */
  allDay?: boolean
  /** The bar's colour, one of Badge's tones. Default `brand`. */
  tone?: EventsCardTone
  /** After the time, muted: a room, "Google Meet". */
  location?: React.ReactNode
  /** At the row's end, its own control on top of the row's link: an AvatarGroup, a Badge. */
  meta?: React.ReactNode
  /** Makes the row a link to the event. */
  href?: string
  /** Link target, e.g. `_blank`. */
  target?: string
  /** Makes the row a button. */
  onClick?: React.MouseEventHandler<HTMLButtonElement>
}

/**
 * One event: its tone's bar, the title, the time and `location`, `meta` at the end. With `href`
 * or `onClick` the whole row is its target. Other props, `ref` included, go to its `li`.
 */
export function EventsCardEvent({
  title,
  start: startProp,
  end: endProp,
  allDay = false,
  tone = 'brand',
  location,
  meta,
  href,
  target,
  onClick,
  className,
  ...props
}: EventsCardEventProps) {
  const labels = useLabels()
  const timeId = React.useId()
  const start = toDate(startProp)
  const end = endProp === undefined ? undefined : toDate(endProp)
  const fmt = new Intl.DateTimeFormat(labels.dateLocale, { hour: 'numeric', minute: '2-digit' })
  const when = allDay ? labels.eventsCardAllDay : end ? fmt.formatRange(start, end) : fmt.format(start)
  const interactive = href !== undefined || onClick !== undefined

  // As in List's Item: the title is the link or button, and its ::after covers the row.
  const stretch = 'outline-none after:absolute after:inset-0'
  const titleText = <span className="block truncate">{title}</span>
  const titleNode =
    href !== undefined ? (
      <a
        href={href}
        target={target}
        rel={target === '_blank' ? 'noopener noreferrer' : undefined}
        aria-describedby={timeId}
        data-slot="events-card-event-target"
        className={cn(stretch, 'text-inherit no-underline')}
      >
        {titleText}
      </a>
    ) : onClick ? (
      <button type="button" aria-describedby={timeId} data-slot="events-card-event-target" onClick={onClick} className={cn(stretch, 'block w-full cursor-pointer text-start')}>
        {titleText}
      </button>
    ) : (
      titleText
    )

  return (
    <li
      data-slot="events-card-event"
      data-tone={tone}
      className={cn(
        'relative flex min-w-0 items-stretch gap-3 rounded-lg px-2 py-1.5',
        interactive &&
          'transition-colors duration-(--duration-fast) ease-(--ease-out) hover:bg-bg-hover has-[[data-slot=events-card-event-target]:focus-visible]:[box-shadow:inset_0_0_0_2px_var(--action-focus-ring)]',
        className,
      )}
      {...props}
    >
      <span aria-hidden data-slot="events-card-event-bar" className="w-[3px] shrink-0 rounded-full bg-tone-fg" />
      <div className="min-w-0 flex-1">
        <div className="text-sm leading-5 font-medium text-text-default">{titleNode}</div>
        <p className="truncate text-sm leading-5 text-text-muted">
          <time id={timeId} dateTime={allDay ? dayKey(start) : start.toISOString()} className="tabular-nums">
            {when}
          </time>
          {location != null && <> · {location}</>}
        </p>
      </div>
      {meta != null && <div className="relative z-10 flex shrink-0 items-center">{meta}</div>}
    </li>
  )
}

/* ---------- featured ---------- */

export interface EventsCardFeaturedProps extends Omit<React.ComponentProps<'li'>, 'title'> {
  title: React.ReactNode
  /** The line under the title, muted. */
  description?: React.ReactNode
  /** A picture on the left, cut to a 48px rounded square: an `<img>`, a video still. */
  media?: React.ReactNode
  /** At the end: a Button ("Start now"). Under the text when the card is narrow. */
  action?: React.ReactNode
}

/**
 * A highlighted row among a day's events: a bg/muted panel with a picture, a title, a line and
 * an action. Other props, `ref` included, go to its `li`.
 */
export function EventsCardFeatured({ title, description, media, action, className, ...props }: EventsCardFeaturedProps) {
  return (
    <li
      data-slot="events-card-featured"
      className={cn('mb-1 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-border-default bg-bg-muted p-2', className)}
      {...props}
    >
      {media != null && (
        <span aria-hidden className="flex size-12 shrink-0 overflow-hidden rounded-lg bg-bg-card [&>img]:size-full [&>img]:object-cover">
          {media}
        </span>
      )}
      <div className="min-w-40 flex-1">
        <p className="text-sm leading-5 font-medium text-text-default">{title}</p>
        {description != null && <p className="text-sm leading-5 text-text-muted">{description}</p>}
      </div>
      {action != null && <div className="flex shrink-0 items-center">{action}</div>}
    </li>
  )
}

/* ---------- card ---------- */

/** One event in `events`. */
export interface EventsCardItem {
  id: string
  title: React.ReactNode
  start: EventsCardDate
  end?: EventsCardDate
  allDay?: boolean
  tone?: EventsCardTone
  location?: React.ReactNode
  meta?: React.ReactNode
  href?: string
}

export interface EventsCardProps extends Omit<React.ComponentProps<'div'>, 'title'> {
  /** The card's title. Default "Coming up" (`eventsCardTitle`); `null` leaves the title out (name the card with `aria-label`). */
  title?: React.ReactNode
  /** Shows the previous button, and runs on it. */
  onPrevious?: () => void
  /** Shows the next button, and runs on it. */
  onNext?: () => void
  previousDisabled?: boolean
  nextDisabled?: boolean
  /** More in the header, after the title: a "See all" link. */
  actions?: React.ReactNode
  /** The events, in any order: grouped by their start's day and sorted. Use the parts as `children` for a featured row. */
  events?: EventsCardItem[]
  /** Runs when an event in `events` without `href` is clicked; makes those rows buttons. */
  onEventClick?: (event: EventsCardItem) => void
  /** The day to mark as today. Default: the browser's today, once on the client. */
  today?: EventsCardDate
  /** `sm`: 12px in and each date above its events, for a chat or a side panel. Default `md`. */
  size?: 'sm' | 'md'
  /** Shown when there is nothing to list. Default: an EmptyState, "No upcoming events". */
  empty?: React.ReactNode
  /** `EventsCardDay`s, when `events` isn't given. */
  children?: React.ReactNode
}

/** Groups events by their start's local day, both sorted by time. */
function byDay(events: EventsCardItem[]) {
  const sorted = [...events].sort((a, b) => toDate(a.start).getTime() - toDate(b.start).getTime())
  const days = new Map<string, { date: Date; events: EventsCardItem[] }>()
  for (const e of sorted) {
    const start = toDate(e.start)
    const key = dayKey(start)
    const day = days.get(key) ?? { date: new Date(start.getFullYear(), start.getMonth(), start.getDate()), events: [] }
    day.events.push(e)
    days.set(key, day)
  }
  return [...days.entries()]
}

/**
 * The card: its title and previous / next, then the days from `events` or `children`, or the
 * empty state. Other props, `ref` included, go to its root `div`.
 */
export function EventsCard({
  title,
  onPrevious,
  onNext,
  previousDisabled = false,
  nextDisabled = false,
  actions,
  events,
  onEventClick,
  today: todayProp,
  size = 'md',
  empty,
  className,
  children,
  ...props
}: EventsCardProps) {
  const labels = useLabels()
  const titleId = React.useId()
  const clientKey = React.useSyncExternalStore(noSubscribe, clientToday, serverToday)
  const today = todayProp !== undefined ? dayKey(toDate(todayProp)) : clientKey
  const context = React.useMemo(() => ({ today, stacked: size === 'sm' }), [today, size])
  const shownTitle = title === undefined ? labels.eventsCardTitle : title
  const nav = onPrevious !== undefined || onNext !== undefined

  const days = events
    ? byDay(events).map(([key, day]) => (
        <EventsCardDay key={key} date={day.date}>
          {day.events.map(({ id, ...e }) => (
            <EventsCardEvent
              key={id}
              {...e}
              onClick={e.href === undefined && onEventClick ? () => onEventClick({ id, ...e }) : undefined}
            />
          ))}
        </EventsCardDay>
      ))
    : React.Children.toArray(children)

  return (
    <div
      data-slot="events-card"
      data-size={size}
      role="group"
      aria-labelledby={shownTitle != null ? titleId : undefined}
      className={cn(cardVariants({ size }), '@container w-full', className)}
      {...props}
    >
      {(shownTitle != null || nav || actions != null) && (
        <div data-slot="events-card-header" className="flex min-h-7 items-center gap-2 px-(--card-pad) pt-(--card-pad)">
          {shownTitle != null && (
            <div id={titleId} className="min-w-0 flex-1 truncate text-base leading-5 font-medium text-text-default">
              {shownTitle}
            </div>
          )}
          {actions != null && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
          {nav && (
            <div className="-me-1.5 flex shrink-0 items-center">
              <Button variant="tertiary" iconOnly aria-label={labels.eventsCardPrevious} disabled={previousDisabled || !onPrevious} onClick={onPrevious}>
                <NavArrowLeft aria-hidden className="rtl:-scale-x-100" />
              </Button>
              <Button variant="tertiary" iconOnly aria-label={labels.eventsCardNext} disabled={nextDisabled || !onNext} onClick={onNext}>
                <NavArrowRight aria-hidden className="rtl:-scale-x-100" />
              </Button>
            </div>
          )}
        </div>
      )}
      {days.length > 0 ? (
        <EventsCardContext.Provider value={context}>
          <ul data-slot="events-card-days" className="flex flex-col">
            {days}
          </ul>
        </EventsCardContext.Provider>
      ) : (
        (empty ?? (
          <EmptyState
            icon={<Calendar />}
            title={labels.eventsCardEmpty}
            description={labels.eventsCardEmptyDescription}
            className="w-auto max-w-none self-stretch"
          />
        ))
      )}
    </div>
  )
}
