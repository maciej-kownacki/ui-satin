import * as React from 'react'
import { Message } from '@uisatin/ui/message'
import { EventsCard, type EventsCardItem } from '@uisatin/pro/events-card'
import { Showcase, type ShowcaseOption } from '../components/Showcase'

/**
 * Events card (Satin Pro) in an agent's reply: a 360px chat column, the person asks what's
 * coming up and the agent answers with the card built from `events`, which it groups by day
 * and sorts, each event marked with its venue. Under 400px of container each date sits above
 * its events; Small also tightens the padding to 12px. Two days fit the default 400px, so the
 * reply doesn't scroll. Today is fixed at Friday, December 11, 2026, as on the dashboard demo.
 */

const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute)

const events: EventsCardItem[] = [
  { id: 'review', title: 'Design review', start: at(11, 15), end: at(11, 15, 45), venue: 'google-meet' },
  { id: 'standup', title: 'Team standup', start: at(11, 9, 30), end: at(11, 9, 45), tone: 'neutral', venue: 'zoom' },
  { id: 'one-on-one', title: '1:1 with Athena', start: at(14, 10), end: at(14, 10, 30), tone: 'sky', venue: 'teams' },
  { id: 'planning', title: 'Sprint planning', start: at(14, 14), end: at(14, 15), tone: 'green', venue: 'in-person', location: 'Room 4' },
]

const sizes = [
  { id: 'md', label: 'Medium' },
  { id: 'sm', label: 'Small' },
]

const code = (size: string) => `import { Message } from '@uisatin/ui/message'
import { EventsCard } from '@uisatin/pro/events-card'

<Message role="user">What's on my calendar?</Message>
<Message actions={false}>
  <p>You have two meetings left today and two on Monday.</p>
  <EventsCard
    className="mt-3"${size === 'sm' ? '\n    size="sm"' : ''}
    events={[
      { id: 'review', title: 'Design review', start: reviewStart, end: reviewEnd, venue: 'google-meet' },
      { id: 'standup', title: 'Team standup', start: standupStart, end: standupEnd, tone: 'neutral', venue: 'zoom' },
      { id: 'one-on-one', title: '1:1 with Athena', start: oneOnOneStart, end: oneOnOneEnd, tone: 'sky', venue: 'teams' },
      { id: 'planning', title: 'Sprint planning', start: planningStart, end: planningEnd, tone: 'green', venue: 'in-person', location: 'Room 4' },
    ]}
    onEventClick={(event) => openEvent(event.id)}
  />
</Message>`

export const options: ShowcaseOption[] = sizes.map((s) => ({ id: s.id, label: s.label, code: code(s.id) }))

export default function EventsCardAgentDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return (
    <Showcase
      name="Events card in a reply"
      options={options}
      codeHtml={codeHtml}
      render={(id) => (
        <div className="flex w-[360px] max-w-full flex-col gap-4">
          <Message role="user">What&rsquo;s on my calendar?</Message>
          <Message actions={false}>
            <p>You have two meetings left today and two on Monday.</p>
            <EventsCard className="mt-3" size={id === 'sm' ? 'sm' : 'md'} today="2026-12-11" events={events} onEventClick={() => {}} />
          </Message>
        </div>
      )}
    />
  )
}
