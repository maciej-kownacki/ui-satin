import * as React from 'react'
import { Avatar, type AvatarTone } from '@uisatin/ui/avatar'
import { Button } from '@uisatin/ui/button'
import { Toaster, toast } from '@uisatin/ui/toast'
import { NotificationCenter, type NotificationCenterItem, type NotificationCenterTabConfig } from '@uisatin/pro/notification-center'
import { Eye, Page, Sparks, Trophy } from 'iconoir-react'
import { Showcase, combos, comboId, type ShowcaseControl, type ShowcaseOption } from '../components/Showcase'

/**
 * A sales rep's inbox behind the bell. The items live in the demo's state: reading, Mark all as
 * read and Archive change them, and the last two offer Undo in a toast. "Simulate new
 * notification" puts a fresh one on top, which fades in and is read out.
 */

export const controls: ShowcaseControl[] = [
  {
    id: 'tabs',
    label: 'Tabs',
    items: [
      { value: 'default', label: 'All, Unread' },
      { value: 'mentions', label: '+ Mentions' },
    ],
  },
  {
    id: 'group',
    label: 'Group by',
    items: [
      { value: 'day', label: 'Day' },
      { value: 'type', label: 'Type' },
    ],
  },
]

function code(v: Record<string, string>) {
  const mentions = v.tabs === 'mentions'
  const byType = v.group === 'type'
  const extra = [
    mentions && `      tabs={['all', 'unread', { value: 'mentions', label: 'Mentions', filter: (n) => n.type === 'mention' }]}`,
    byType && `      groupBy="type"`,
  ].filter(Boolean)
  return `import * as React from 'react'
import { Avatar } from '@uisatin/ui/avatar'
import { NotificationCenter, type NotificationCenterItem } from '@uisatin/pro/notification-center'

const now = Date.now()
const inbox: NotificationCenterItem[] = [
  { id: 'opened', type: 'system', title: 'Acme opened your proposal', description: 'Viewed 3 times, longest on Pricing.', at: new Date(now - 4 * 60_000) },
  { id: 'mention', type: 'mention', title: 'Marta mentioned you on the Acme deal', media: <Avatar initials="MN" tone="plum" size={32} />, at: new Date(now - 60 * 60_000) },
  { id: 'won', type: 'system', title: 'Deal moved to Won', description: 'Globex, €24,000 a year.', at: new Date(now - 26 * 3600_000), read: true },
]

export function Inbox() {
  const [items, setItems] = React.useState(inbox)
  return (
    <NotificationCenter
      items={items}
      onRead={(id) => setItems((all) => all.map((n) => (n.id === id ? { ...n, read: true } : n)))}
      onReadAll={() => setItems((all) => all.map((n) => ({ ...n, read: true })))}
      onArchive={(id) => setItems((all) => all.filter((n) => n.id !== id))}${extra.length ? `\n${extra.join('\n')}` : ''}
    />
  )
}`
}

export const options: ShowcaseOption[] = combos(controls).map((v) => ({
  id: comboId(controls, v),
  label: [v.tabs === 'mentions' ? 'All, Unread, Mentions' : 'All, Unread', v.group === 'type' ? 'By type' : 'By day'].join(' · '),
  code: code(v),
}))

/** An app's own picture for a row it sent: a 32px circle in one of the status tones. */
function AppIcon({ icon, tone }: { icon: React.ReactNode; tone: 'sky' | 'brand' | 'green' | 'amber' }) {
  const tones = {
    sky: 'bg-status-sky-bg text-status-sky-fg',
    brand: 'bg-status-brand-bg text-status-brand-fg',
    green: 'bg-status-green-bg text-status-green-fg',
    amber: 'bg-status-amber-bg text-status-amber-fg',
  }
  return <span className={`grid size-8 place-items-center rounded-full [&_svg]:size-4 ${tones[tone]}`}>{icon}</span>
}

const person = (initials: string, tone: AvatarTone) => <Avatar initials={initials} tone={tone} size={32} />

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

/** The inbox, counted back from `now`: today, yesterday and last week. */
function inboxAt(now: number): NotificationCenterItem[] {
  return [
    {
      id: 'acme-opened',
      type: 'system',
      title: 'Acme opened your proposal',
      description: 'Viewed 3 times, longest on Pricing.',
      media: <AppIcon icon={<Eye />} tone="sky" />,
      at: new Date(now - 4 * MIN),
    },
    {
      id: 'agent-follow-up',
      type: 'agent',
      title: 'Agent drafted follow-up',
      description: 'A reply to Acme’s question on volume pricing, ready for you to review.',
      media: <AppIcon icon={<Sparks />} tone="brand" />,
      badge: 'Draft',
      at: new Date(now - 12 * MIN),
    },
    {
      id: 'marta-mention',
      type: 'mention',
      title: 'Marta mentioned you on the Acme deal',
      description: 'Can you join the call on Thursday? They want to talk about volume.',
      media: person('MN', 'plum'),
      at: new Date(now - 58 * MIN),
    },
    {
      id: 'globex-won',
      type: 'system',
      title: 'Deal moved to Won',
      description: 'Globex, €24,000 a year. Nice work.',
      media: <AppIcon icon={<Trophy />} tone="green" />,
      at: new Date(now - 3 * HOUR),
      read: true,
    },
    {
      id: 'jon-mention',
      type: 'mention',
      title: 'Jon mentioned you on the Initech deal',
      description: 'Their security team asked for our review. Do you have the latest one?',
      media: person('JP', 'sky'),
      at: new Date(now - DAY - 2 * HOUR),
    },
    {
      id: 'agent-next-steps',
      type: 'agent',
      title: 'Agent set 3 next steps',
      description: 'Northwind, Fjordline and Umbrella each have a next step now.',
      media: <AppIcon icon={<Sparks />} tone="brand" />,
      at: new Date(now - DAY - 5 * HOUR),
      read: true,
    },
    {
      id: 'fjordline-signed',
      type: 'system',
      title: 'Fjordline signed the order form',
      description: '40 seats, starting January 1.',
      media: <AppIcon icon={<Page />} tone="amber" />,
      at: new Date(now - 6 * DAY),
      read: true,
    },
  ]
}

/** What "Simulate new notification" brings in, in turn. */
const incoming: Omit<NotificationCenterItem, 'id' | 'at'>[] = [
  {
    type: 'system',
    title: 'Northwind viewed the contract',
    description: 'Opened twice in the last hour.',
    media: <AppIcon icon={<Eye />} tone="sky" />,
  },
  {
    type: 'mention',
    title: 'Ana mentioned you on the Umbrella deal',
    description: 'They asked for a discount on two years. What can we offer?',
    media: person('AR', 'green'),
  },
  {
    type: 'agent',
    title: 'Agent summarised the call with Fjordline',
    description: 'Three action items, one for you: send the rollout plan.',
    media: <AppIcon icon={<Sparks />} tone="brand" />,
  },
]

const tabsFor = (v: Record<string, string>): NotificationCenterTabConfig[] | undefined =>
  v.tabs === 'mentions' ? ['all', 'unread', { value: 'mentions', label: 'Mentions', filter: (n) => n.type === 'mention' }] : undefined

/** The width from which `shell="auto"` is a Popover (the component's own breakpoint). */
const WIDE = '(min-width: 640px)'

function Preview({ v }: { v: Record<string, string> }) {
  // Timed from the reader's clock, so built on the client: the server's page has no times to
  // mismatch. The center mounts with them, so the first list isn't taken for new items.
  const [items, setItems] = React.useState<NotificationCenterItem[]>([])
  const [ready, setReady] = React.useState(false)
  const next = React.useRef(0)
  // Open on load where it's a Popover; on a narrow screen it's the modal Sheet, which would take
  // the page over, so it waits for the bell.
  const [open, setOpen] = React.useState(false)
  const openedAtStart = React.useRef(false)
  React.useLayoutEffect(() => {
    setItems(inboxAt(Date.now()))
    openedAtStart.current = window.matchMedia?.(WIDE).matches ?? true
    setOpen(openedAtStart.current)
    setReady(true)
  }, [])
  const [stage, setStage] = React.useState<HTMLDivElement | null>(null)
  React.useEffect(() => () => toast.dismiss(), [])

  // Opening on load moves focus to the selected tab; hand it back to where it was, so the page
  // doesn't start inside the demo. Set up before the panel's own focus effect runs.
  const before = React.useRef<Element | null>(null)
  if (before.current === null && typeof document !== 'undefined') before.current = document.activeElement
  React.useLayoutEffect(() => {
    if (!stage || !ready || !openedAtStart.current) return
    const handBack = (e: FocusEvent) => {
      const prev = before.current
      if (prev instanceof HTMLElement && prev !== document.body && prev.isConnected) prev.focus({ preventScroll: true })
      else (e.target as HTMLElement).blur()
    }
    stage.addEventListener('focusin', handBack, { once: true })
    return () => stage.removeEventListener('focusin', handBack)
  }, [stage, ready])

  // The panel stays open while the reader uses the rest of the demo (Simulate, the toast's Undo,
  // the properties); a press anywhere else, the bell, Escape or Tab out close it.
  const keepOpen = React.useRef(false)
  React.useEffect(() => {
    const onDown = (e: PointerEvent) => {
      keepOpen.current = !!(e.target as Element).closest?.('[data-showcase-controls],[data-demo-toolbar],[data-slot="toast"],[data-slot="toast-viewport"]')
    }
    const onKey = () => {
      keepOpen.current = false
    }
    document.addEventListener('pointerdown', onDown, true)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', onDown, true)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [])

  const markRead = (id: string) => setItems((all) => all.map((n) => (n.id === id ? { ...n, read: true } : n)))

  const markAllRead = () => {
    const was = new Map(items.map((n) => [n.id, !!n.read]))
    setItems((all) => all.map((n) => ({ ...n, read: true })))
    toast('Marked all as read', {
      action: { label: 'Undo', onClick: () => setItems((all) => all.map((n) => (was.has(n.id) ? { ...n, read: was.get(n.id) } : n))) },
      countdown: true,
      duration: 8000,
    })
  }

  const archive = (id: string) => {
    const index = items.findIndex((n) => n.id === id)
    const item = items[index]
    if (!item) return
    setItems((all) => all.filter((n) => n.id !== id))
    toast('Notification archived', {
      description: typeof item.title === 'string' ? item.title : undefined,
      action: {
        label: 'Undo',
        onClick: () =>
          setItems((all) => {
            if (all.some((n) => n.id === id)) return all
            const copy = [...all]
            copy.splice(Math.min(index, copy.length), 0, item)
            return copy
          }),
      },
      countdown: true,
      duration: 8000,
    })
  }

  const simulate = () => {
    const n = next.current++
    const template = incoming[n % incoming.length]!
    setItems((all) => [{ ...template, id: `new-${n}`, at: new Date() }, ...all])
  }

  return (
    <div className="relative -mx-10 -my-6 flex h-[680px] min-w-0 flex-1 flex-col self-stretch">
      <div data-demo-toolbar className="flex items-center justify-between gap-3 border-b border-border-subtle px-6 py-3">
        <Button variant="secondary" size="xs" onClick={simulate}>
          Simulate new notification
        </Button>
        {stage && ready && (
          <NotificationCenter
            items={items}
            onRead={markRead}
            onReadAll={markAllRead}
            onArchive={archive}
            tabs={tabsFor(v)}
            groupBy={v.group === 'type' ? 'type' : 'day'}
            // Wide: the Popover stays in the stage. Narrow: the Sheet belongs to the viewport.
            container={openedAtStart.current ? stage : undefined}
            open={open}
            onOpenChange={(next) => {
              if (!next && keepOpen.current) return
              setOpen(next)
            }}
          />
        )}
      </div>
      {/* The panel, the rows' menus and the toasts come up inside the stage. */}
      <div ref={setStage} className="pointer-events-none absolute inset-0 z-10 overflow-hidden *:pointer-events-auto" />
      {/* Where the Toaster sits in an app, bottom-end, 16px in: under the panel's side of the stage,
          clear of the panel (the stage is tall enough for a toast and the cards peeking above it). */}
      <Toaster className="absolute end-4 bottom-4 z-20 w-[397px] max-w-[calc(100%-32px)]" />
    </div>
  )
}

export default function NotificationCenterDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return (
    <Showcase
      name="Notification center"
      options={options}
      codeHtml={codeHtml}
      controls={controls}
      align="top"
      // One Preview across the properties, so changing them keeps the items and the open panel.
      render={(_id, v) => <Preview v={v} />}
    />
  )
}
