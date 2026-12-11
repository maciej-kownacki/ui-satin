import * as React from 'react'
import { Avatar, AvatarGroup } from '@uisatin/ui/avatar'
import { Button } from '@uisatin/ui/button'
import { EventsCard, EventsCardDay, EventsCardEvent, EventsCardFeatured } from '@uisatin/pro/events-card'
import { Showcase, combos, comboId, type ShowcaseControl, type ShowcaseOption } from '../components/Showcase'

/**
 * Events card (Satin Pro) on a dashboard: the week from Friday, December 11, 2026, which the demo
 * fixes as today (`today`) so the page reads the same on any day. Today has a demo meeting to
 * try and a design review; next Friday a 1:1 and sprint planning. The switches take out the
 * featured row and the previous / next buttons; Empty shows the card with nothing on.
 */

const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute)
const TODAY = '2026-12-11'

export const controls: ShowcaseControl[] = [
  {
    id: 'state',
    label: 'State',
    items: [
      { value: 'events', label: 'Events' },
      { value: 'empty', label: 'Empty' },
    ],
  },
  { id: 'featured', label: 'Featured', type: 'switch', default: 'on' },
  { id: 'nav', label: 'Previous / next', type: 'switch', default: 'on' },
]

const on = (v: Record<string, string>, id: string) => v[id] === 'on'

function code(v: Record<string, string>) {
  const nav = on(v, 'nav') ? '\n  onPrevious={showEarlier}\n  onNext={showLater}' : ''
  if (v.state === 'empty') return `import { EventsCard } from '@uisatin/pro/events-card'

<EventsCard events={[]}${nav} />`
  const featured = on(v, 'featured')
    ? `
    <EventsCardFeatured
      media={<img src={athena} alt="" />}
      title="Try a demo meeting"
      description="See how meeting notes work in two minutes"
      action={<Button size="xs" variant="secondary">Start now</Button>}
    />`
    : ''
  return `import { Avatar, AvatarGroup } from '@uisatin/ui/avatar'
${on(v, 'featured') ? "import { Button } from '@uisatin/ui/button'\n" : ''}import { EventsCard, EventsCardDay, EventsCardEvent${on(v, 'featured') ? ', EventsCardFeatured' : ''} } from '@uisatin/pro/events-card'

<EventsCard${nav}>
  <EventsCardDay date="2026-12-11">${featured}
    <EventsCardEvent
      title="Design review"
      start={new Date(2026, 11, 11, 15, 0)}
      end={new Date(2026, 11, 11, 15, 45)}
      location="Google Meet"
      href="/calendar/design-review"
      meta={
        <AvatarGroup>
          <Avatar size={20} initials="AP" name="Athena Park" tone="sky" />
          <Avatar size={20} initials="RK" name="Rajesh Kumar" tone="green" />
        </AvatarGroup>
      }
    />
  </EventsCardDay>
  <EventsCardDay date="2026-12-18">
    <EventsCardEvent title="1:1 with Athena" start={new Date(2026, 11, 18, 10, 0)} end={new Date(2026, 11, 18, 10, 30)} tone="sky" href="/calendar/one-on-one" />
    <EventsCardEvent title="Sprint planning" start={new Date(2026, 11, 18, 14, 0)} end={new Date(2026, 11, 18, 15, 0)} tone="green" location="Room 4" href="/calendar/sprint-planning" />
  </EventsCardDay>
</EventsCard>`
}

export const options: ShowcaseOption[] = combos(controls).map((v) => ({
  id: comboId(controls, v),
  label: [v.state === 'empty' ? 'Empty' : 'Events', on(v, 'featured') ? 'Featured' : 'No featured', on(v, 'nav') ? 'Previous / next' : 'No previous / next'].join(' · '),
  code: code(v),
}))

// The demo's links stay on the page.
const stay = (e: React.MouseEvent) => e.preventDefault()

function Preview({ v }: { v: Record<string, string> }) {
  const nav = on(v, 'nav') ? { onPrevious: () => {}, onNext: () => {}, previousDisabled: true } : {}
  if (v.state === 'empty')
    return (
      <div className="w-[480px] max-w-full">
        <EventsCard events={[]} today={TODAY} {...nav} />
      </div>
    )
  return (
    <div className="w-[480px] max-w-full" onClick={(e) => (e.target as HTMLElement).closest('a') && stay(e)}>
      <EventsCard today={TODAY} {...nav}>
        <EventsCardDay date={TODAY}>
          {on(v, 'featured') && (
            <EventsCardFeatured
              media={<img src="/people/rajesh.png" alt="" />}
              title="Try a demo meeting"
              description="See how meeting notes work in two minutes"
              action={
                <Button size="xs" variant="secondary">
                  Start now
                </Button>
              }
            />
          )}
          <EventsCardEvent
            title="Design review"
            start={at(11, 15)}
            end={at(11, 15, 45)}
            location="Google Meet"
            href="#design-review"
            meta={
              <AvatarGroup>
                <Avatar size={20} initials="AP" name="Athena Park" tone="sky" />
                <Avatar size={20} initials="RK" name="Rajesh Kumar" tone="green" />
              </AvatarGroup>
            }
          />
        </EventsCardDay>
        <EventsCardDay date="2026-12-18">
          <EventsCardEvent title="1:1 with Athena" start={at(18, 10)} end={at(18, 10, 30)} tone="sky" href="#one-on-one" />
          <EventsCardEvent title="Sprint planning" start={at(18, 14)} end={at(18, 15)} tone="green" location="Room 4" href="#sprint-planning" />
        </EventsCardDay>
      </EventsCard>
    </div>
  )
}

export default function EventsCardDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return <Showcase name="Events card" options={options} codeHtml={codeHtml} controls={controls} render={(id, v) => <Preview key={id} v={v} />} />
}
