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
  type EventsCardVenue,
} from '../components/events-card'

const items: EventsCardItem[] = [
  { id: 'a', title: 'Design review', start: new Date(), end: new Date(), tone: 'sky', venue: 'google-meet', href: '/a' },
  { id: 'b', title: <b>Offsite</b>, start: '2026-12-12', allDay: true, location: 'Lisbon', meta: <span /> },
]

// @ts-expect-error: an event needs an id
const noId: EventsCardItem = { title: 'x', start: new Date() }
// @ts-expect-error: an event needs a start
const noStart: EventsCardItem = { id: 'x', title: 'x' }
// @ts-expect-error: no such tone
const badTone: EventsCardTone = 'teal'
const venues: EventsCardVenue[] = ['in-person', 'google-meet', 'teams', 'zoom']
// @ts-expect-error: no such venue
const badVenue: EventsCardVenue = 'webex'

const cardRef = React.createRef<HTMLDivElement>()
const dayRef = React.createRef<HTMLLIElement>()
const eventRef = React.createRef<HTMLLIElement>()
const featuredRef = React.createRef<HTMLDivElement>()

export const props: EventsCardProps = {
  events: items,
  onEventClick: (event) => void event.id,
  onPrevious: () => {},
  onNext: () => {},
  previousDisabled: true,
  today: '2026-12-11',
  size: 'sm',
  maxHeight: 280,
  featured: <EventsCardFeatured title="Try a demo" onDismiss={() => {}} />,
}

export const cards = (
  <>
    <EventsCard ref={cardRef} events={items} />
    <EventsCard title={null} aria-label="Calendar" events={[]} empty={<p>Nothing</p>} maxHeight="none" />
    <EventsCard
      title={<b>This week</b>}
      actions={<a href="/calendar">See all</a>}
      today={new Date()}
      maxHeight="20rem"
      featured={
        <EventsCardFeatured
          ref={featuredRef}
          title="Try a demo"
          description="Two minutes"
          media={<img alt="" />}
          mediaShape="square"
          action={<button />}
          onDismiss={() => {}}
          dismissLabel="Hide"
        />
      }
    >
      <EventsCardDay ref={dayRef} date="2026-12-11" today>
        <EventsCardEvent ref={eventRef} title="Design review" start={new Date()} end={new Date()} tone="green" onClick={(e) => e.currentTarget.blur()} />
        <EventsCardEvent title="Docs" start="2026-12-11T10:00" href="/docs" target="_blank" venue="in-person" location="Room 4" meta={<span />} />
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
// @ts-expect-error: the media slot is a circle or a square
export const badShape = <EventsCardFeatured title="x" mediaShape="pill" />
// @ts-expect-error: the featured row's background is mesh or plain
export const badBackground = <EventsCardFeatured title="x" background="gradient" />
// @ts-expect-error: no such venue
export const badEventVenue = <EventsCardEvent title="x" start={new Date()} venue="skype" />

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
      eventsCardInPerson: 'Na miejscu',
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
void venues
void badVenue
