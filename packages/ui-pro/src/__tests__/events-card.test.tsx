import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { Button } from '@uisatin/ui/button'
import { EventsCard, EventsCardDay, EventsCardEvent, EventsCardFeatured, type EventsCardItem } from '../components/events-card'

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
    // Without a location the name is written out and the mark hidden.
    expect(marks[0].getAttribute('aria-hidden')).toBe('true')
    expect(marks[0].parentElement!.textContent).toContain('Google Meet')
    expect(marks[1].parentElement!.textContent).toContain('Microsoft Teams')
    // Next to a location the mark is an image named by the venue.
    expect(screen.getByRole('img', { name: 'Zoom' })).toBe(marks[2])
    expect(screen.getByRole('img', { name: 'In person' })).toBe(marks[3])
    expect(marks[3].parentElement!.textContent).toContain('Room 4')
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

  it('lifts the events beside a date by their rows\' top padding, so the first title shares the weekday\'s line; not when stacked', () => {
    const { rerender } = renderWithSatin(<EventsCard events={events} today={at(11, 9)} />)
    const list = () => screen.getByRole('list', { name: 'Friday, December 11, today' })
    expect(list().className).toContain('-mt-1.5')
    expect(list().className).toContain('@max-[399px]:mt-0')
    rerender(<EventsCard events={events} today={at(11, 9)} size="sm" />)
    expect(list().className).not.toContain('-mt-1.5')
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
