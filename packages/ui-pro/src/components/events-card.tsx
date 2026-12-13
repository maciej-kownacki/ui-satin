'use client'

import * as React from 'react'
import { Calendar, MapPin, NavArrowLeft, NavArrowRight, Xmark } from 'iconoir-react'
import { Popover as PopoverPrimitive } from 'radix-ui'
import { AVATAR_TOOLTIP_DELAY, Avatar, type AvatarTone } from '@uisatin/ui/avatar'
import type { BadgeTone } from '@uisatin/ui/badge'
import { bannerMesh } from '@uisatin/ui/banner'
import { Button } from '@uisatin/ui/button'
import { cardVariants } from '@uisatin/ui/card'
import { Dot } from '@uisatin/ui/dot'
import { EmptyState } from '@uisatin/ui/empty-state'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'
import { PopoverPanel } from '@uisatin/ui/popover'
import { Tooltip } from '@uisatin/ui/tooltip'

/**
 * EventsCard: the next few events from a calendar, as a card for a dashboard or an agent's
 * reply. A title ("Coming up") with optional previous and next buttons, then one group per day
 * split by a dashed rule: the date on the left (the day's number as tall as the weekday and
 * month beside it, a red dot on today), its events on the right.
 *
 * - The shell is Card's (`cardVariants`: bg/popover, a border/default edge, radius-2xl, 16px in,
 *   12px at `size="sm"`), full width of its container. The title is Card's (Label/lg); the
 *   previous and next buttons are tertiary icon Buttons, named "Previous events" and "Next
 *   events" in SatinLabels.
 * - An event (`EventsCardEvent`): a 3px bar in its tone's `tone/fg` (Badge's tones, brand by
 *   default, the same colour the Scheduler gives it), the title in 13px medium and its time
 *   range ("3:00 – 3:45 PM", written in `dateLocale`) in text/muted, with an optional
 *   `venue` (a 14px mark right after the title: a map pin in text/muted in person, the Google
 *   Meet, Microsoft Teams and Zoom logos in their own colours) and `location` after the time,
 *   and `meta` (an AvatarGroup, a Badge) at the row's end. With `href` or
 *   `onClick` the title is a link or a button stretched over the row, with List Item's
 *   bg/hover and a 2px focus ring inside the row; `meta` stays its own control on top.
 * - An event's details (`EventsCardEventPopover`, passed as its `details`, or `attendees`, `note`,
 *   `joinUrl` and `directionsUrl` on an item in `events`): the row becomes a button that opens a
 *   popover below it (above only when there is under 240px below and more room above), Popover's
 *   320px surface with the title, when (the full date, then the time), where (the venue's mark and
 *   name, the location, and at its end the row's `href` as "Open in calendar" with "Join" for a
 *   call or "Directions" in person), a note in a card (two lines, then "Show more") and the
 *   attendees (20px faces with their reply's badge, full names, a muted role; three, then the
 *   rest's faces stacked with "+N more", their names in a tooltip). `EventPopover` is the same
 *   popover on any trigger.
 * - A featured row (`EventsCardFeatured`, passed as the card's `featured`): a panel on Banner's
 *   mesh the full width of the card's content, under the title and above the days, with a 32px
 *   picture (round by default) level with the title, a line under it, an action and, with
 *   `onDismiss`, a close button.
 *   For a demo meeting or an invite to answer.
 * - The days scroll inside the card past `maxHeight` (400px by default), the title staying put;
 *   while more is below, the list's last 32px fade out, and once it is scrolled down its first
 *   32px fade too (one mask, so the same in Light and Dark).
 *   The empty state takes exactly `maxHeight`, so the card is as tall empty as it is full.
 * - In a container under 400px (an agent's reply, a narrow column) or at `size="sm"`, each date
 *   sits above its events instead of beside them.
 * - Nothing to show: an EmptyState, "No upcoming events" (or your `empty`).
 *
 * Two ways in: `events` (one array, grouped by day and sorted for you) or the parts
 * (`EventsCardDay` holding `EventsCardEvent`s). Today is the client's
 * own day, worked out after hydration so a server render never disagrees; pass `today` to fix
 * it (tests, another time zone). Times are the browser's local ones.
 *
 * Screen readers: the card is a `group` named by its title. The days are a list; each day's
 * date is a `<time dateTime>` read in full ("Friday, December 11, today", with
 * `aria-current="date"` on today), and it names that day's list of events. An interactive
 * event's link or button is named by its title and described by its time. A venue mark is an
 * image named by the venue ("Google Meet") next to a `location`; without one the venue's name is
 * written out and the mark is hidden. A row with details is a button with `aria-haspopup="dialog"`
 * and `aria-expanded`; its popover is a dialog named by the event's title, its attendees a list
 * named by their heading, each reply read after the name ("Rajesh Kumar, Accepted"). Escape, a
 * press outside and the close button close it, and focus goes
 * back to the row's button. When the days overflow, their scroller is a tab stop so
 * the keyboard can scroll it. No motion beyond the rows' colour on hover.
 *
 * Other props, `ref` included, go to the card's root `div` (EventsCard) or each part's own
 * element: the day's `li`, the event's `li`, the featured row's `div`, the popover's panel.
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
  /** The venues' names: the marks' names, or written out when an event has no `location`. */
  eventsCardInPerson: 'In person',
  eventsCardGoogleMeet: 'Google Meet',
  eventsCardTeams: 'Microsoft Teams',
  eventsCardZoom: 'Zoom',
  /** A day read in full: "Friday, December 11, today". `date` is written in `dateLocale`. */
  eventsCardDay: (date: string, today: boolean) => (today ? `${date}, today` : date),
  /** The event popover: the attendees' heading, the count past the three shown, the where row's buttons (a call's Join, an in-person venue's Directions, the event in the calendar). */
  eventsCardAttendees: (count: number) => `Attendees · ${count}`,
  eventsCardMoreAttendees: (count: number) => `+${count} more`,
  eventsCardJoin: 'Join',
  eventsCardDirections: 'Directions',
  eventsCardOpenInCalendar: 'Open in calendar',
  /** The note's toggle when it runs past two lines. */
  eventsCardShowMore: 'Show more',
  eventsCardShowLess: 'Show less',
  /** An attendee's reply, read after their name (the badge on the face is hidden). */
  eventsCardAccepted: 'Accepted',
  eventsCardDeclined: 'Declined',
  eventsCardTentative: 'Maybe',
  eventsCardPending: 'Awaiting response',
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

/** Where an event happens: in person, or the call app it runs on. */
export type EventsCardVenue = 'in-person' | 'google-meet' | 'teams' | 'zoom'

// The call apps' own logos, in their brand colours. The one exception to semantic tokens in the
// kit: a logo is drawn in its owner's colours, the same in Light and Dark (each mark brings its
// own tile or holds up on its own, so none needs a backdrop). Google Meet is the 2020 camera mark,
// Microsoft Teams the purple tile with its T and two people (the small shading shapes left out,
// invisible at 14px), Zoom the app icon: a white camera on its blue (#0B5CFF) rounded square.
function GoogleMeetMark(props: React.ComponentProps<'svg'>) {
  return (
    <svg viewBox="0 0 87.5 72" {...props}>
      <path fill="#00832d" d="m49.5 36 8.53 9.75 11.47 7.33 2-17.02-2-16.64-11.69 6.44z" />
      <path fill="#0066da" d="M0 51.5V66c0 3.315 2.685 6 6 6h14.5l3-10.96-3-9.54-9.95-3z" />
      <path fill="#e94235" d="M20.5 0 0 20.5l10.55 3 9.95-3 2.95-9.41z" />
      <path fill="#2684fc" d="M20.5 20.5H0v31h20.5z" />
      <path
        fill="#00ac47"
        d="M82.6 8.68 69.5 19.42v33.66l13.16 10.79c1.97 1.54 4.85.135 4.85-2.37V11c0-2.535-2.945-3.925-4.91-2.32zM49.5 36v15.5h-29V72h43c3.315 0 6-2.685 6-6V53.08z"
      />
      <path fill="#ffba00" d="M63.5 0h-43v20.5h29V36l20-16.57V6c0-3.315-2.685-6-6-6z" />
    </svg>
  )
}
function TeamsMark(props: React.ComponentProps<'svg'>) {
  return (
    <svg viewBox="0 0 2228.833 2073.333" {...props}>
      <path
        fill="#5059c9"
        d="M1554.637 777.5h575.713c54.391 0 98.483 44.092 98.483 98.483v524.398c0 199.901-162.051 361.952-361.952 361.952h-1.711c-199.901.028-361.975-162-362.004-361.901V828.971c0-28.427 23.044-51.471 51.471-51.471z"
      />
      <circle cx="1943.75" cy="440.583" r="233.25" fill="#5059c9" />
      <circle cx="1218.083" cy="336.917" r="336.917" fill="#7b83eb" />
      <path
        fill="#7b83eb"
        d="M1667.323 777.5H717.01c-53.743 1.33-96.257 45.931-95.01 99.676v598.105c-7.505 322.519 247.657 590.16 570.167 598.053 322.51-7.893 577.671-275.534 570.167-598.053V877.176c1.245-53.745-41.268-98.346-95.011-99.676z"
      />
      <rect y="466.5" width="1140.333" height="1140.333" rx="95.01" fill="#4b53bc" />
      <path fill="#fff" d="M820.211 828.193H630.241v517.297H509.211V828.193H320.123V727.844h500.088z" />
    </svg>
  )
}
function ZoomMark(props: React.ComponentProps<'svg'>) {
  return (
    <svg viewBox="0 0 16 16" {...props}>
      <rect width="16" height="16" rx="3.6" fill="#0b5cff" />
      <rect x="3" y="5.25" width="6.9" height="5.5" rx="1.4" fill="#fff" />
      <path fill="#fff" d="m10.7 7.25 1.62-1.3c.4-.32.98-.04.98.47v3.16c0 .51-.58.79-.98.47l-1.62-1.3z" />
    </svg>
  )
}
const venueMarks = {
  'in-person': MapPin,
  'google-meet': GoogleMeetMark,
  teams: TeamsMark,
  zoom: ZoomMark,
}
const venueLabel = {
  'in-person': 'eventsCardInPerson',
  'google-meet': 'eventsCardGoogleMeet',
  teams: 'eventsCardTeams',
  zoom: 'eventsCardZoom',
} as const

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

type Labels = ReturnType<typeof useLabels>

// ICU versions differ in the spaces they put in dates and times (Node writes a thin space around the
// dash and a narrow no-break space before PM, Chrome plain spaces), so normalize them: the server and
// the client must render the same text or React's hydration fails.
const plainSpaces = (text: string) => text.replace(/[\u00a0\u2009\u202f]/g, ' ')

/** An event's time: "3:00 – 3:45 PM", "3:00 PM" without an end, or "All day". */
const formatWhen = (labels: Labels, start: Date, end: Date | undefined, allDay: boolean) => {
  if (allDay) return labels.eventsCardAllDay
  const fmt = new Intl.DateTimeFormat(labels.dateLocale, { hour: 'numeric', minute: '2-digit' })
  return plainSpaces(end ? fmt.formatRange(start, end) : fmt.format(start))
}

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
 * One day: its date (number, weekday, month) and a list of its events, which are the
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
      {/* The numeral is as tall as the two lines beside it: from the first line's cap top to the
          second line's baseline is 16px + Geist's cap height at 13px (0.71 × 13 = 9.2px), 25.2px,
          which is the cap height of Geist at 36px (25.6px; the ramp stops at 24px). At line-height 1
          its cap top sits 5.2px down its box, and the lines' 2px top padding puts their first
          cap top at 5.4px, so the two start and end together. */}
      <time data-slot="events-card-date" dateTime={key} className={cn('flex shrink-0 items-start gap-3', !stacked && 'w-32 @max-[399px]:w-auto')}>
        <span aria-hidden data-slot="events-card-date-number" className="text-[36px] leading-none font-normal text-text-default tabular-nums">
          {date.getDate()}
        </span>
        <span aria-hidden className="flex min-w-0 flex-col pt-0.5">
          <span className="flex items-center gap-1 text-sm leading-4 font-medium text-text-default">
            <span className="truncate">{weekday}</span>
            {isToday && <Dot data-tone="red" className="-mx-1" />}
          </span>
          <span className="truncate text-sm leading-4 text-text-muted">{month}</span>
        </span>
        <span id={labelId} className="sr-only">
          {labels.eventsCardDay(full, isToday)}
        </span>
      </time>
      {/* Beside the date, the list moves up 8px, so the first event's 52px row is centred on the
          date (the 36px numeral and the weekday and month stacked beside it): both centres 18px
          below the date's top. Stacked, the date is above and the gap does the spacing. */}
      <ul aria-labelledby={labelId} className={cn('flex min-w-0 flex-1 flex-col gap-1', !stacked && '-mt-2 @max-[399px]:mt-0')}>
        {children}
      </ul>
    </li>
  )
}

/* ---------- event popover ---------- */

/** One person in an event's popover. */
export interface EventsCardAttendee {
  /** Full first and last name. */
  name: string
  /** A photo's URL, shown round at 24px (pass at least 72px for 3x screens). Left out, or failing to load: an Avatar with the name's initials. */
  avatar?: string
  /** The initials' tone when there is no photo. Default `neutral`. */
  tone?: AvatarTone
  /** Muted, at the row's end: what they are to the event, "Organizer". */
  role?: React.ReactNode
  /** Their reply: a 12px badge on the face's corner (a green check, a red x, an amber "?"), read after the name. `pending` has no badge. */
  response?: EventsCardResponse
}

/** An attendee's reply to the invite. */
export type EventsCardResponse = 'accepted' | 'declined' | 'tentative' | 'pending'

/** What an event's popover shows. */
export interface EventPopoverDetails {
  title: React.ReactNode
  start: EventsCardDate
  end?: EventsCardDate
  allDay?: boolean
  /** The header bar's colour, one of Badge's tones. Default `brand`. */
  tone?: EventsCardTone
  venue?: EventsCardVenue
  location?: React.ReactNode
  /** The call's link: a primary "Join" button at the end of the where row, for a Google Meet, Teams or Zoom venue. */
  joinUrl?: string
  /**
   * The way there: a primary "Directions" button at the end of the where row, for an `in-person`
   * venue, opening in a new tab. Default: a Google Maps search for `location` when it is a string.
   */
  directionsUrl?: string
  /** Everyone invited: the first three listed, then the rest's faces stacked, "+N more", their names in a tooltip. */
  attendees?: EventsCardAttendee[]
  /** A note in a bg/muted card under where the event is, cut at two lines with "Show more". */
  note?: React.ReactNode
  /** The event in the calendar: a secondary "Open in calendar" link at the end of the where row (in a row of its own without one). */
  href?: string
  /** The "Open in calendar" link's target, e.g. `_blank`. */
  target?: string
}

/** How many attendees the popover lists before "+N more", and how many of the rest's faces it stacks. */
const ATTENDEES_SHOWN = 3
const FACES_SHOWN = 3

/** A Google Maps search for a place, the default way to an in-person event. */
const mapsSearch = (place: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('')

// A reply's badge: its tone and its glyph, drawn on an 8px grid with iconoir's round caps and
// joins (two more iconoir icons cost more than these three paths). Pending has none.
const responseBadge = {
  accepted: { tone: 'green', glyph: 'M1.75 4.25 3.25 5.75 6.25 2.25' },
  declined: { tone: 'red', glyph: 'M2.25 2.25l3.5 3.5M5.75 2.25l-3.5 3.5' },
  tentative: { tone: 'amber', glyph: 'M2.75 3a1.25 1.25 0 1 1 1.75 1.15c-.3.13-.5.4-.5.72v.13M4 6.6v.05' },
} as const
const responseLabel = {
  accepted: 'eventsCardAccepted',
  declined: 'eventsCardDeclined',
  tentative: 'eventsCardTentative',
  pending: 'eventsCardPending',
} as const

/**
 * A face at 20px: the photo, or the initials when there is none or it fails, with the reply's
 * badge on its bottom-right corner (`badge={false}` leaves it off). Decorative: the name and the
 * reply are written beside it.
 */
function AttendeeAvatar({ attendee, badge: showBadge = true, className }: { attendee: EventsCardAttendee; badge?: boolean; className?: string }) {
  const [broken, setBroken] = React.useState<string>()
  const badge = showBadge && attendee.response !== undefined && attendee.response !== 'pending' ? responseBadge[attendee.response] : undefined
  return (
    <span aria-hidden className={cn('relative flex size-5 shrink-0 rounded-full', className)}>
      {attendee.avatar && broken !== attendee.avatar ? (
        <img
          src={attendee.avatar}
          alt=""
          width={24}
          height={24}
          onError={() => setBroken(attendee.avatar)}
          className="size-5 rounded-full object-cover"
        />
      ) : (
        <Avatar size={20} initials={initialsOf(attendee.name)} tone={attendee.tone ?? 'neutral'} />
      )}
      {badge && (
        // 12px, a third of it past the face's corner, cut out of the face by a 2px ring in the
        // popover's own colour. The glyph is that colour too, so it reads on the tone's fill in
        // Light (a dark fill, a white glyph) and in Dark (a light fill, a dark glyph).
        <span
          data-slot="event-popover-response"
          data-response={attendee.response}
          data-tone={badge.tone}
          className="absolute -end-1 -bottom-1 flex size-3 items-center justify-center rounded-full bg-tone-fg text-bg-popover ring-2 ring-bg-popover"
        >
          <svg viewBox="0 0 8 8" fill="none" stroke="currentColor" strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" className="size-2">
            <path d={badge.glyph} />
          </svg>
        </span>
      )}
    </span>
  )
}

/**
 * The attendees past the three listed: up to three of their faces, 20px, each over the last by 6px
 * and cut out of it by a 2px ring in bg/popover, a "+N" face for any beyond those, then "+N more"
 * in text/muted. One button: its tooltip lists their full names, one a line, and its name says
 * the count and the names.
 */
function MoreAttendees({ attendees }: { attendees: EventsCardAttendee[] }) {
  const labels = useLabels()
  const faces = attendees.slice(0, FACES_SHOWN)
  const beyond = attendees.length - faces.length
  const more = labels.eventsCardMoreAttendees(attendees.length)
  const face = 'ring-2 ring-bg-popover not-first:-ms-1.5'
  return (
    <Tooltip
      side="top"
      delay={AVATAR_TOOLTIP_DELAY}
      label={
        <span className="flex flex-col">
          {attendees.map((attendee, i) => (
            <span key={`${attendee.name}-${i}`}>{attendee.name}</span>
          ))}
        </span>
      }
    >
      <button
        type="button"
        data-slot="event-popover-more"
        aria-label={`${more}: ${attendees.map((a) => a.name).join(', ')}`}
        className="flex cursor-default items-center gap-2 self-start rounded-md outline-none focus-visible:[box-shadow:0_0_0_2px_var(--action-focus-ring)]"
      >
        <span aria-hidden className="flex">
          {faces.map((attendee, i) => (
            <AttendeeAvatar key={`${attendee.name}-${i}`} attendee={attendee} badge={false} className={face} />
          ))}
          {beyond > 0 && <Avatar data-slot="event-popover-more-count" size={20} initials={`+${beyond}`} tone="neutral" className={face} />}
        </span>
        <span aria-hidden className="text-sm leading-5 text-text-muted">
          {more}
        </span>
      </button>
    </Tooltip>
  )
}

/**
 * The note in a bg/muted card under where the event is: two lines, then "Show more" opens the
 * rest in place ("Show less" closes it). The toggle shows only when the note runs past two lines.
 */
function EventNote({ note }: { note: React.ReactNode }) {
  const labels = useLabels()
  const textRef = React.useRef<HTMLDivElement>(null)
  const textId = React.useId()
  const [expanded, setExpanded] = React.useState(false)
  const [overflows, setOverflows] = React.useState(false)
  React.useLayoutEffect(() => {
    const el = textRef.current
    if (el && !expanded) setOverflows(el.scrollHeight > el.clientHeight + 1)
  }, [note, expanded])
  return (
    <div data-slot="event-popover-note" className="flex flex-col items-start gap-0.5 rounded-lg bg-bg-muted px-2.5 pt-2 pb-1">
      <div
        ref={textRef}
        id={textId}
        data-expanded={expanded ? '' : undefined}
        className={cn('text-sm leading-5 break-words text-text-default', !expanded && 'line-clamp-2')}
      >
        {note}
      </div>
      {(overflows || expanded) && (
        <Button variant="tertiary" size="xs" aria-expanded={expanded} aria-controls={textId} onClick={() => setExpanded((v) => !v)} className="-ms-1.5">
          {expanded ? labels.eventsCardShowLess : labels.eventsCardShowMore}
        </Button>
      )}
    </div>
  )
}

const factIcon = 'flex h-5 shrink-0 items-center *:size-4'

export interface EventPopoverPanelProps extends EventPopoverDetails, Omit<React.ComponentProps<'div'>, 'title'> {
  /** Runs on the close button. */
  onClose?: () => void
}

/**
 * The event popover's panel in place: no trigger, no positioning (docs, previews, a layer you
 * anchor yourself). Popover's surface, 320px: the title (no tone bar, no venue mark: the where row
 * has it) with a close button, when (the full date, then the time or "All day"), where (the
 * venue's mark and name, the location, and at the row's end "Open in calendar" with `href` and
 * "Join" for a call with `joinUrl` or "Directions" in person), the `note` in a card (two lines,
 * then "Show more"), the attendees (a 20px face with the `response` badge, the full name, a muted
 * `role`; three, then the rest's faces stacked with "+N more", their names in a tooltip). Other
 * props, `ref` included, go to the panel's `div` (a `dialog` named by the title).
 */
export function EventPopoverPanel({
  title,
  start: startProp,
  end: endProp,
  allDay = false,
  tone = 'brand',
  venue,
  location,
  joinUrl,
  directionsUrl,
  attendees,
  note,
  href,
  target,
  onClose,
  className,
  ...props
}: EventPopoverPanelProps) {
  const labels = useLabels()
  const attendeesId = React.useId()
  const start = toDate(startProp)
  const end = endProp === undefined ? undefined : toDate(endProp)
  const day = plainSpaces(new Intl.DateTimeFormat(labels.dateLocale, { weekday: 'long', month: 'long', day: 'numeric' }).format(start))
  const when = formatWhen(labels, start, end, allDay)
  const Mark = venue === undefined ? (location != null ? MapPin : undefined) : venueMarks[venue]
  const venueName = venue === undefined ? undefined : labels[venueLabel[venue]]
  const place = venueName ?? location
  const placeDetail = venueName !== undefined ? location : undefined
  const call = venue !== undefined && venue !== 'in-person'
  const hasJoin = call && joinUrl !== undefined
  const directions = venue === 'in-person' ? (directionsUrl ?? (typeof location === 'string' ? mapsSearch(location) : undefined)) : undefined
  const shown = attendees?.slice(0, ATTENDEES_SHOWN) ?? []
  const rest = attendees?.slice(ATTENDEES_SHOWN) ?? []

  // At the where row's end, centred on it, the name and location truncating before them; in a row
  // of their own, at the same end, when there is no place.
  const actions = (href !== undefined || hasJoin || directions !== undefined) && (
    <div data-slot="event-popover-actions" className="flex shrink-0 items-center gap-2 self-center">
      {href !== undefined && (
        <Button asChild variant="secondary" size="xs">
          <a href={href} target={target} rel={target === '_blank' ? 'noopener noreferrer' : undefined}>
            {labels.eventsCardOpenInCalendar}
          </a>
        </Button>
      )}
      {hasJoin && (
        <Button asChild variant="primary" size="xs">
          <a href={joinUrl} target="_blank" rel="noopener noreferrer" data-slot="event-popover-join">
            {labels.eventsCardJoin}
          </a>
        </Button>
      )}
      {directions !== undefined && (
        <Button asChild variant="primary" size="xs">
          <a href={directions} target="_blank" rel="noopener noreferrer" data-slot="event-popover-directions">
            {labels.eventsCardDirections}
          </a>
        </Button>
      )}
    </div>
  )

  const header = (
    // A step up from the panel's 13px title: the event's name is what the popover is about. No tone
    // bar: the popover opens from its row, which has one; no venue mark: the where row below has it.
    // The title leaves room for the close button.
    <span className={cn('block min-w-0 text-base leading-6 break-words', onClose && 'pe-7')}>{title}</span>
  )

  const body = (
    <>
      <div data-slot="event-popover-facts" className="flex flex-col gap-2 text-sm leading-5">
        <div data-slot="event-popover-when" className="flex gap-2">
          <span aria-hidden className={cn(factIcon, 'text-text-muted')}>
            <Calendar />
          </span>
          <div className="min-w-0 flex-1">
            <time dateTime={dayKey(start)} className="block text-text-default">
              {day}
            </time>
            <time dateTime={allDay ? dayKey(start) : start.toISOString()} className="block text-text-muted tabular-nums">
              {when}
            </time>
          </div>
        </div>
        {place != null ? (
          <div data-slot="event-popover-where" className="flex gap-2">
            {Mark && (
              <span aria-hidden className={cn(factIcon, 'text-text-muted')}>
                <Mark data-slot="event-popover-venue" data-venue={venue} />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-text-default">{place}</p>
              {placeDetail != null && <p className="truncate text-text-muted">{placeDetail}</p>}
            </div>
            {actions}
          </div>
        ) : (
          actions && <div className="flex justify-end">{actions}</div>
        )}
      </div>
      {note != null && <EventNote note={note} />}
      {attendees !== undefined && attendees.length > 0 && (
        <div data-slot="event-popover-attendees" className="flex flex-col gap-2">
          <p id={attendeesId} className="text-xs leading-4 text-text-muted">
            {labels.eventsCardAttendees(attendees.length)}
          </p>
          <ul aria-labelledby={attendeesId} className="flex flex-col gap-2">
            {shown.map((attendee, i) => (
              <li key={`${attendee.name}-${i}`} className="flex min-w-0 items-center gap-2">
                <AttendeeAvatar attendee={attendee} />
                <p className="min-w-0 flex-1 truncate text-sm leading-5 text-text-default">{attendee.name}</p>
                {attendee.response !== undefined && <span className="sr-only">, {labels[responseLabel[attendee.response]]}</span>}
                {attendee.role != null && <p className="shrink-0 text-xs leading-4 text-text-muted">{attendee.role}</p>}
              </li>
            ))}
          </ul>
          {rest.length > 0 && <MoreAttendees attendees={rest} />}
        </div>
      )}
    </>
  )

  return (
    <PopoverPanel
      {...props}
      title={header}
      body={
        <>
          {onClose && (
            // First in the body, so first in the tab order; placed in the corner by the panel's own
            // `relative`, outside the title so it stays out of the panel's name.
            <Button variant="tertiary" size="xs" iconOnly aria-label={labels.close} onClick={onClose} className="absolute end-1.5 top-1.5">
              <Xmark aria-hidden />
            </Button>
          )}
          {body}
        </>
      }
      closeButton={false}
      data-event-popover=""
      className={cn('[&>[data-slot=popover-body]]:min-h-0 [&>[data-slot=popover-body]]:gap-3 [&>[data-slot=popover-body]]:overflow-y-auto [&>[data-slot=popover-body]]:overscroll-contain [&>[data-slot=popover-body]]:pt-3', className)}
    />
  )
}

/** Opened by a click (not `defaultOpen`): only then does focus move into the panel. */
type Opened = React.RefObject<boolean>

/** The least room below the trigger that still opens the popover downward: its title, when and where with its buttons. */
const POPOVER_MIN_HEIGHT = 240

/**
 * @internal Which side the event popover opens on, and the room it has there. Below unless the
 * room under the trigger (to the viewport's bottom, less the gap and the 8px margin) is under
 * `minHeight` and the room above is larger. The popover takes the room it gets and scrolls.
 */
export function pickEventPopoverSide(
  anchor: { top: number; bottom: number },
  viewportHeight: number,
  { sideOffset = 8, padding = 8, minHeight = POPOVER_MIN_HEIGHT }: { sideOffset?: number; padding?: number; minHeight?: number } = {},
): { side: 'top' | 'bottom'; room: number } {
  const below = viewportHeight - anchor.bottom - sideOffset - padding
  const above = anchor.top - sideOffset - padding
  const side = below >= minHeight || below >= above ? 'bottom' : 'top'
  return { side, room: Math.max(0, Math.floor(side === 'bottom' ? below : above)) }
}

interface FloatingProps {
  /** The side it opens on. Default: below the trigger, unless there is under 240px of room there and more above. */
  side?: 'top' | 'right' | 'bottom' | 'left'
  align?: 'start' | 'center' | 'end'
  sideOffset?: number
  /** Portal target. Default `document.body`. */
  container?: HTMLElement | null
}

type FloatingPanelProps = FloatingProps & EventPopoverPanelProps & { opened: Opened; anchor: React.RefObject<HTMLElement | null> }

/** The panel in Radix's Popover Content, in its Portal: mounted only while open. */
function FloatingPanel({ container, ...props }: FloatingPanelProps) {
  return (
    <PopoverPrimitive.Portal container={container}>
      <FloatingContent {...props} />
    </PopoverPrimitive.Portal>
  )
}

/**
 * Positioned on the side `pickEventPopoverSide` picks when it opens (or the given `side`), shifted
 * to stay 8px inside the viewport. Radix would flip a popover that doesn't fit whole to a side
 * where it does, so the first rows of a card opened upward; capped at the room on its side, it
 * always fits there, never flips, and its body scrolls instead.
 */
function FloatingContent({ side, align = 'end', sideOffset = 8, opened, anchor, ...panel }: Omit<FloatingPanelProps, 'container'>) {
  // Measured once per opening: the content mounts when the popover opens.
  const [auto] = React.useState(() => {
    const el = anchor.current
    if (side !== undefined || !el || typeof window === 'undefined') return undefined
    return pickEventPopoverSide(el.getBoundingClientRect(), window.innerHeight, { sideOffset })
  })
  return (
    <PopoverPrimitive.Content
      asChild
      side={side ?? auto?.side ?? 'bottom'}
      align={align}
      sideOffset={sideOffset}
      collisionPadding={8}
      // Open by default (a page that loads with it open), focus stays where it is; opened by a
      // click or a key, it moves into the panel.
      onOpenAutoFocus={(e) => {
        if (!opened.current) e.preventDefault()
      }}
    >
      <EventPopoverPanel
        {...panel}
        style={auto ? ({ '--satin-event-popover-room': `${auto.room}px`, ...panel.style } as React.CSSProperties) : panel.style}
        className={cn(
          'pointer-events-auto z-50 origin-(--radix-popover-content-transform-origin) focus-visible:outline-none',
          // Where it doesn't fit whole, it is as tall as the room there is and its body scrolls
          // under the title.
          auto
            ? 'max-h-[min(var(--radix-popover-content-available-height),var(--satin-event-popover-room))]'
            : 'max-h-(--radix-popover-content-available-height)',
          'data-[state=open]:animate-[satin-enter_var(--duration-base)_var(--ease-out)]',
          panel.className,
        )}
      />
    </PopoverPrimitive.Content>
  )
}

/** Open state, controlled or not, remembering whether a click opened it. */
function useOpen(open: boolean | undefined, defaultOpen: boolean | undefined, onOpenChange: ((open: boolean) => void) | undefined) {
  const [own, setOwn] = React.useState(defaultOpen ?? false)
  const opened = React.useRef(false)
  const isOpen = open ?? own
  const setOpen = React.useCallback(
    (next: boolean) => {
      if (next) opened.current = true
      setOwn(next)
      onOpenChange?.(next)
    },
    [onOpenChange],
  )
  return [isOpen, setOpen, opened] as const
}

export interface EventPopoverProps extends EventPopoverDetails, FloatingProps, Omit<React.ComponentProps<'div'>, 'title' | 'children'> {
  /** The trigger, rendered with `asChild`: a Button, a link-like button. */
  children?: React.ReactNode
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

/**
 * An event's details in a popover, opened by its `children` (the trigger, `asChild`): who is
 * coming (full names, a role or a reply), when, where, a note and a link to the calendar. Below
 * the trigger, aligned to its end by default (`side`, `align`); above it only when there is under
 * 240px below and more room above. Shifted to stay inside the viewport, and as tall as the room it
 * has, its body scrolling. Escape, a press outside and the close button close it, and focus goes
 * back to the trigger. Other props, `ref` included, go to the panel's `div`.
 */
export function EventPopover({ children, open: openProp, defaultOpen, onOpenChange, ...props }: EventPopoverProps) {
  const [open, setOpen, opened] = useOpen(openProp, defaultOpen, onOpenChange)
  const anchor = React.useRef<HTMLButtonElement>(null)
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      {children != null && (
        <PopoverPrimitive.Trigger asChild ref={anchor}>
          {children}
        </PopoverPrimitive.Trigger>
      )}
      <FloatingPanel {...props} anchor={anchor} opened={opened} onClose={() => setOpen(false)} />
    </PopoverPrimitive.Root>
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
  /** Where it happens: a 14px mark after the title (a map pin, or the Google Meet, Microsoft Teams, Zoom logo), with the venue's name written out after the time when there is no `location`. */
  venue?: EventsCardVenue
  /** After the time, muted: a room, a meeting link. */
  location?: React.ReactNode
  /** At the row's end, its own control on top of the row's link: an AvatarGroup, a Badge. */
  meta?: React.ReactNode
  /** Makes the row a link to the event. */
  href?: string
  /** Link target, e.g. `_blank`. */
  target?: string
  /** Makes the row a button. With `details`, it runs when the row opens them. */
  onClick?: React.MouseEventHandler<HTMLButtonElement>
  /**
   * An `EventsCardEventPopover`, the event's details: the row becomes a button that opens them in a
   * popover anchored to the row, and `href` moves into its where row as "Open in calendar".
   */
  details?: React.ReactNode
  /** The details popover's open state, controlled. */
  detailsOpen?: boolean
  /** Opens the popover on the first render; focus stays where it is until a click opens it again. */
  defaultDetailsOpen?: boolean
  onDetailsOpenChange?: (open: boolean) => void
}

interface EventsCardEventContextValue {
  details: EventPopoverDetails
  anchor: React.RefObject<HTMLElement | null>
  opened: Opened
  close: () => void
}
const EventsCardEventContext = React.createContext<EventsCardEventContextValue | null>(null)

/**
 * One event: its tone's bar, the title, the time and `location`, `meta` at the end. With `href`
 * or `onClick` the whole row is its target; with `details` the row opens them. Other props, `ref`
 * included, go to its `li`.
 */
export function EventsCardEvent({
  title,
  start: startProp,
  end: endProp,
  allDay = false,
  tone = 'brand',
  venue,
  location,
  meta,
  href,
  target,
  onClick,
  details: popover,
  detailsOpen,
  defaultDetailsOpen,
  onDetailsOpenChange,
  className,
  ...props
}: EventsCardEventProps) {
  const labels = useLabels()
  const timeId = React.useId()
  const [open, setOpen, opened] = useOpen(detailsOpen, defaultDetailsOpen, onDetailsOpenChange)
  const anchor = React.useRef<HTMLElement>(null)
  const start = toDate(startProp)
  const end = endProp === undefined ? undefined : toDate(endProp)
  const when = formatWhen(labels, start, end, allDay)
  const hasPopover = popover != null
  const interactive = hasPopover || href !== undefined || onClick !== undefined
  const Mark = venue === undefined ? undefined : venueMarks[venue]
  const venueName = venue === undefined ? undefined : labels[venueLabel[venue]]

  // As in List's Item: the title is the link or button, and its ::after covers the row.
  const stretch = 'outline-none after:absolute after:inset-0'
  const titleText = <span className="block min-w-0 truncate">{title}</span>
  const titleNode = hasPopover ? (
    // Radix's Trigger gives it aria-haspopup="dialog", aria-expanded and aria-controls.
    <PopoverPrimitive.Trigger asChild>
      <button
        type="button"
        aria-describedby={timeId}
        data-slot="events-card-event-target"
        onClick={(e) => !open && onClick?.(e)}
        className={cn(stretch, 'block min-w-0 cursor-pointer text-start')}
      >
        {titleText}
      </button>
    </PopoverPrimitive.Trigger>
  ) : href !== undefined ? (
      <a
        href={href}
        target={target}
        rel={target === '_blank' ? 'noopener noreferrer' : undefined}
        aria-describedby={timeId}
        data-slot="events-card-event-target"
        className={cn(stretch, 'block min-w-0 text-inherit no-underline')}
      >
        {titleText}
      </a>
    ) : onClick ? (
      <button type="button" aria-describedby={timeId} data-slot="events-card-event-target" onClick={onClick} className={cn(stretch, 'block min-w-0 cursor-pointer text-start')}>
        {titleText}
      </button>
    ) : (
      titleText
    )

  const row = (
    <li
      data-slot="events-card-event"
      data-tone={tone}
      // While its popover is open the row is in the selected look, so it is clear which event it is about.
      data-open={hasPopover && open ? '' : undefined}
      className={cn(
        'relative flex min-w-0 items-stretch gap-3 rounded-lg px-2 py-1.5 data-open:bg-bg-selected',
        interactive &&
          'transition-colors duration-(--duration-fast) ease-(--ease-out) hover:bg-bg-hover has-[[data-slot=events-card-event-target]:focus-visible]:[box-shadow:inset_0_0_0_2px_var(--action-focus-ring)]',
        className,
      )}
      {...props}
    >
      {/* 6px in at the top and the bottom: shorter than the title and time it marks, centred on them. */}
      <span aria-hidden data-slot="events-card-event-bar" className="my-1.5 w-[3px] shrink-0 rounded-full bg-tone-fg" />
      <div className="min-w-0 flex-1">
        {/* The venue's mark follows the title, 6px on, centred on its 20px line; the title
            truncates before it. */}
        <div className="flex min-w-0 items-center gap-1.5 text-sm leading-5 font-medium text-text-default">
          {titleNode}
          {Mark && (
            // Named by the venue next to a location; hidden when the venue's name is written out
            // in the time line.
            <Mark
              data-slot="events-card-venue"
              data-venue={venue}
              role={location != null ? 'img' : undefined}
              aria-label={location != null ? venueName : undefined}
              aria-hidden={location != null ? undefined : true}
              className="size-3.5 shrink-0 text-text-muted"
            />
          )}
        </div>
        <p className="flex min-w-0 items-center gap-1 text-sm leading-5 text-text-muted">
          <time id={timeId} dateTime={allDay ? dayKey(start) : start.toISOString()} className="shrink-0 tabular-nums">
            {when}
          </time>
          {(venue !== undefined || location != null) && <span aria-hidden>·</span>}
          {(location != null || venueName !== undefined) && <span className="min-w-0 truncate">{location ?? venueName}</span>}
        </p>
      </div>
      {meta != null && <div className="relative z-10 flex shrink-0 items-center">{meta}</div>}
    </li>
  )
  if (!hasPopover) return row
  const context: EventsCardEventContextValue = {
    details: { title, start: startProp, end: endProp, allDay, tone, venue, location, href, target },
    anchor,
    opened,
    close: () => setOpen(false),
  }
  // The popover hangs off the whole row; the title's button is only its trigger.
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      {/* Radix types the Anchor's ref as a div's; asChild puts it on the row's li. */}
      <PopoverPrimitive.Anchor asChild ref={anchor as React.RefObject<HTMLDivElement | null>}>
        {row}
      </PopoverPrimitive.Anchor>
      <EventsCardEventContext.Provider value={context}>{popover}</EventsCardEventContext.Provider>
    </PopoverPrimitive.Root>
  )
}

export interface EventsCardEventPopoverProps
  extends Pick<EventPopoverDetails, 'joinUrl' | 'directionsUrl' | 'attendees' | 'note'>,
    FloatingProps,
    Omit<React.ComponentProps<'div'>, 'title' | 'children'> {}

/**
 * The popover of an `EventsCardEvent`, passed as its `details`: the row's own title, tone, time,
 * venue, location and `href` (as "Open in calendar"), plus what only the popover shows, the
 * `attendees`, the `note`, the call's `joinUrl` and an in-person venue's `directionsUrl`. Below the row, aligned to its end by
 * default. Other props, `ref` included, go to the panel's `div`.
 */
export function EventsCardEventPopover({ joinUrl, directionsUrl, attendees, note, ...props }: EventsCardEventPopoverProps) {
  const row = React.useContext(EventsCardEventContext)
  if (!row) throw new Error('EventsCardEventPopover goes in an EventsCardEvent\'s `details`.')
  return (
    <FloatingPanel
      {...row.details}
      {...props}
      joinUrl={joinUrl}
      directionsUrl={directionsUrl}
      attendees={attendees}
      note={note}
      anchor={row.anchor}
      opened={row.opened}
      onClose={row.close}
    />
  )
}

/* ---------- featured ---------- */

export interface EventsCardFeaturedProps extends Omit<React.ComponentProps<'div'>, 'title'> {
  title: React.ReactNode
  /** The line under the title, muted. */
  description?: React.ReactNode
  /** A picture on the left, filling a 32px slot level with the title's top (`object-fit: cover`): an `<img>` of at least 96px for 3x screens, a video still. */
  media?: React.ReactNode
  /** The slot's shape: `circle` for a person's photo, `square` (radius-lg) for a still or a logo. Default `circle`. */
  mediaShape?: 'circle' | 'square'
  /** At the end: a Button ("Start now"). Under the text when the card is narrow. */
  action?: React.ReactNode
  /** Shows a close button at the row's end, and runs on it: take the row out of `featured` there. */
  onDismiss?: () => void
  /** The close button's name. Default: the `dismiss` label ("Dismiss"). */
  dismissLabel?: string
  /** `mesh`: Banner's glows over bg/card (its horizontal pair, one line or two). `plain`: bg/muted. Default `mesh`. */
  background?: 'mesh' | 'plain'
}

/**
 * A highlighted row above the days, the full width of the card's content: a panel on Banner's
 * mesh (or bg/muted, `background="plain"`) with a picture, a title, a line, an action and, with `onDismiss`, a close button. Pass it as the
 * card's `featured`. Other props, `ref` included, go to its `div`.
 */
export function EventsCardFeatured({
  title,
  description,
  media,
  mediaShape = 'circle',
  action,
  onDismiss,
  dismissLabel,
  background = 'mesh',
  className,
  ...props
}: EventsCardFeaturedProps) {
  const labels = useLabels()
  const glow = bannerMesh.horizontal[description != null ? 'two' : 'one']
  // As in Banner: the light glow in Multiply shows on white and is gone on dark, the dark glow in
  // Screen glows on dark and is gone on white, so the mesh follows the theme without variables.
  const glowClass = 'pointer-events-none absolute -inset-px -z-10 size-[calc(100%+2px)] max-w-none object-cover'
  return (
    <div
      data-slot="events-card-featured"
      data-background={background}
      className={cn(
        'relative isolate flex items-center gap-2 overflow-clip rounded-xl border border-border-default p-2',
        background === 'mesh' ? 'bg-bg-card' : 'bg-bg-muted',
        className,
      )}
      {...props}
    >
      {background === 'mesh' && (
        <>
          <img src={glow.light} alt="" aria-hidden className={cn(glowClass, 'mix-blend-multiply')} />
          <img src={glow.dark} alt="" aria-hidden className={cn(glowClass, 'mix-blend-screen')} />
        </>
      )}
      {/* The picture starts level with the title's first line, outside the wrapping part, so an
          action that wraps under the text starts at the text's edge, not under the picture. */}
      <div className="flex min-w-0 flex-1 items-start gap-3">
        {media != null && (
          <span
            aria-hidden
            data-slot="events-card-featured-media"
            data-shape={mediaShape}
            className={cn(
              'flex size-8 shrink-0 overflow-hidden bg-bg-card *:size-full *:object-cover',
              mediaShape === 'circle' ? 'rounded-full' : 'rounded-lg',
            )}
          >
            {media}
          </span>
        )}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2 self-center">
          <div className="min-w-40 flex-1">
            <p className="text-sm leading-5 font-medium text-text-default">{title}</p>
            {description != null && <p className="text-sm leading-5 text-text-muted">{description}</p>}
          </div>
          {action != null && <div className="flex shrink-0 items-center">{action}</div>}
        </div>
      </div>
      {onDismiss && (
        <Button
          variant="tertiary"
          size="xs"
          iconOnly
          aria-label={dismissLabel ?? labels.dismiss}
          onClick={onDismiss}
          className="shrink-0 @max-[399px]:self-start"
        >
          <Xmark aria-hidden />
        </Button>
      )}
    </div>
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
  venue?: EventsCardVenue
  location?: React.ReactNode
  meta?: React.ReactNode
  href?: string
  /** With any of these four, the row opens an `EventsCardEventPopover` with them. */
  attendees?: EventsCardAttendee[]
  note?: React.ReactNode
  joinUrl?: string
  directionsUrl?: string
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
  /** An `EventsCardFeatured` under the title, the full width of the card, above the days (or the empty state). Leave it out to hide the row, e.g. from its `onDismiss`. */
  featured?: React.ReactNode
  /** The events, in any order: grouped by their start's day and sorted. */
  events?: EventsCardItem[]
  /** Runs when an event in `events` without `href` is clicked, which makes those rows buttons; for an event with a popover, when the popover opens. */
  onEventClick?: (event: EventsCardItem) => void
  /** The day to mark as today. Default: the browser's today, once on the client. */
  today?: EventsCardDate
  /** `sm`: 12px in and each date above its events, for a chat or a side panel. Default `md`. */
  size?: 'sm' | 'md'
  /** The days' height before they scroll inside the card (a number is px); the empty state takes exactly this height. `"none"` lets the card grow. Default 400. */
  maxHeight?: number | string
  /** Shown when there is nothing to list, centred in `maxHeight`. Default: an EmptyState, "No upcoming events". */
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
  featured,
  events,
  onEventClick,
  today: todayProp,
  size = 'md',
  maxHeight = 400,
  empty,
  className,
  style,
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
  const scrollerRef = React.useRef<HTMLDivElement>(null)

  const days = events
    ? byDay(events).map(([key, day]) => (
        <EventsCardDay key={key} date={day.date}>
          {day.events.map((item) => {
            const { id, attendees, note, joinUrl, directionsUrl, ...e } = item
            const hasDetails = (attendees?.length ?? 0) > 0 || note != null || joinUrl !== undefined || directionsUrl !== undefined
            return hasDetails ? (
              <EventsCardEvent
                key={id}
                {...e}
                details={<EventsCardEventPopover attendees={attendees} note={note} joinUrl={joinUrl} directionsUrl={directionsUrl} />}
                onDetailsOpenChange={onEventClick ? (open) => open && onEventClick(item) : undefined}
              />
            ) : (
              <EventsCardEvent key={id} {...e} onClick={e.href === undefined && onEventClick ? () => onEventClick(item) : undefined} />
            )
          })}
        </EventsCardDay>
      ))
    : React.Children.toArray(children)
  const hasDays = days.length > 0

  // While more of the days is below, their last 32px fade out; once they are scrolled down, their
  // first 32px fade too, so what passes under the title dissolves instead of being cut (the mask
  // follows the scroll, so there is no motion of its own). A list that overflows with nothing focusable in it becomes a
  // tab stop, so the keyboard can scroll it.
  React.useEffect(() => {
    const el = scrollerRef.current
    if (!el || !hasDays) return
    const update = () => {
      const overflow = el.scrollHeight - el.clientHeight > 1
      el.toggleAttribute('data-fade-start', overflow && el.scrollTop > 1)
      el.toggleAttribute('data-fade-end', overflow && el.scrollTop < el.scrollHeight - el.clientHeight - 1)
      const focusable = el.querySelector('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])')
      if (overflow && !focusable) el.setAttribute('tabindex', '0')
      else el.removeAttribute('tabindex')
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update)
    ro?.observe(el)
    if (el.firstElementChild) ro?.observe(el.firstElementChild)
    return () => {
      el.removeEventListener('scroll', update)
      ro?.disconnect()
    }
  }, [hasDays])

  return (
    <div
      data-slot="events-card"
      data-size={size}
      role="group"
      aria-labelledby={shownTitle != null ? titleId : undefined}
      className={cn(cardVariants({ size }), '@container w-full', className)}
      style={{ '--satin-events-card-max-height': typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight, ...style } as React.CSSProperties}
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
      {featured != null && (
        <div data-slot="events-card-featured-row" className="px-(--card-pad) pt-(--card-pad)">
          {featured}
        </div>
      )}
      {hasDays ? (
        <div
          ref={scrollerRef}
          data-slot="events-card-body"
          className="max-h-(--satin-events-card-max-height) overflow-y-auto overscroll-contain outline-none focus-visible:[box-shadow:inset_0_0_0_2px_var(--action-focus-ring)] data-fade-end:[mask-image:linear-gradient(to_bottom,black_calc(100%_-_32px),transparent)] data-fade-start:[mask-image:linear-gradient(to_bottom,transparent,black_32px)] data-fade-start:data-fade-end:[mask-image:linear-gradient(to_bottom,transparent,black_32px,black_calc(100%_-_32px),transparent)]"
        >
          <EventsCardContext.Provider value={context}>
            <ul data-slot="events-card-days" className="flex flex-col">
              {days}
            </ul>
          </EventsCardContext.Provider>
        </div>
      ) : (
        <div data-slot="events-card-body" data-empty="" className="flex h-(--satin-events-card-max-height) flex-col items-stretch justify-center">
          {empty ?? (
            <EmptyState icon={<Calendar />} title={labels.eventsCardEmpty} description={labels.eventsCardEmptyDescription} className="w-auto max-w-none" />
          )}
        </div>
      )}
    </div>
  )
}
