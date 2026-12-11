import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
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

/** Intl puts narrow and thin spaces around the dash and before PM; compare with plain ones. */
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

  it('marks today with aria-current and dates each day in a <time>', () => {
    renderWithSatin(<EventsCard events={events} today="2026-12-11" />)
    const [today, later] = document.querySelectorAll<HTMLElement>('[data-slot="events-card-day"]')
    expect(today.getAttribute('aria-current')).toBe('date')
    expect(today.querySelector('[data-slot="dot"]')).toBeTruthy()
    expect(later.hasAttribute('aria-current')).toBe(false)
    expect(later.querySelector('[data-slot="dot"]')).toBeNull()
    expect(today.querySelector('time[data-slot="events-card-date"]')!.getAttribute('dateTime')).toBe('2026-12-11')
    expect(later.querySelector('time[data-slot="events-card-date"]')!.getAttribute('dateTime')).toBe('2026-12-18')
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
      <EventsCard title="This week" today={at(11, 9)}>
        <EventsCardDay date="2026-12-11">
          <EventsCardFeatured
            media={<img src="/demo.png" alt="" />}
            title="Try a demo meeting"
            description="See how notes work in two minutes"
            action={<Button size="xs" onClick={onStart}>Start now</Button>}
          />
          <EventsCardEvent title="Design review" start={at(11, 15)} end={at(11, 15, 45)} onClick={() => {}} />
        </EventsCardDay>
        <EventsCardDay date={at(12, 0)} today>
          <EventsCardEvent title="Offsite" start={at(12, 0)} allDay tone="amber" />
        </EventsCardDay>
      </EventsCard>,
    )
    expect(screen.getByRole('group', { name: 'This week' })).toBeTruthy()
    const featured = document.querySelector('[data-slot="events-card-featured"]')!
    expect(featured.tagName).toBe('LI')
    expect(featured.textContent).toContain('Try a demo meeting')
    await user.click(screen.getByRole('button', { name: 'Start now' }))
    expect(onStart).toHaveBeenCalledTimes(1)
    // `today` on a part wins over the card's.
    expect(screen.getByRole('list', { name: 'Saturday, December 12, today' }).textContent).toContain('All day')
    expect(document.querySelector('[data-slot="events-card-event"][data-tone="amber"]')).toBeTruthy()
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
      <EventsCard today={at(11, 9)} onPrevious={() => {}} onNext={() => {}}>
        <EventsCardDay date="2026-12-11">
          <EventsCardFeatured title="Try a demo meeting" description="Two minutes" action={<Button size="xs">Start now</Button>} />
          <EventsCardEvent title="Design review" start={at(11, 15)} end={at(11, 15, 45)} href="/review" />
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
