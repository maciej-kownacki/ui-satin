/* Type test, never run: EventsCard's props, its parts, refs, the events' shape and its words in SatinLabels. */
import * as React from 'react'
import { SatinLabels } from '@uisatin/ui/labels'
import {
  EventsCard,
  EventsCardDay,
  EventsCardEvent,
  EventsCardFeatured,
  eventsCardLabels,
  type EventsCardDayProps,
  type EventsCardEventProps,
  type EventsCardFeaturedProps,
  type EventsCardItem,
  type EventsCardProps,
  type EventsCardTone,
} from '../components/events-card'

const items: EventsCardItem[] = [
  { id: 'a', title: 'Design review', start: new Date(), end: new Date(), tone: 'sky', href: '/a' },
  { id: 'b', title: <b>Offsite</b>, start: '2026-12-12', allDay: true, location: 'Lisbon', meta: <span /> },
]

// @ts-expect-error: an event needs an id
const noId: EventsCardItem = { title: 'x', start: new Date() }
// @ts-expect-error: an event needs a start
const noStart: EventsCardItem = { id: 'x', title: 'x' }
// @ts-expect-error: no such tone
const badTone: EventsCardTone = 'teal'

const cardRef = React.createRef<HTMLDivElement>()
const dayRef = React.createRef<HTMLLIElement>()
const eventRef = React.createRef<HTMLLIElement>()
const featuredRef = React.createRef<HTMLLIElement>()

export const props: EventsCardProps = {
  events: items,
  onEventClick: (event) => void event.id,
  onPrevious: () => {},
  onNext: () => {},
  previousDisabled: true,
  today: '2026-12-11',
  size: 'sm',
}

export const cards = (
  <>
    <EventsCard ref={cardRef} events={items} />
    <EventsCard title={null} aria-label="Calendar" events={[]} empty={<p>Nothing</p>} />
    <EventsCard title={<b>This week</b>} actions={<a href="/calendar">See all</a>} today={new Date()}>
      <EventsCardDay ref={dayRef} date="2026-12-11" today>
        <EventsCardFeatured ref={featuredRef} title="Try a demo" description="Two minutes" media={<img alt="" />} action={<button />} />
        <EventsCardEvent ref={eventRef} title="Design review" start={new Date()} end={new Date()} tone="green" onClick={(e) => e.currentTarget.blur()} />
        <EventsCardEvent title="Docs" start="2026-12-11T10:00" href="/docs" target="_blank" location="Room 4" meta={<span />} />
      </EventsCardDay>
    </EventsCard>
  </>
)

// @ts-expect-error: size is sm or md
export const badSize = <EventsCard size="lg" />
// @ts-expect-error: a day needs its date
export const noDate = <EventsCardDay />
// @ts-expect-error: an event needs a start
export const noEventStart = <EventsCardEvent title="x" />
// @ts-expect-error: a featured row needs a title
export const noTitle = <EventsCardFeatured />

const dayProps: EventsCardDayProps = { date: new Date() }
const eventProps: EventsCardEventProps = { title: 'x', start: new Date(), allDay: true }
const featuredProps: EventsCardFeaturedProps = { title: 'x' }
export const parts = [dayProps, eventProps, featuredProps]

// Its words join SatinLabels.
export const translated = (
  <SatinLabels
    labels={{
      eventsCardTitle: 'Nadchodzące',
      eventsCardEmpty: 'Brak wydarzeń',
      eventsCardDay: (date, today) => (today ? `${date}, dziś` : date),
    }}
  >
    <EventsCard events={items} />
  </SatinLabels>
)
export const defaults: string = eventsCardLabels.eventsCardAllDay

void noId
void noStart
void badTone
