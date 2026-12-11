import * as React from 'react'
import { EventPopoverPanel, type EventsCardAttendee } from '@uisatin/pro/events-card'
import { Showcase, type ShowcaseOption } from '../components/Showcase'

/**
 * Event popover (Satin Pro): the details an event in the Events card opens, shown open and in
 * place (`EventPopoverPanel`), so the page doesn't move focus or float a layer over the text.
 * Seven people are invited, so the list stops at five and says "+2 more"; the note runs past
 * four lines and is cut. The code shows the two ways to use it: as a row's `details` in the
 * card (the row's own title, time and venue fill it), or standalone on any trigger.
 */

const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute)

const attendees: EventsCardAttendee[] = [
  { name: 'Athena Park', role: 'Organizer', response: 'accepted', tone: 'sky' },
  { name: 'Rajesh Kumar', response: 'accepted', avatar: '/people/rajesh.png' },
  { name: 'Nora Whitfield', response: 'accepted', avatar: '/people/demo-host.jpg' },
  { name: 'Maya Lindqvist', response: 'tentative', tone: 'fuchsia' },
  { name: 'Tomás Herrera', response: 'declined', tone: 'amber' },
  { name: 'Grace Okafor', response: 'accepted', tone: 'green' },
  { name: 'Lena Fischer', response: 'accepted', tone: 'plum' },
]

const note =
  'We pick the onboarding empty states today. Bring the three directions from Tuesday and the numbers from the last test round; Rajesh shares the screen. If we agree early, the rest of the hour goes to the first-run checklist and who owns the copy pass before the holidays.'

const cardCode = `import { EventsCard, EventsCardDay, EventsCardEvent, EventsCardEventPopover } from '@uisatin/pro/events-card'

<EventsCard>
  <EventsCardDay date="2026-12-11">
    <EventsCardEvent
      title="Design review"
      start={new Date(2026, 11, 11, 15, 0)}
      end={new Date(2026, 11, 11, 15, 45)}
      venue="google-meet"
      location="meet.google.com/abc-defg-hij"
      href="/calendar/design-review"
      details={
        <EventsCardEventPopover
          joinUrl="https://meet.google.com/abc-defg-hij"
          attendees={[
            { name: 'Athena Park', role: 'Organizer', response: 'accepted', tone: 'sky' },
            { name: 'Rajesh Kumar', response: 'accepted', avatar: '/people/rajesh.png' },
            { name: 'Nora Whitfield', response: 'accepted', avatar: '/people/nora.jpg' },
            { name: 'Maya Lindqvist', response: 'tentative' },
            { name: 'Tomás Herrera', response: 'declined' },
            { name: 'Grace Okafor', response: 'accepted' },
            { name: 'Lena Fischer', response: 'accepted' },
          ]}
          note="We pick the onboarding empty states today…"
        />
      }
    />
  </EventsCardDay>
</EventsCard>

// Or from data: attendees, note and joinUrl on an item wire the popover for you.
<EventsCard events={[{ id: 'review', title: 'Design review', start, end, venue: 'google-meet', attendees, note, joinUrl }]} />`

const standaloneCode = `import { Button } from '@uisatin/ui/button'
import { EventPopover } from '@uisatin/pro/events-card'

<EventPopover
  title="Design review"
  start={new Date(2026, 11, 11, 15, 0)}
  end={new Date(2026, 11, 11, 15, 45)}
  venue="google-meet"
  location="meet.google.com/abc-defg-hij"
  joinUrl="https://meet.google.com/abc-defg-hij"
  href="/calendar/design-review"
  attendees={attendees}
  note="We pick the onboarding empty states today…"
>
  <Button variant="secondary">Design review</Button>
</EventPopover>`

export const options: ShowcaseOption[] = [
  { id: 'card', label: 'In the card', code: cardCode },
  { id: 'standalone', label: 'Standalone', code: standaloneCode },
]

// The demo's links stay on the page.
const stay = (e: React.MouseEvent) => (e.target as HTMLElement).closest('a') && e.preventDefault()

export default function EventsCardPopoverDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return (
    <Showcase
      name="Event popover"
      options={options}
      codeHtml={codeHtml}
      render={() => (
        <div onClick={stay}>
          <EventPopoverPanel
            title="Design review"
            start={at(11, 15)}
            end={at(11, 15, 45)}
            venue="google-meet"
            location="meet.google.com/abc-defg-hij"
            joinUrl="https://meet.google.com/abc-defg-hij"
            href="#design-review"
            attendees={attendees}
            note={note}
            onClose={() => {}}
          />
        </div>
      )}
    />
  )
}
