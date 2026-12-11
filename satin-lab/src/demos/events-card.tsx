import * as React from 'react'
import { Avatar, AvatarGroup } from '@uisatin/ui/avatar'
import { Button } from '@uisatin/ui/button'
import { EventsCard, EventsCardDay, EventsCardEvent, EventsCardFeatured } from '@uisatin/pro/events-card'
import { Showcase, combos, comboId, type ShowcaseControl, type ShowcaseOption } from '../components/Showcase'

/**
 * Events card (Satin Pro) on a dashboard: the week from Friday, December 11, 2026, which the demo
 * fixes as today (`today`) so the page reads the same on any day. Five days of meetings, each
 * marked with its venue, overflow the card's 400px, so the days scroll under the title and fade
 * at the bottom. The featured row (a demo meeting to try) sits above the days and closes with
 * its cross; the switches bring it back and take out the previous / next buttons. Empty keeps
 * the card's height: the empty state fills the same 400px.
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
  const featuredProp = on(v, 'featured')
    ? `
  featured={
    showDemo && (
      <EventsCardFeatured
        media={<img src={host} alt="" />}
        title="Try a demo meeting"
        description="See how meeting notes work in two minutes"
        action={<Button size="xs" variant="secondary">Start now</Button>}
        onDismiss={() => setShowDemo(false)}
      />
    )
  }`
    : ''
  const featuredImports = on(v, 'featured') ? "import { Button } from '@uisatin/ui/button'\n" : ''
  if (v.state === 'empty')
    return `${featuredImports}import { EventsCard${on(v, 'featured') ? ', EventsCardFeatured' : ''} } from '@uisatin/pro/events-card'

<EventsCard events={[]}${nav}${featuredProp}
/>`
  return `import { Avatar, AvatarGroup } from '@uisatin/ui/avatar'
${featuredImports}import { EventsCard, EventsCardDay, EventsCardEvent${on(v, 'featured') ? ', EventsCardFeatured' : ''} } from '@uisatin/pro/events-card'

<EventsCard${nav}${featuredProp}
>
  <EventsCardDay date="2026-12-11">
    <EventsCardEvent
      title="Design review"
      start={new Date(2026, 11, 11, 15, 0)}
      end={new Date(2026, 11, 11, 15, 45)}
      venue="google-meet"
      href="/calendar/design-review"
      meta={
        <AvatarGroup>
          <Avatar size={20} initials="AP" name="Athena Park" tone="sky" />
          <Avatar size={20} initials="RK" name="Rajesh Kumar" tone="green" />
        </AvatarGroup>
      }
    />
    <EventsCardEvent title="Customer interview" start={new Date(2026, 11, 11, 16, 30)} end={new Date(2026, 11, 11, 17, 0)} tone="fuchsia" venue="zoom" href="/calendar/interview" />
  </EventsCardDay>
  <EventsCardDay date="2026-12-14">
    <EventsCardEvent title="1:1 with Athena" start={new Date(2026, 11, 14, 10, 0)} end={new Date(2026, 11, 14, 10, 30)} tone="sky" venue="in-person" location="Room 4" href="/calendar/one-on-one" />
    <EventsCardEvent title="Sprint planning" start={new Date(2026, 11, 14, 14, 0)} end={new Date(2026, 11, 14, 15, 0)} tone="green" venue="teams" href="/calendar/sprint-planning" />
  </EventsCardDay>
  <EventsCardDay date="2026-12-15">
    <EventsCardEvent title="Roadmap sync" start={new Date(2026, 11, 15, 11, 0)} end={new Date(2026, 11, 15, 11, 45)} tone="plum" venue="google-meet" href="/calendar/roadmap" />
  </EventsCardDay>
  <EventsCardDay date="2026-12-16">
    <EventsCardEvent title="Team offsite" start="2026-12-16" allDay tone="amber" venue="in-person" location="Lisbon office" href="/calendar/offsite" />
  </EventsCardDay>
  <EventsCardDay date="2026-12-18">
    <EventsCardEvent title="Retro" start={new Date(2026, 11, 18, 16, 0)} end={new Date(2026, 11, 18, 16, 45)} tone="neutral" venue="zoom" href="/calendar/retro" />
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
  // Closing the featured row hides it until a switch brings it back (the preview remounts).
  const [showDemo, setShowDemo] = React.useState(true)
  const nav = on(v, 'nav') ? { onPrevious: () => {}, onNext: () => {}, previousDisabled: true } : {}
  const featured = on(v, 'featured') && showDemo && (
    <EventsCardFeatured
      // A 192px photo for the 32px slot: sharp at any density.
      media={<img src="/people/demo-host.jpg" alt="" width={32} height={32} />}
      title="Try a demo meeting"
      description="See how meeting notes work in two minutes"
      action={
        <Button size="xs" variant="secondary">
          Start now
        </Button>
      }
      onDismiss={() => setShowDemo(false)}
    />
  )
  if (v.state === 'empty')
    return (
      <div className="w-[480px] max-w-full">
        <EventsCard events={[]} today={TODAY} featured={featured} {...nav} />
      </div>
    )
  return (
    <div className="w-[480px] max-w-full" onClick={(e) => (e.target as HTMLElement).closest('a') && stay(e)}>
      <EventsCard today={TODAY} featured={featured} {...nav}>
        <EventsCardDay date={TODAY}>
          <EventsCardEvent
            title="Design review"
            start={at(11, 15)}
            end={at(11, 15, 45)}
            venue="google-meet"
            href="#design-review"
            meta={
              <AvatarGroup>
                <Avatar size={20} initials="AP" name="Athena Park" tone="sky" />
                <Avatar size={20} initials="RK" name="Rajesh Kumar" tone="green" />
              </AvatarGroup>
            }
          />
          <EventsCardEvent title="Customer interview" start={at(11, 16, 30)} end={at(11, 17)} tone="fuchsia" venue="zoom" href="#interview" />
        </EventsCardDay>
        <EventsCardDay date="2026-12-14">
          <EventsCardEvent title="1:1 with Athena" start={at(14, 10)} end={at(14, 10, 30)} tone="sky" venue="in-person" location="Room 4" href="#one-on-one" />
          <EventsCardEvent title="Sprint planning" start={at(14, 14)} end={at(14, 15)} tone="green" venue="teams" href="#sprint-planning" />
        </EventsCardDay>
        <EventsCardDay date="2026-12-15">
          <EventsCardEvent title="Roadmap sync" start={at(15, 11)} end={at(15, 11, 45)} tone="plum" venue="google-meet" href="#roadmap" />
        </EventsCardDay>
        <EventsCardDay date="2026-12-16">
          <EventsCardEvent title="Team offsite" start="2026-12-16" allDay tone="amber" venue="in-person" location="Lisbon office" href="#offsite" />
        </EventsCardDay>
        <EventsCardDay date="2026-12-18">
          <EventsCardEvent title="Retro" start={at(18, 16)} end={at(18, 16, 45)} tone="neutral" venue="zoom" href="#retro" />
        </EventsCardDay>
      </EventsCard>
    </div>
  )
}

export default function EventsCardDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return <Showcase name="Events card" options={options} codeHtml={codeHtml} controls={controls} render={(id, v) => <Preview key={id} v={v} />} />
}
