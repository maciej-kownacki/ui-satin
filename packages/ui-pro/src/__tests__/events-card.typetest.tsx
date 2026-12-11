/* Type test, never run: EventsCard's props, its parts, refs, the events' shape and its words in SatinLabels. */
import * as React from 'react'
import { SatinLabels } from '@uisatin/ui/labels'
import {
  EventPopover,
  EventPopoverPanel,
  EventsCard,
  EventsCardEventPopover,
  type EventPopoverDetails,
  type EventPopoverPanelProps,
  type EventPopoverProps,
  type EventsCardAttendee,
  type EventsCardEventPopoverProps,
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

// Event details: the attendees' shape, the popover standalone, in place and on a row.
const attendees: EventsCardAttendee[] = [
  { name: 'Athena Park', avatar: '/athena.png', role: 'Organizer' },
  { name: 'Rajesh Kumar', tone: 'green', role: <i>Accepted</i> },
]
// @ts-expect-error: an attendee needs a name
const noName: EventsCardAttendee = { avatar: '/x.png' }
// @ts-expect-error: no such avatar tone
const badAttendeeTone: EventsCardAttendee = { name: 'x', tone: 'teal' }
export const detailedItem: EventsCardItem = { id: 'd', title: 'x', start: new Date(), attendees, note: <p>Bring notes</p>, joinUrl: 'https://meet.test' }

const panelRef = React.createRef<HTMLDivElement>()
const details: EventPopoverDetails = { title: 'Retro', start: '2026-12-18T16:00', end: new Date(), venue: 'zoom', joinUrl: 'https://z.test', attendees, note: 'x', href: '/r', target: '_blank' }
export const popovers = (
  <>
    <EventPopover {...details} side="right" align="start" sideOffset={4} container={null} defaultOpen onOpenChange={(open) => void open}>
      <button />
    </EventPopover>
    <EventPopover title="x" start={new Date()} open={false} ref={panelRef} className="w-80" />
    <EventPopoverPanel {...details} onClose={() => {}} ref={panelRef} />
    <EventsCardEvent
      title="Planning"
      start={new Date()}
      details={<EventsCardEventPopover attendees={attendees} note="x" joinUrl="https://t.test" side="bottom" align="end" ref={panelRef} />}
      detailsOpen
      defaultDetailsOpen
      onDetailsOpenChange={(open) => void open}
    />
  </>
)
// @ts-expect-error: a popover needs its event's start
export const noPopoverStart = <EventPopover title="x" />
// @ts-expect-error: the row's popover takes the title from the row
export const rowTitle = <EventsCardEventPopover title="x" />
// @ts-expect-error: no such side
export const badSide = <EventPopover title="x" start={new Date()} side="inside" />
const popoverProps: EventPopoverProps = { title: 'x', start: new Date() }
const panelProps: EventPopoverPanelProps = { title: 'x', start: new Date() }
const rowPopoverProps: EventsCardEventPopoverProps = { attendees }
export const popoverParts = [popoverProps, panelProps, rowPopoverProps]
export const popoverWords = [eventsCardLabels.eventsCardJoin, eventsCardLabels.eventsCardOpenInCalendar, eventsCardLabels.eventsCardAttendees(3), eventsCardLabels.eventsCardMoreAttendees(2)]

void noName
void badAttendeeTone
