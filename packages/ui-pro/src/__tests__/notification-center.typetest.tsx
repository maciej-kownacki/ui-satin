/* Type test, never run: NotificationCenter's props and its parts'. */
import * as React from 'react'
import {
  NotificationCenter,
  NotificationCenterItem,
  NotificationCenterList,
  NotificationCenterTrigger,
  notificationCenterLabels,
  type NotificationCenterListProps,
  type NotificationCenterProps,
  type NotificationCenterTabConfig,
} from '../components/notification-center'

const ref = React.createRef<HTMLDivElement>()
const liRef = React.createRef<HTMLLIElement>()
const buttonRef = React.createRef<HTMLButtonElement>()

const items: NotificationCenterItem[] = [
  { id: 'a', title: 'Ana mentioned you', at: new Date(), type: 'mention' },
  {
    id: 'b',
    title: <b>Agent</b>,
    description: 'Drafted 3 emails',
    media: <img alt="" src="/agent.png" />,
    badge: 'New',
    at: '2026-12-04T10:00:00Z',
    read: true,
    href: '/agent',
    type: 'deploy',
  },
]

export const props: NotificationCenterProps = { items }
// The center takes every prop the list does.
export const listProps: NotificationCenterListProps = { items, loading: true, container: null }
export const fromList: NotificationCenterProps = { ...listProps, shell: 'auto' }
// @ts-expect-error the event is a mouse event
export const wrongEvent: NotificationCenterProps = { items, onItemClick: (_id: string, _item: NotificationCenterItem, e: KeyboardEvent) => e }

const mentions: NotificationCenterTabConfig = { value: 'mentions', label: 'Mentions', filter: (item) => item.type === 'mention' }

export const uncontrolled = (
  <NotificationCenter
    ref={ref}
    items={items}
    defaultOpen
    defaultTab="unread"
    tabs={['all', 'unread', mentions]}
    groupBy="type"
    onRead={(id: string) => id}
    onReadAll={() => {}}
    onArchive={(id: string) => id}
    onItemClick={(id: string, item: NotificationCenterItem, event: React.MouseEvent<HTMLElement>) => {
      if (item.href) event.preventDefault()
      return id
    }}
    hasMore
    loadingMore={false}
    onLoadMore={() => {}}
    className="ms-auto"
    shell="sheet"
    container={null}
  />
)

export const controlled = (
  <NotificationCenter
    items={items}
    open
    onOpenChange={(open: boolean) => open}
    tab="all"
    onTabChange={(tab: string) => tab}
    loading
    disabled
    trigger={<button type="button">Inbox</button>}
  />
)

export const inPlace = <NotificationCenter items={[]} trigger={null} groupBy="none" />

export const parts = (
  <>
    <NotificationCenterTrigger ref={buttonRef} unread={3} onClick={() => {}} />
    <NotificationCenterList ref={ref} items={items} tabs={['all']} />
    <ul>
      <NotificationCenterItem ref={liRef} item={items[0]} withDate onRead={(id) => id} onArchive={(id) => id} />
    </ul>
  </>
)

export const label: string = notificationCenterLabels.notificationCenterTrigger(3, '3')

// @ts-expect-error items are required
export const noItems = <NotificationCenter />

// @ts-expect-error an item needs `at`
export const noAt: NotificationCenterItem = { id: 'x', title: 'X' }

// @ts-expect-error groupBy is day, type or none
export const byWeek = <NotificationCenter items={items} groupBy="week" />

// @ts-expect-error shell is auto, popover or sheet
export const dialogShell = <NotificationCenter items={items} shell="dialog" />

// @ts-expect-error a custom tab needs a filter
export const noFilter: NotificationCenterTabConfig = { value: 'x', label: 'X' }

// @ts-expect-error only the two built-in tab names
export const archivedTab: NotificationCenterTabConfig = 'archived'

// @ts-expect-error onItemClick gets the id first
export const wrongClick = <NotificationCenter items={items} onItemClick={(item: NotificationCenterItem) => item} />

// @ts-expect-error a row needs its item
export const noItem = <NotificationCenterItem />
