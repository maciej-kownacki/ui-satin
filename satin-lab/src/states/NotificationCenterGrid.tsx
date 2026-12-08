import * as React from 'react'
import { Avatar } from '@uisatin/ui/avatar'
import { Button } from '@uisatin/ui/button'
import {
  NotificationCenter,
  NotificationCenterTrigger,
  type NotificationCenterItem,
  type NotificationCenterProps,
} from '@uisatin/pro/notification-center'

/**
 * Every Notification center state, one per row. The panels are shown in place (`trigger={null}`),
 * so the page needs no popover: the bell's badge (3, 99+, none), disabled, empty Unread and empty
 * All, loading, loading more, Load more, a newly inserted row, grouped by type with a third tab,
 * and the bottom Sheet in a 320px frame (press its bell: the Sheet is modal, so it isn't open on
 * load). Times are counted back from when the page opens, on the client only, so the server's
 * page has no times to mismatch: it renders the grid once they're set.
 */
const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

const itemsAt = (now: number): NotificationCenterItem[] => [
  { id: 'opened', type: 'system', title: 'Acme opened your proposal', description: 'Viewed 3 times, longest on Pricing.', at: new Date(now - 4 * MIN) },
  {
    id: 'mention',
    type: 'mention',
    title: 'Marta mentioned you on the Acme deal',
    description: 'Can you join the call on Thursday?',
    media: <Avatar initials="MN" tone="plum" size={32} />,
    at: new Date(now - HOUR),
  },
  { id: 'draft', type: 'agent', title: 'Agent drafted follow-up', description: 'A reply to Acme, ready to review.', badge: 'Draft', at: new Date(now - 2 * HOUR) },
  { id: 'won', type: 'system', title: 'Deal moved to Won', description: 'Globex, €24,000 a year.', at: new Date(now - DAY - HOUR), read: true },
  { id: 'signed', type: 'system', title: 'Fjordline signed the order form', at: new Date(now - 6 * DAY), read: true },
]

const noop = () => {}

/** Inserts a row a moment after the page opens, and again on Insert. */
function NewRow({ items }: { items: NotificationCenterItem[] }) {
  const [list, setList] = React.useState(items)
  const n = React.useRef(0)
  const insert = React.useCallback(() => {
    const i = n.current++
    setList((all) => [{ id: `new-${i}`, type: 'system', title: `Northwind viewed the contract (${i + 1})`, at: new Date() }, ...all])
  }, [])
  React.useEffect(() => {
    const t = setTimeout(insert, 800)
    return () => clearTimeout(t)
  }, [insert])
  return (
    <div className="flex flex-col items-start gap-2">
      <Button variant="secondary" size="xs" onClick={insert}>
        Insert
      </Button>
      <NotificationCenter trigger={null} items={list} />
    </div>
  )
}

/** A narrow screen: the Sheet, inside a 320px frame. */
function NarrowSheet({ items }: { items: NotificationCenterItem[] }) {
  const [frame, setFrame] = React.useState<HTMLDivElement | null>(null)
  return (
    <div ref={setFrame} className="relative flex h-[560px] w-[320px] items-start justify-end overflow-hidden rounded-xl border border-border-subtle p-3">
      {frame && <NotificationCenter items={items} shell="sheet" container={frame} onRead={noop} onReadAll={noop} onArchive={noop} />}
    </div>
  )
}

function rowsFor(items: NotificationCenterItem[]): { name: string; node: React.ReactNode }[] {
  const allRead = items.map((n) => ({ ...n, read: true }))
  const inPlace = (props: Partial<NotificationCenterProps>) => (
    <NotificationCenter trigger={null} items={items} onRead={noop} onReadAll={noop} onArchive={noop} {...props} />
  )
  return [
  {
    name: 'Bell',
    node: (
      <div className="flex items-center gap-4">
        <NotificationCenterTrigger unread={3} />
        <NotificationCenterTrigger unread={120} />
        <NotificationCenterTrigger unread={0} />
      </div>
    ),
  },
  { name: 'Disabled', node: <NotificationCenter items={items} disabled /> },
  { name: 'Default', node: inPlace({}) },
  { name: 'Empty Unread', node: inPlace({ items: allRead, defaultTab: 'unread' }) },
  { name: 'Empty All', node: inPlace({ items: [] }) },
  { name: 'Loading', node: inPlace({ items: [], loading: true }) },
  { name: 'Load more', node: inPlace({ hasMore: true, onLoadMore: noop }) },
  { name: 'Loading more', node: inPlace({ hasMore: true, loadingMore: true, onLoadMore: noop }) },
  { name: 'New row', node: <NewRow items={items} /> },
  {
    name: 'By type, 3 tabs',
    node: inPlace({ groupBy: 'type', tabs: ['all', 'unread', { value: 'mentions', label: 'Mentions', filter: (n) => n.type === 'mention' }] }),
  },
  { name: 'Not grouped', node: inPlace({ groupBy: 'none' }) },
  { name: 'Narrow Sheet (press the bell)', node: <NarrowSheet items={items} /> },
  ]
}

export function NotificationCenterGrid() {
  const [items, setItems] = React.useState<NotificationCenterItem[] | null>(null)
  React.useLayoutEffect(() => setItems(itemsAt(Date.now())), [])
  if (!items) return null
  const rows = rowsFor(items)
  return (
    <div className="inline-grid grid-cols-[120px_380px] items-start gap-x-8 gap-y-8 p-8 text-xs text-text-muted">
      {rows.map((r) => (
        <div key={r.name} className="contents">
          <span className="pt-1 text-sm text-text-default">{r.name}</span>
          {r.node}
        </div>
      ))}
    </div>
  )
}
