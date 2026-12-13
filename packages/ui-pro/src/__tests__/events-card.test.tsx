import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { Button } from '@uisatin/ui/button'
import {
  EventPopover,
  EventPopoverPanel,
  EventsCard,
  EventsCardDay,
  EventsCardEvent,
  EventsCardEventPopover,
  EventsCardFeatured,
  pickEventPopoverSide,
  type EventsCardAttendee,
  type EventsCardItem,
} from '../components/events-card'

const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute)

// Out of order on purpose: the card sorts them and groups them by day.
const events: EventsCardItem[] = [
  { id: 'planning', title: 'Sprint planning', start: at(18, 14), end: at(18, 14, 45), tone: 'green' },
  { id: 'review', title: 'Design review', start: at(11, 15), end: at(11, 15, 45), href: '/events/review' },
  { id: 'one-on-one', title: '1:1 with Athena', start: at(18, 10), end: at(18, 10, 30), location: 'Room 4' },
]

/** Other text (dates) may still carry Intl's narrow spaces; compare with plain ones. */
const plain = (text: string | null) => text!.replace(/\s/g, ' ')

const days = () => within(screen.getByRole('group', { name: 'Coming up' })).getAllByRole('list')[0]

describe('EventsCard', () => {
  it('groups events by day, sorted, each day a list named by its full date', () => {
    renderWithSatin(<EventsCard events={events} today={at(11, 9)} />)
    const dayItems = within(days()).getAllByRole('listitem').filter((li) => li.dataset.slot === 'events-card-day')
    expect(dayItems).toHaveLength(2)
    const first = screen.getByRole('list', { name: 'Friday, December 11, today' })
    const second = screen.getByRole('list', { name: 'Friday, December 18' })
    expect(within(first).getAllByRole('listitem').map((li) => plain(li.textContent))).toEqual(['Design review3:00 – 3:45 PM'])
    expect(within(second).getAllByRole('listitem').map((li) => li.querySelector('.font-medium')!.textContent)).toEqual(['1:1 with Athena', 'Sprint planning'])
    expect(second.textContent).toContain('Room 4')
  })

  it('writes times with plain spaces, so server and client render the same text', () => {
    renderWithSatin(<EventsCard events={events} today={at(11, 9)} />)
    const link = screen.getByRole('link', { name: 'Design review' })
    expect(document.getElementById(link.getAttribute('aria-describedby')!)!.textContent).toBe('3:00 – 3:45 PM')
  })

  it('marks today with aria-current and dates each day in a <time>', () => {
    renderWithSatin(<EventsCard events={events} today="2026-12-11" />)
    const [today, later] = document.querySelectorAll<HTMLElement>('[data-slot="events-card-day"]')
    expect(today.getAttribute('aria-current')).toBe('date')
    expect(today.querySelector('[data-slot="dot"]')!.getAttribute('data-tone')).toBe('red')
    expect(later.hasAttribute('aria-current')).toBe(false)
    expect(later.querySelector('[data-slot="dot"]')).toBeNull()
    expect(today.querySelector('time[data-slot="events-card-date"]')!.getAttribute('dateTime')).toBe('2026-12-11')
    expect(later.querySelector('time[data-slot="events-card-date"]')!.getAttribute('dateTime')).toBe('2026-12-18')
  })

  it('writes the weekday above the month, the full date unchanged for screen readers', () => {
    renderWithSatin(<EventsCard events={events} today="2026-12-11" />)
    const date = document.querySelector('time[data-slot="events-card-date"]')!
    const lines = [...date.querySelectorAll(':scope > span[aria-hidden] > span')].map((line) => line.textContent)
    expect(lines).toEqual(['Fri', 'December'])
    expect(date.querySelector('[data-slot="events-card-date-number"]')!.textContent).toBe('11')
    // The numeral in the regular weight: at 36px a heavier one outweighs the events beside it.
    expect(date.querySelector('[data-slot="events-card-date-number"]')!.className).toContain('font-normal')
    expect(screen.getByRole('list', { name: 'Friday, December 11, today' })).toBeTruthy()
  })

  it('makes a row with href a link named by its title and described by its time', async () => {
    const { user } = renderWithSatin(<EventsCard events={events} today={at(11, 9)} />)
    const link = screen.getByRole('link', { name: 'Design review' })
    expect(link.getAttribute('href')).toBe('/events/review')
    expect(plain(document.getElementById(link.getAttribute('aria-describedby')!)!.textContent)).toBe('3:00 – 3:45 PM')
    await user.tab()
    expect(document.activeElement).toBe(link)
    // Rows without href or onEventClick are no tab stop.
    await user.tab()
    expect(document.activeElement).toBe(document.body)
  })

  it('makes rows buttons with onEventClick, run from the keyboard', async () => {
    const onEventClick = vi.fn()
    const { user } = renderWithSatin(<EventsCard events={events} today={at(11, 9)} onEventClick={onEventClick} />)
    // The row with href stays a link.
    expect(screen.getByRole('link', { name: 'Design review' })).toBeTruthy()
    await user.tab()
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '1:1 with Athena' }))
    await user.keyboard('{Enter}')
    expect(onEventClick).toHaveBeenCalledWith(expect.objectContaining({ id: 'one-on-one' }))
  })

  it('shows previous and next only with their handlers, and runs them', async () => {
    const onPrevious = vi.fn()
    const onNext = vi.fn()
    const { user, rerender } = renderWithSatin(<EventsCard events={events} />)
    expect(screen.queryByRole('button', { name: 'Previous events' })).toBeNull()
    rerender(<EventsCard events={events} onPrevious={onPrevious} onNext={onNext} previousDisabled />)
    const previous = screen.getByRole('button', { name: 'Previous events' }) as HTMLButtonElement
    expect(previous.disabled).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Next events' }))
    expect(onNext).toHaveBeenCalledTimes(1)
    expect(onPrevious).not.toHaveBeenCalled()
  })

  it('composes days, events and a featured row from parts', async () => {
    const onStart = vi.fn()
    const { user } = renderWithSatin(
      <EventsCard
        title="This week"
        today={at(11, 9)}
        featured={
          <EventsCardFeatured
            media={<img src="/demo.png" alt="" />}
            title="Try a demo meeting"
            description="See how notes work in two minutes"
            action={<Button size="xs" onClick={onStart}>Start now</Button>}
          />
        }
      >
        <EventsCardDay date="2026-12-11">
          <EventsCardEvent title="Design review" start={at(11, 15)} end={at(11, 15, 45)} onClick={() => {}} />
        </EventsCardDay>
        <EventsCardDay date={at(12, 0)} today>
          <EventsCardEvent title="Offsite" start={at(12, 0)} allDay tone="amber" />
        </EventsCardDay>
      </EventsCard>,
    )
    expect(screen.getByRole('group', { name: 'This week' })).toBeTruthy()
    const featured = document.querySelector('[data-slot="events-card-featured"]')!
    // Above the days, the full width of the card's content: not inside a day's list.
    expect(featured.tagName).toBe('DIV')
    expect(featured.closest('ul')).toBeNull()
    expect(featured.compareDocumentPosition(document.querySelector('[data-slot="events-card-days"]')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(featured.textContent).toContain('Try a demo meeting')
    // A person's photo fills a fully round slot by default.
    expect(featured.querySelector('[data-slot="events-card-featured-media"]')!.getAttribute('data-shape')).toBe('circle')
    // Banner's mesh by default: its light and dark glows, decorative.
    expect(featured.getAttribute('data-background')).toBe('mesh')
    const glows = featured.querySelectorAll(':scope > img')
    expect(glows).toHaveLength(2)
    expect([...glows].every((img) => img.getAttribute('alt') === '' && img.getAttribute('src')!.startsWith('data:image/webp'))).toBe(true)
    // No close button without onDismiss.
    expect(screen.queryByRole('button', { name: 'Dismiss' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Start now' }))
    expect(onStart).toHaveBeenCalledTimes(1)
    // `today` on a part wins over the card's.
    expect(screen.getByRole('list', { name: 'Saturday, December 12, today' }).textContent).toContain('All day')
    expect(document.querySelector('[data-slot="events-card-event"][data-tone="amber"]')).toBeTruthy()
  })

  it('dismisses the featured row with its close button', async () => {
    function Card() {
      const [shown, setShown] = React.useState(true)
      return (
        <EventsCard
          events={events}
          today={at(11, 9)}
          featured={shown && <EventsCardFeatured title="Try a demo meeting" onDismiss={() => setShown(false)} />}
        />
      )
    }
    const { user } = renderWithSatin(<Card />)
    await user.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(document.querySelector('[data-slot="events-card-featured"]')).toBeNull()
    expect(screen.getByRole('link', { name: 'Design review' })).toBeTruthy()
  })

  it('drops the mesh with background="plain"', () => {
    renderWithSatin(<EventsCardFeatured title="Invite" background="plain" />)
    const featured = document.querySelector('[data-slot="events-card-featured"]')!
    expect(featured.getAttribute('data-background')).toBe('plain')
    expect(featured.querySelector('img')).toBeNull()
  })

  it('names the close button with dismissLabel or the dismiss label', () => {
    renderWithSatin(<EventsCardFeatured title="Invite" onDismiss={() => {}} dismissLabel="Hide invite" />)
    expect(screen.getByRole('button', { name: 'Hide invite' })).toBeTruthy()
  })

  it('marks each venue, named next to a location and written out without one', () => {
    renderWithSatin(
      <EventsCard
        today={at(11, 9)}
        events={[
          { id: 'meet', title: 'Design review', start: at(11, 15), venue: 'google-meet' },
          { id: 'teams', title: 'Client call', start: at(11, 16), venue: 'teams' },
          { id: 'zoom', title: 'Webinar', start: at(11, 17), venue: 'zoom', location: 'zoom.us/j/123' },
          { id: 'room', title: 'Offsite', start: at(11, 18), venue: 'in-person', location: 'Room 4' },
          { id: 'none', title: 'Focus', start: at(11, 19) },
        ]}
      />,
    )
    const marks = [...document.querySelectorAll('[data-slot="events-card-venue"]')]
    expect(marks.map((m) => m.getAttribute('data-venue'))).toEqual(['google-meet', 'teams', 'zoom', 'in-person'])
    expect(marks.every((m) => m.tagName.toLowerCase() === 'svg')).toBe(true)
    // The call apps are their logos in their own colours; in person is the kit's pin in currentColor.
    const fills = (m: Element) => new Set([...m.querySelectorAll('[fill]')].map((n) => n.getAttribute('fill')))
    expect(fills(marks[0])).toEqual(new Set(['#00832d', '#0066da', '#e94235', '#2684fc', '#00ac47', '#ffba00']))
    expect(fills(marks[1]).has('#4b53bc')).toBe(true)
    expect(fills(marks[2]).has('#0b5cff')).toBe(true)
    expect(marks[3].querySelector('[fill^="#"]')).toBeNull()
    // The mark follows the title on its line; the time line keeps the time and the place.
    expect(marks[0].previousElementSibling!.textContent).toBe('Design review')
    const timeLine = (m: Element) => m.closest('li')!.querySelector('time')!.parentElement!
    expect(timeLine(marks[0]).querySelector('svg')).toBeNull()
    // Without a location the name is written out after the time and the mark hidden.
    expect(marks[0].getAttribute('aria-hidden')).toBe('true')
    expect(timeLine(marks[0]).textContent).toContain('Google Meet')
    expect(timeLine(marks[1]).textContent).toContain('Microsoft Teams')
    // Next to a location the mark is an image named by the venue.
    expect(screen.getByRole('img', { name: 'Zoom' })).toBe(marks[2])
    expect(screen.getByRole('img', { name: 'In person' })).toBe(marks[3])
    expect(timeLine(marks[3]).textContent).toContain('Room 4')
    expect(timeLine(marks[3]).textContent).not.toContain('In person')
    const focus = screen.getByText('Focus').closest('li')!
    expect(focus.querySelector('[data-slot="events-card-venue"]')).toBeNull()
    expect(focus.textContent).not.toContain('·')
  })

  it('gives the days and the empty state the same height, maxHeight', () => {
    const { rerender } = renderWithSatin(<EventsCard events={events} />)
    const card = () => document.querySelector<HTMLElement>('[data-slot="events-card"]')!
    const body = () => document.querySelector<HTMLElement>('[data-slot="events-card-body"]')!
    expect(card().style.getPropertyValue('--satin-events-card-max-height')).toBe('400px')
    expect(body().className).toContain('max-h-(--satin-events-card-max-height)')
    expect(body().className).toContain('overflow-y-auto')
    rerender(<EventsCard events={[]} maxHeight={280} />)
    expect(card().style.getPropertyValue('--satin-events-card-max-height')).toBe('280px')
    expect(body().hasAttribute('data-empty')).toBe(true)
    expect(body().className).toContain('h-(--satin-events-card-max-height)')
    expect(body().textContent).toContain('No upcoming events')
    rerender(<EventsCard events={[]} maxHeight="none" />)
    expect(card().style.getPropertyValue('--satin-events-card-max-height')).toBe('none')
  })

  it('fades the bottom while more is below, the top once scrolled, and makes a plain overflowing list a tab stop', () => {
    const plainEvents = events.map(({ href: _href, ...e }) => e)
    renderWithSatin(<EventsCard events={plainEvents} />)
    const body = document.querySelector<HTMLElement>('[data-slot="events-card-body"]')!
    expect(body.hasAttribute('data-fade-end')).toBe(false)
    expect(body.hasAttribute('tabindex')).toBe(false)
    // jsdom has no layout: give the scroller one.
    Object.defineProperty(body, 'scrollHeight', { configurable: true, value: 600 })
    Object.defineProperty(body, 'clientHeight', { configurable: true, value: 400 })
    fireEvent.scroll(body)
    expect(body.hasAttribute('data-fade-end')).toBe(true)
    expect(body.hasAttribute('data-fade-start')).toBe(false)
    expect(body.getAttribute('tabindex')).toBe('0')
    body.scrollTop = 100
    fireEvent.scroll(body)
    expect(body.hasAttribute('data-fade-start')).toBe(true)
    expect(body.hasAttribute('data-fade-end')).toBe(true)
    expect(body.className).toContain('data-fade-start:data-fade-end:[mask-image:linear-gradient(to_bottom,transparent,black_32px,black_calc(100%_-_32px),transparent)]')
    body.scrollTop = 240
    fireEvent.scroll(body)
    expect(body.hasAttribute('data-fade-end')).toBe(false)
    expect(body.hasAttribute('data-fade-start')).toBe(true)
    body.scrollTop = 0
    fireEvent.scroll(body)
    expect(body.hasAttribute('data-fade-start')).toBe(false)
  })

  it('lifts the events beside a date so the first row is centred on it; not when stacked', () => {
    const { rerender } = renderWithSatin(<EventsCard events={events} today={at(11, 9)} />)
    const list = () => screen.getByRole('list', { name: 'Friday, December 11, today' })
    expect(list().className).toContain('-mt-2')
    expect(list().className).toContain('@max-[399px]:mt-0')
    rerender(<EventsCard events={events} today={at(11, 9)} size="sm" />)
    expect(list().className).not.toContain('-mt-2')
  })

  it('shows an empty state with no events, or your own', () => {
    const { rerender } = renderWithSatin(<EventsCard events={[]} />)
    expect(screen.getByText('No upcoming events')).toBeTruthy()
    expect(screen.queryByRole('list')).toBeNull()
    rerender(<EventsCard empty={<p>Your calendar is clear</p>} />)
    expect(screen.getByText('Your calendar is clear')).toBeTruthy()
  })

  it('says its words through SatinLabels', () => {
    renderWithSatin(<EventsCard events={events} today={at(18, 9)} onPrevious={() => {}} onNext={() => {}} />, {
      labels: {
        eventsCardTitle: 'Nadchodzące',
        eventsCardPrevious: 'Wcześniejsze',
        eventsCardNext: 'Późniejsze',
        eventsCardDay: (date, today) => (today ? `${date}, dziś` : date),
      },
    })
    expect(screen.getByRole('group', { name: 'Nadchodzące' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Wcześniejsze' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Późniejsze' })).toBeTruthy()
    expect(screen.getByRole('list', { name: 'Friday, December 18, dziś' })).toBeTruthy()
  })

  it('stacks each date above its events at size sm', () => {
    renderWithSatin(<EventsCard events={events} size="sm" />)
    expect(document.querySelector('[data-slot="events-card"]')!.getAttribute('data-size')).toBe('sm')
    expect(document.querySelector('[data-slot="events-card-day"]')!.className).toContain('flex-col')
  })

  it('passes ref and other props to the root', () => {
    const ref = React.createRef<HTMLDivElement>()
    renderWithSatin(<EventsCard ref={ref} events={events} data-testid="card" />)
    expect(ref.current).toBe(screen.getByTestId('card'))
    expect(ref.current!.dataset.slot).toBe('events-card')
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    renderWithSatin(
      <EventsCard
        today={at(11, 9)}
        onPrevious={() => {}}
        onNext={() => {}}
        featured={<EventsCardFeatured title="Try a demo meeting" description="Two minutes" action={<Button size="xs">Start now</Button>} onDismiss={() => {}} />}
      >
        <EventsCardDay date="2026-12-11">
          <EventsCardEvent title="Design review" start={at(11, 15)} end={at(11, 15, 45)} href="/review" venue="google-meet" />
          <EventsCardEvent title="Offsite" start={at(11, 17)} venue="in-person" location="Room 4" />
        </EventsCardDay>
      </EventsCard>,
      { theme },
    )
    await expectNoAxeViolations()
  })

  it.each(['light', 'dark'] as const)('has no axe violations empty in %s', async (theme) => {
    renderWithSatin(<EventsCard events={[]} />, { theme })
    await expectNoAxeViolations()
  })
})

const people: EventsCardAttendee[] = [
  { name: 'Athena Park', role: 'Organizer', response: 'accepted', avatar: '/people/athena.png' },
  { name: 'Rajesh Kumar', response: 'declined', tone: 'green' },
  { name: 'Maya Lindqvist', response: 'tentative' },
  { name: 'Tomás Herrera', response: 'pending' },
  { name: 'Grace Okafor' },
  { name: 'Lena Fischer' },
  { name: 'Omar Haddad' },
]

describe('EventsCard event details', () => {
  const detailed: EventsCardItem[] = [
    {
      id: 'review',
      title: 'Design review',
      start: at(11, 15),
      end: at(11, 15, 45),
      tone: 'sky',
      venue: 'google-meet',
      location: 'meet.google.com/abc-defg-hij',
      joinUrl: 'https://meet.google.com/abc-defg-hij',
      href: '/events/review',
      attendees: people,
      note: 'Bring the latest onboarding flows; we decide on the empty states.',
    },
    { id: 'focus', title: 'Focus time', start: at(11, 17), end: at(11, 18) },
  ]

  it('opens a popover from the row on click, anchored to it, and calls onEventClick on open', async () => {
    const onEventClick = vi.fn()
    const { user } = renderWithSatin(<EventsCard events={detailed} today={at(11, 9)} onEventClick={onEventClick} />)
    const trigger = screen.getByRole('button', { name: 'Design review' })
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    // With details the title is a button, not the link: href moves into the popover.
    expect(screen.queryByRole('link', { name: 'Design review' })).toBeNull()
    await user.click(trigger)
    const dialog = await screen.findByRole('dialog', { name: 'Design review' })
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(onEventClick).toHaveBeenCalledTimes(1)
    expect(onEventClick).toHaveBeenCalledWith(expect.objectContaining({ id: 'review' }))
    // Focus moves into the panel, first to its close button.
    expect(dialog.contains(document.activeElement)).toBe(true)
    expect(within(dialog).getByRole('link', { name: 'Open in calendar' }).getAttribute('href')).toBe('/events/review')
    // A row without details stays as before.
    expect(screen.getByRole('button', { name: 'Focus time' }).hasAttribute('aria-haspopup')).toBe(false)
  })

  it('shows the full date, the time with plain spaces, the venue with Join, the attendees and the note', async () => {
    const { user } = renderWithSatin(<EventsCard events={detailed} today={at(11, 9)} />)
    await user.click(screen.getByRole('button', { name: 'Design review' }))
    const dialog = await screen.findByRole('dialog', { name: 'Design review' })
    const when = dialog.querySelector('[data-slot="event-popover-when"]')!
    const [day, time] = when.querySelectorAll('time')
    expect(day.textContent).toBe('Friday, December 11')
    expect(day.getAttribute('dateTime')).toBe('2026-12-11')
    expect(time.textContent).toBe('3:00 – 3:45 PM')
    const where = dialog.querySelector('[data-slot="event-popover-where"]')!
    expect(where.textContent).toContain('Google Meet')
    expect(where.textContent).toContain('meet.google.com/abc-defg-hij')
    const join = within(dialog).getByRole('link', { name: 'Join' })
    expect(join.getAttribute('href')).toBe('https://meet.google.com/abc-defg-hij')
    expect(join.getAttribute('target')).toBe('_blank')
    // Open in calendar and Join sit at the where row's end, in that order; no footer.
    const calendar = within(dialog).getByRole('link', { name: 'Open in calendar' })
    const actions = where.querySelector('[data-slot="event-popover-actions"]')!
    expect([...actions.querySelectorAll('a')]).toEqual([calendar, join])
    expect(join.getAttribute('data-slot')).toBe('event-popover-join')
    expect(dialog.querySelector('[data-slot="event-popover-footer"]')).toBeNull()
    expect(within(dialog).queryByRole('link', { name: 'Directions' })).toBeNull()
    // Three attendees with full names, then "+4 more"; the list is named by its heading.
    const list = within(dialog).getByRole('list', { name: 'Attendees · 7' })
    const rows = within(list).getAllByRole('listitem')
    expect(rows.map((li) => li.querySelector('p')!.textContent)).toEqual(['Athena Park', 'Rajesh Kumar', 'Maya Lindqvist'])
    expect(rows[0].textContent).toContain('Organizer')
    // Each reply is a badge on the face, hidden, and read after the name.
    const badges = rows.map((li) => li.querySelector('[data-slot="event-popover-response"]'))
    expect(badges.map((b) => b?.getAttribute('data-tone'))).toEqual(['green', 'red', 'amber'])
    expect(badges.every((b) => b!.closest('[aria-hidden="true"]'))).toBe(true)
    expect(rows.map((li) => li.querySelector('.sr-only')!.textContent)).toEqual([', Accepted', ', Declined', ', Maybe'])
    // Only the role shows at the row's end.
    expect(rows[1].textContent).toBe('RKRajesh Kumar, Declined')
    // The venue's mark is in the where row only, not after the title.
    expect(dialog.querySelector('[data-slot="event-popover-title-venue"]')).toBeNull()
    expect(dialog.querySelectorAll('[data-venue]')).toHaveLength(1)
    expect(where.querySelector('[data-slot="event-popover-venue"]')!.getAttribute('data-venue')).toBe('google-meet')
    expect(rows[0].querySelector('img')!.getAttribute('src')).toBe('/people/athena.png')
    expect(rows[1].querySelector('[data-slot="avatar"]')!.textContent).toBe('RK')
    expect(rows[1].querySelector('[data-slot="avatar"]')!.getAttribute('data-tone')).toBe('green')
    // The other four: three faces without reply badges, a "+1" face, then "+4 more"; one button
    // named by the count and the names.
    const more = within(dialog).getByRole('button', { name: '+4 more: Tomás Herrera, Grace Okafor, Lena Fischer, Omar Haddad' })
    expect(more.getAttribute('data-slot')).toBe('event-popover-more')
    expect(more.querySelectorAll('[data-slot="avatar"]')).toHaveLength(3)
    expect(more.querySelector('[data-slot="event-popover-response"]')).toBeNull()
    expect(more.querySelector('[data-slot="event-popover-more-count"]')!.textContent).toBe('+1')
    expect(more.lastElementChild!.textContent).toBe('+4 more')
    const note = dialog.querySelector('[data-slot="event-popover-note"]')!
    expect(note.textContent).toContain('onboarding flows')
    // In a card, cut at two lines; no tone bar in the header (the row has it).
    expect(note.firstElementChild!.className).toContain('line-clamp-2')
    expect(dialog.querySelector('[data-slot="event-popover-bar"]')).toBeNull()
    // The note comes after where the event is, before the attendees.
    const order = [...dialog.querySelectorAll('[data-slot="event-popover-where"], [data-slot="event-popover-note"], [data-slot="event-popover-attendees"]')].map((el) => el.getAttribute('data-slot'))
    expect(order).toEqual(['event-popover-where', 'event-popover-note', 'event-popover-attendees'])
  })

  it('opens a long note with Show more and closes it with Show less', async () => {
    // jsdom has no layout: make the note's text taller than its box so it counts as cut.
    const spy = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(function (this: HTMLElement) {
      return this.className.includes('line-clamp-2') ? 80 : 0
    })
    const { user } = renderWithSatin(<EventPopoverPanel title="Retro" start={at(18, 16)} note="A long note that runs past two lines." />)
    const toggle = screen.getByRole('button', { name: 'Show more' })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    await user.click(toggle)
    expect(screen.getByRole('button', { name: 'Show less' }).getAttribute('aria-expanded')).toBe('true')
    expect(document.querySelector('[data-slot="event-popover-note"] [data-expanded]')!.className).not.toContain('line-clamp-2')
    spy.mockRestore()
  })

  it('shows no toggle for a note that fits', () => {
    renderWithSatin(<EventPopoverPanel title="Retro" start={at(18, 16)} note="Short." />)
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull()
  })

  it('highlights the row while its popover is open', async () => {
    const { user } = renderWithSatin(<EventsCard events={detailed} today={at(11, 9)} />)
    const trigger = screen.getByRole('button', { name: 'Design review' })
    const row = trigger.closest('[data-slot="events-card-event"]')!
    expect(row.hasAttribute('data-open')).toBe(false)
    await user.click(trigger)
    await screen.findByRole('dialog', { name: 'Design review' })
    expect(row.hasAttribute('data-open')).toBe(true)
    await user.keyboard('{Escape}')
    expect(row.hasAttribute('data-open')).toBe(false)
  })

  it('closes on Escape and on its close button, focus back on the row', async () => {
    const { user } = renderWithSatin(<EventsCard events={detailed} today={at(11, 9)} />)
    const trigger = screen.getByRole('button', { name: 'Design review' })
    await user.click(trigger)
    await screen.findByRole('dialog', { name: 'Design review' })
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(trigger)
    await user.click(trigger)
    const dialog = await screen.findByRole('dialog', { name: 'Design review' })
    await user.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  it('shows the rest\'s names in a tooltip on keyboard focus, one a line', async () => {
    const { user } = renderWithSatin(<EventPopoverPanel title="Retro" start={at(18, 16)} attendees={people} />)
    const more = screen.getByRole('button', { name: /^\+4 more/ })
    await user.tab()
    expect(document.activeElement).toBe(more)
    const tooltip = await screen.findByRole('tooltip')
    expect(tooltip.textContent).toBe('Tomás HerreraGrace OkaforLena FischerOmar Haddad')
    // The bubble itself (not Radix's screen-reader copy) lists one name a line.
    const bubble = document.querySelector('[data-slot="tooltip"]')!
    expect(bubble.querySelector('.flex-col')!.children).toHaveLength(4)
  })

  it('stacks no count face when three or fewer remain', () => {
    renderWithSatin(<EventPopoverPanel title="Retro" start={at(18, 16)} attendees={people.slice(0, 5)} />)
    const more = screen.getByRole('button', { name: '+2 more: Tomás Herrera, Grace Okafor' })
    expect(more.querySelectorAll('[data-slot="avatar"]')).toHaveLength(2)
    expect(more.querySelector('[data-slot="event-popover-more-count"]')).toBeNull()
  })

  it('gives an in-person event Directions: its own URL, or a Maps search for the location', () => {
    const { rerender } = renderWithSatin(<EventPopoverPanel title="Offsite" start={at(16, 9)} venue="in-person" location="Lisbon office, Rua Augusta 1" href="/offsite" />)
    let directions = screen.getByRole('link', { name: 'Directions' })
    expect(directions.getAttribute('href')).toBe('https://www.google.com/maps/search/?api=1&query=Lisbon%20office%2C%20Rua%20Augusta%201')
    expect(directions.getAttribute('target')).toBe('_blank')
    expect(directions.getAttribute('rel')).toBe('noopener noreferrer')
    expect(directions.getAttribute('data-slot')).toBe('event-popover-directions')
    expect(directions.closest('[data-slot="event-popover-where"]')).toBeTruthy()
    rerender(<EventPopoverPanel title="Offsite" start={at(16, 9)} venue="in-person" location="Lisbon office" directionsUrl="https://maps.test/offsite" />)
    directions = screen.getByRole('link', { name: 'Directions' })
    expect(directions.getAttribute('href')).toBe('https://maps.test/offsite')
    // A location that isn't text has no address to search: no Directions without directionsUrl.
    rerender(<EventPopoverPanel title="Offsite" start={at(16, 9)} venue="in-person" location={<b>Lisbon office</b>} />)
    expect(screen.queryByRole('link', { name: 'Directions' })).toBeNull()
    // A call never gets Directions.
    rerender(<EventPopoverPanel title="Retro" start={at(18, 16)} venue="zoom" location="Lisbon office" directionsUrl="https://maps.test/offsite" />)
    expect(screen.queryByRole('link', { name: 'Directions' })).toBeNull()
  })

  it('puts Open in calendar in a row of its own without a where row', () => {
    renderWithSatin(<EventPopoverPanel title="Focus" start={at(18, 9)} href="/focus" />)
    const dialog = screen.getByRole('dialog', { name: 'Focus' })
    expect(dialog.querySelector('[data-slot="event-popover-where"]')).toBeNull()
    const link = within(dialog).getByRole('link', { name: 'Open in calendar' })
    expect(link.closest('[data-slot="event-popover-actions"]')!.parentElement!.className).toContain('justify-end')
  })

  it('leaves Join out in person and the whole place out without a venue or location', async () => {
    const { user } = renderWithSatin(
      <EventsCard
        today={at(11, 9)}
        events={[
          { id: 'room', title: 'Offsite', start: at(11, 9), venue: 'in-person', location: 'Room 4', joinUrl: 'https://x.test', attendees: [{ name: 'Athena Park' }] },
          { id: 'plain', title: 'Focus', start: '2026-12-11', allDay: true, note: 'Heads down.' },
        ]}
      />,
    )
    await user.click(screen.getByRole('button', { name: 'Offsite' }))
    let dialog = await screen.findByRole('dialog', { name: 'Offsite' })
    expect(within(dialog).queryByRole('link', { name: 'Join' })).toBeNull()
    expect(dialog.querySelector('[data-slot="event-popover-where"]')!.textContent).toBe('In personRoom 4Directions')
    expect(dialog.querySelector('[data-slot="event-popover-more"]')).toBeNull()
    expect(within(dialog).queryByRole('link', { name: 'Open in calendar' })).toBeNull()
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: 'Focus' }))
    dialog = await screen.findByRole('dialog', { name: 'Focus' })
    expect(dialog.querySelector('[data-slot="event-popover-where"]')).toBeNull()
    expect(dialog.querySelector('[data-slot="event-popover-attendees"]')).toBeNull()
    expect(dialog.querySelectorAll('[data-slot="event-popover-when"] time')[1].textContent).toBe('All day')
  })

  it('takes the row\'s own facts into EventsCardEventPopover, and opens by default without taking focus', async () => {
    const onClick = vi.fn()
    const { user } = renderWithSatin(
      <EventsCard today={at(11, 9)}>
        <EventsCardDay date="2026-12-11">
          <EventsCardEvent
            title="Sprint planning"
            start={at(11, 14)}
            end={at(11, 15)}
            tone="green"
            venue="teams"
            href="/planning"
            onClick={onClick}
            defaultDetailsOpen
            details={<EventsCardEventPopover attendees={[{ name: 'Rajesh Kumar' }]} joinUrl="https://teams.test/j" data-testid="panel" />}
          />
        </EventsCardDay>
      </EventsCard>,
    )
    const dialog = await screen.findByRole('dialog', { name: 'Sprint planning' })
    expect(screen.getByTestId('panel')).toBe(dialog)
    expect(dialog.contains(document.activeElement)).toBe(false)
    expect(dialog.querySelector('[data-slot="event-popover-where"]')!.textContent).toContain('Microsoft Teams')
    expect(within(dialog).getByRole('link', { name: 'Open in calendar' }).getAttribute('href')).toBe('/planning')
    // onClick runs on opening only, not on the click that closes.
    const trigger = screen.getByRole('button', { name: 'Sprint planning' })
    await user.click(trigger)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onClick).not.toHaveBeenCalled()
    await user.click(trigger)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('throws outside an EventsCardEvent', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => renderWithSatin(<EventsCardEventPopover />)).toThrow(/details/)
    error.mockRestore()
  })

  it('runs standalone as EventPopover on any trigger, controlled', async () => {
    const onOpenChange = vi.fn()
    function Standalone() {
      const [open, setOpen] = React.useState(false)
      return (
        <EventPopover
          title="Retro"
          start={at(18, 16)}
          end={at(18, 16, 45)}
          venue="zoom"
          attendees={[{ name: 'Lena Fischer', role: 'Organizer' }]}
          open={open}
          onOpenChange={(next) => (setOpen(next), onOpenChange(next))}
        >
          <Button>Retro</Button>
        </EventPopover>
      )
    }
    const { user } = renderWithSatin(<Standalone />)
    const trigger = screen.getByRole('button', { name: 'Retro' })
    await user.click(trigger)
    const dialog = await screen.findByRole('dialog', { name: 'Retro' })
    expect(onOpenChange).toHaveBeenLastCalledWith(true)
    expect(dialog.textContent).toContain('Lena Fischer')
    expect(dialog.textContent).toContain('Friday, December 18')
    await user.keyboard('{Escape}')
    expect(onOpenChange).toHaveBeenLastCalledWith(false)
    expect(document.activeElement).toBe(trigger)
  })

  it('renders in place as EventPopoverPanel, a dialog with its close button calling onClose', async () => {
    const onClose = vi.fn()
    const ref = React.createRef<HTMLDivElement>()
    const { user } = renderWithSatin(<EventPopoverPanel ref={ref} title="Retro" start={at(18, 16)} onClose={onClose} />)
    const dialog = screen.getByRole('dialog', { name: 'Retro' })
    expect(ref.current).toBe(dialog)
    await user.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('has no badge for a pending reply, still read out', () => {
    renderWithSatin(<EventPopoverPanel title="Retro" start={at(18, 16)} attendees={[{ name: 'Tomás Herrera', response: 'pending' }, { name: 'Grace Okafor' }]} />)
    const rows = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(rows[0].querySelector('[data-slot="event-popover-response"]')).toBeNull()
    expect(rows[0].querySelector('.sr-only')!.textContent).toBe(', Awaiting response')
    expect(rows[1].querySelector('.sr-only')).toBeNull()
  })

  it('says its words through SatinLabels', () => {
    renderWithSatin(<EventPopoverPanel title="Retro" start={at(18, 16)} venue="zoom" joinUrl="https://z.test" href="/r" attendees={people} />, {
      labels: {
        eventsCardAccepted: 'Przyjęte',
        eventsCardAttendees: (n) => `Uczestnicy · ${n}`,
        eventsCardMoreAttendees: (n) => `i ${n} więcej`,
        eventsCardJoin: 'Dołącz',
        eventsCardOpenInCalendar: 'Otwórz w kalendarzu',
      },
    })
    expect(screen.getByRole('list', { name: 'Uczestnicy · 7' })).toBeTruthy()
    expect(screen.getByText('i 4 więcej')).toBeTruthy()
    expect(screen.getByText(', Przyjęte')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Dołącz' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Otwórz w kalendarzu' })).toBeTruthy()
  })

  it.each(['light', 'dark'] as const)('has no axe violations open in %s', async (theme) => {
    renderWithSatin(<EventsCard events={detailed} today={at(11, 9)} />, { theme })
    fireEvent.click(screen.getByRole('button', { name: 'Design review' }))
    await screen.findByRole('dialog', { name: 'Design review' })
    await expectNoAxeViolations()
  })
})

describe('pickEventPopoverSide', () => {
  // A 44px row; the viewport is 800px tall. Room = the gap to the edge, less the 8px offset and 8px margin.
  const row = (top: number) => ({ top, bottom: top + 44 })

  it('opens below whenever there is 240px of room there, even with more above', () => {
    expect(pickEventPopoverSide(row(100), 800)).toEqual({ side: 'bottom', room: 640 })
    expect(pickEventPopoverSide(row(500), 800)).toEqual({ side: 'bottom', room: 240 })
  })

  it('opens above only when below is short and above has more', () => {
    expect(pickEventPopoverSide(row(520), 800)).toEqual({ side: 'top', room: 504 })
  })

  it('stays below when neither side has 240px and below has as much', () => {
    expect(pickEventPopoverSide(row(200), 500)).toEqual({ side: 'bottom', room: 240 })
    expect(pickEventPopoverSide(row(150), 380)).toEqual({ side: 'bottom', room: 170 })
    expect(pickEventPopoverSide(row(200), 380)).toEqual({ side: 'top', room: 184 })
  })

  it('takes the offset, the margin and the minimum, and never returns negative room', () => {
    expect(pickEventPopoverSide(row(100), 800, { sideOffset: 4, padding: 0, minHeight: 700 })).toEqual({ side: 'bottom', room: 652 })
    expect(pickEventPopoverSide({ top: -50, bottom: 820 }, 800)).toEqual({ side: 'bottom', room: 0 })
  })
})

describe('EventsCard popover side', () => {
  const item: EventsCardItem = { id: 'r', title: 'Design review', start: at(11, 15), note: 'Bring the flows.' }
  // jsdom has no viewport height for Radix's own collision pass, so its data-side means nothing
  // here; the room the card measured says which side it picked (below: the gap under the row).
  const rect = (top: number) => ({ top, bottom: top + 44, left: 0, right: 400, width: 400, height: 44, x: 0, y: top, toJSON: () => ({}) }) as DOMRect

  it('opens below a row near the top, capped at the room there', async () => {
    const spy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(rect(100))
    const { user } = renderWithSatin(<EventsCard events={[item]} today={at(11, 9)} />)
    await user.click(screen.getByRole('button', { name: 'Design review' }))
    const dialog = await screen.findByRole('dialog', { name: 'Design review' })
    expect(dialog.style.getPropertyValue('--satin-event-popover-room')).toBe(`${window.innerHeight - 144 - 16}px`)
    expect(dialog.className).toContain('max-h-[min(var(--radix-popover-content-available-height),var(--satin-event-popover-room))]')
    spy.mockRestore()
  })

  it('opens above a row with no room below, capped at the room above', async () => {
    const spy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(rect(window.innerHeight - 60))
    const { user } = renderWithSatin(<EventsCard events={[item]} today={at(11, 9)} />)
    await user.click(screen.getByRole('button', { name: 'Design review' }))
    const dialog = await screen.findByRole('dialog', { name: 'Design review' })
    expect(dialog.style.getPropertyValue('--satin-event-popover-room')).toBe(`${window.innerHeight - 60 - 16}px`)
    spy.mockRestore()
  })
})

describe('EventPopover side', () => {
  it('keeps the side you pass, without capping it', async () => {
    const { user } = renderWithSatin(
      <EventPopover title="Retro" start={at(18, 16)} side="left">
        <Button>Retro</Button>
      </EventPopover>,
    )
    await user.click(screen.getByRole('button', { name: 'Retro' }))
    const dialog = await screen.findByRole('dialog', { name: 'Retro' })
    expect(dialog.getAttribute('data-side')).toBe('left')
    expect(dialog.style.getPropertyValue('--satin-event-popover-room')).toBe('')
  })
})
