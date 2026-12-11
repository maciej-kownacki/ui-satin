import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin, setReducedMotion } from 'satin-test'
import {
  NotificationCenter,
  NotificationCenterItem,
  NotificationCenterList,
  type NotificationCenterProps,
} from '../components/notification-center'

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000)
const daysAgo = (d: number) => {
  const at = new Date()
  at.setDate(at.getDate() - d)
  at.setHours(10, 0, 0, 0)
  return at
}

const base: NotificationCenterItem[] = [
  { id: 'a', title: 'Ana mentioned you', description: 'In Q3 pipeline', at: minutesAgo(5), type: 'mention' },
  { id: 'b', title: 'Agent drafted 3 emails', at: minutesAgo(30), type: 'agent' },
  { id: 'c', title: 'Export is ready', at: daysAgo(1), read: true },
]

function Center(props: Partial<NotificationCenterProps>) {
  return <NotificationCenter items={base} shell="popover" {...props} />
}

const bell = () => document.querySelector<HTMLButtonElement>('[data-slot="notification-center-trigger"] button')!
const live = () => document.querySelector('[data-slot="notification-center-live"]')!
const region = () => screen.getByRole('group', { name: /notifications$/ })
const rowTitles = () => [...region().querySelectorAll('[data-slot="notification-target"]')].map((el) => el.textContent)

describe('NotificationCenter', () => {
  it('names the bell with the unread count and shows 99+ on it past 99', () => {
    const many = Array.from({ length: 120 }, (_, i) => ({ id: `n${i}`, title: `N ${i}`, at: minutesAgo(i) }))
    const { rerender } = renderWithSatin(<Center />)
    expect(bell().getAttribute('aria-label')).toBe('Notifications, 2 unread')
    const count = document.querySelector('[data-slot="notification-center-count"]')!
    expect(count.textContent).toBe('2')
    expect(count.getAttribute('aria-hidden')).toBe('true')

    rerender(<Center items={many} />)
    expect(bell().getAttribute('aria-label')).toBe('Notifications, 120 unread')
    expect(document.querySelector('[data-slot="notification-center-count"]')!.textContent).toBe('99+')

    rerender(<Center items={base.map((i) => ({ ...i, read: true }))} />)
    expect(bell().getAttribute('aria-label')).toBe('Notifications, no unread')
    expect(document.querySelector('[data-slot="notification-center-count"]')).toBeNull()
  })

  it('says its words through SatinLabels', async () => {
    const { user } = renderWithSatin(<Center />, {
      labels: {
        notifications: 'Powiadomienia',
        unread: 'Nieprzeczytane',
        notificationCenterAll: 'Wszystkie',
        notificationCenterMarkAllRead: 'Oznacz wszystkie jako przeczytane',
        notificationCenterTrigger: (n, f) => `Powiadomienia, nieprzeczytane: ${f}`,
        notificationCenterRegion: (tab) => `${tab}: powiadomienia`,
      },
    })
    expect(screen.getByRole('button', { name: 'Powiadomienia, nieprzeczytane: 2' })).toBeTruthy()
    await user.click(bell())
    expect(screen.getByRole('tab', { name: 'Wszystkie' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Nieprzeczytane, 2' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Oznacz wszystkie jako przeczytane' })).toBeTruthy()
    expect(screen.getByRole('group', { name: 'Wszystkie: powiadomienia' })).toBeTruthy()
  })

  it('opens with Enter on the selected tab, moves between tabs with the arrows, and Escape returns to the bell', async () => {
    const { user } = renderWithSatin(<Center />)
    await user.tab()
    expect(document.activeElement).toBe(bell())
    await user.keyboard('{Enter}')
    const tab = screen.getByRole('tab', { name: 'All' })
    await waitFor(() => expect(document.activeElement).toBe(tab))
    expect(screen.getByRole('dialog', { name: 'Notifications' })).toBeTruthy()

    await user.keyboard('{ArrowRight}')
    const unread = screen.getByRole('tab', { name: 'Unread, 2' })
    expect(document.activeElement).toBe(unread)
    expect(unread.getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('group', { name: 'Unread notifications' })).toBeTruthy()
    expect(rowTitles()).toEqual(['Ana mentioned you', 'Agent drafted 3 emails'])

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(bell())
  })

  it('shows a tab of your own through its filter', async () => {
    const { user } = renderWithSatin(
      <Center defaultOpen tabs={['all', { value: 'mentions', label: 'Mentions', filter: (i) => i.type === 'mention' }]} />,
    )
    await user.click(screen.getByRole('tab', { name: 'Mentions' }))
    expect(rowTitles()).toEqual(['Ana mentioned you'])
    expect(screen.getByRole('group', { name: 'Mentions notifications' })).toBeTruthy()
  })

  it('has an empty state for each tab, and Load more under it when there is more', async () => {
    const { user, rerender } = renderWithSatin(<Center defaultOpen items={[]} tabs={['all', 'unread', { value: 'x', label: 'Mine', filter: () => false }]} />)
    expect(screen.getByText('No notifications yet')).toBeTruthy()
    await user.click(screen.getByRole('tab', { name: 'Unread' }))
    expect(screen.getByText("You're all caught up")).toBeTruthy()
    await user.click(screen.getByRole('tab', { name: 'Mine' }))
    expect(screen.getByText('Nothing here yet')).toBeTruthy()

    const onLoadMore = vi.fn()
    rerender(<Center defaultOpen items={[]} hasMore onLoadMore={onLoadMore} />)
    expect(screen.getByText('No notifications yet')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Load more' }))
    expect(onLoadMore).toHaveBeenCalledTimes(1)
  })

  it('marks a clicked row read and runs onItemClick (uncontrolled)', async () => {
    const onRead = vi.fn()
    const onItemClick = vi.fn()
    const { user } = renderWithSatin(<Center defaultOpen onRead={onRead} onItemClick={onItemClick} />)
    expect(screen.getAllByRole('img', { name: 'Unread' })).toHaveLength(2)
    await user.click(screen.getByRole('button', { name: 'Ana mentioned you' }))
    expect(onRead).toHaveBeenCalledWith('a')
    expect(onItemClick).toHaveBeenCalledWith('a', base[0], expect.objectContaining({ type: 'click' }))
    expect(screen.getAllByRole('img', { name: 'Unread' })).toHaveLength(1)
    expect(bell().getAttribute('aria-label')).toBe('Notifications, 1 unread')
    // A read row only runs onItemClick.
    await user.click(screen.getByRole('button', { name: 'Ana mentioned you' }))
    expect(onRead).toHaveBeenCalledTimes(1)
    expect(onItemClick).toHaveBeenCalledTimes(2)
  })

  it('marks a clicked row read with controlled items', async () => {
    function Controlled() {
      const [items, setItems] = React.useState(base)
      return <Center defaultOpen items={items} onRead={(id) => setItems((all) => all.map((i) => (i.id === id ? { ...i, read: true } : i)))} />
    }
    const { user } = renderWithSatin(<Controlled />)
    await user.click(screen.getByRole('button', { name: 'Agent drafted 3 emails' }))
    expect(screen.getAllByRole('img', { name: 'Unread' })).toHaveLength(1)
    expect(bell().getAttribute('aria-label')).toBe('Notifications, 1 unread')
  })

  it("marks read and archives from a row's menu", async () => {
    const onRead = vi.fn()
    const onArchive = vi.fn()
    const { user } = renderWithSatin(<Center defaultOpen onRead={onRead} onArchive={onArchive} />)
    const row = () => screen.getByRole('article', { name: 'Ana mentioned you' })
    await user.click(within(row()).getByRole('button', { name: 'More options' }))
    await user.click(screen.getByRole('menuitem', { name: 'Mark as read' }))
    expect(onRead).toHaveBeenCalledWith('a')

    await user.click(within(row()).getByRole('button', { name: 'More options' }))
    expect(screen.queryByRole('menuitem', { name: 'Mark as read' })).toBeNull()
    await user.click(screen.getByRole('menuitem', { name: 'Archive' }))
    expect(onArchive).toHaveBeenCalledWith('a')
    await waitFor(() => expect(screen.queryByRole('article', { name: 'Ana mentioned you' })).toBeNull())
    // Focus went to the next row, not the page.
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Agent drafted 3 emails' }))
  })

  it('marks all read and moves focus to the selected tab', async () => {
    const onReadAll = vi.fn()
    const onRead = vi.fn()
    const { user } = renderWithSatin(<Center defaultOpen onReadAll={onReadAll} onRead={onRead} />)
    await user.click(screen.getByRole('button', { name: 'Mark all as read' }))
    expect(onReadAll).toHaveBeenCalledTimes(1)
    expect(onRead).not.toHaveBeenCalled()
    expect(screen.queryAllByRole('img', { name: 'Unread' })).toHaveLength(0)
    expect(screen.queryByRole('button', { name: 'Mark all as read' })).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'All' }))
  })

  it('makes Mark all as read an icon button with more than two tabs', async () => {
    renderWithSatin(<Center defaultOpen tabs={['all', 'unread', { value: 'm', label: 'Mentions', filter: (i) => i.type === 'mention' }]} />)
    const button = screen.getByRole('button', { name: 'Mark all as read' })
    expect(button.textContent).toBe('')
  })

  it('archives with the close button, removes the row and focuses the next one', async () => {
    const onArchive = vi.fn()
    const { user } = renderWithSatin(<Center defaultOpen onArchive={onArchive} />)
    const row = screen.getByRole('article', { name: 'Ana mentioned you' })
    await user.click(within(row).getByRole('button', { name: 'Archive' }))
    expect(onArchive).toHaveBeenCalledWith('a')
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Agent drafted 3 emails' }))
    await waitFor(() => expect(rowTitles()).toEqual(['Agent drafted 3 emails', 'Export is ready']))
    expect(bell().getAttribute('aria-label')).toBe('Notifications, 1 unread')
  })

  it('leaves a pinch of dust on the body when a row is archived, hidden and gone after 800 ms', async () => {
    const onArchive = vi.fn()
    const { user, unmount } = renderWithSatin(<Center defaultOpen onArchive={onArchive} />)
    await user.click(within(screen.getByRole('article', { name: 'Ana mentioned you' })).getByRole('button', { name: 'Archive' }))
    expect(onArchive).toHaveBeenCalledWith('a')
    const layer = document.querySelector('[data-slot="notification-center-dust"]')!
    expect(layer.parentElement).toBe(document.body)
    expect(layer.getAttribute('aria-hidden')).toBe('true')
    expect(layer.querySelectorAll('span')).toHaveLength(26)
    // The row slides and fades where it was, then goes.
    expect(region().querySelector('[data-leaving]')!.textContent).toContain('Ana mentioned you')
    await waitFor(() => expect(rowTitles()).toEqual(['Agent drafted 3 emails', 'Export is ready']))
    await waitFor(() => expect(document.querySelector('[data-slot="notification-center-dust"]')).toBeNull(), { timeout: 1500 })

    // Taken away with the center too.
    await user.click(within(screen.getByRole('article', { name: 'Agent drafted 3 emails' })).getByRole('button', { name: 'Archive' }))
    expect(document.querySelector('[data-slot="notification-center-dust"]')).toBeTruthy()
    unmount()
    expect(document.querySelector('[data-slot="notification-center-dust"]')).toBeNull()
  })

  it('archives with no slide and no dust under reduced motion', async () => {
    setReducedMotion(true)
    const onArchive = vi.fn()
    const { user } = renderWithSatin(<Center defaultOpen onArchive={onArchive} />)
    await user.click(within(screen.getByRole('article', { name: 'Ana mentioned you' })).getByRole('button', { name: 'Archive' }))
    expect(onArchive).toHaveBeenCalledWith('a')
    expect(region().querySelector('[data-leaving]')).toBeNull()
    expect(rowTitles()).toEqual(['Agent drafted 3 emails', 'Export is ready'])
    expect(document.querySelector('[data-slot="notification-center-dust"]')).toBeNull()
  })

  it('focuses the row before, then the tab, when the last rows go', async () => {
    const { user } = renderWithSatin(<Center defaultOpen items={base.slice(0, 2)} />)
    await user.click(within(screen.getByRole('article', { name: 'Agent drafted 3 emails' })).getByRole('button', { name: 'Archive' }))
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Ana mentioned you' }))
    await waitFor(() => expect(rowTitles()).toEqual(['Ana mentioned you']))
    await user.click(within(screen.getByRole('article', { name: 'Ana mentioned you' })).getByRole('button', { name: 'Archive' }))
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: /^All/ }))
  })

  it('lets the items passed in win over its own read', async () => {
    const { user, rerender } = renderWithSatin(<Center defaultOpen />)
    await user.click(screen.getByRole('button', { name: 'Ana mentioned you' }))
    expect(screen.getAllByRole('img', { name: 'Unread' })).toHaveLength(1)
    // The app marks it read, then unread again: unread wins.
    const withRead = (read: boolean) => base.map((i) => (i.id === 'a' ? { ...i, read } : i))
    rerender(<Center defaultOpen items={withRead(true)} />)
    rerender(<Center defaultOpen items={withRead(false)} />)
    await waitFor(() => expect(screen.getAllByRole('img', { name: 'Unread' })).toHaveLength(2))
  })

  it('brings an archived row back when the app puts it back', async () => {
    const { user, rerender } = renderWithSatin(<Center defaultOpen />)
    await user.click(within(screen.getByRole('article', { name: 'Ana mentioned you' })).getByRole('button', { name: 'Archive' }))
    rerender(<Center defaultOpen items={base.slice(1)} />)
    await waitFor(() => expect(rowTitles()).toEqual(['Agent drafted 3 emails', 'Export is ready']))
    rerender(<Center defaultOpen items={base} />)
    await waitFor(() => expect(rowTitles()).toEqual(['Ana mentioned you', 'Agent drafted 3 emails', 'Export is ready']))
    // Put back is not new.
    expect(live().textContent).toBe('')
  })

  it('keeps a row read on the Unread tab until the tab changes', async () => {
    const { user } = renderWithSatin(<Center defaultOpen defaultTab="unread" />)
    await user.click(screen.getByRole('button', { name: 'Ana mentioned you' }))
    expect(rowTitles()).toEqual(['Ana mentioned you', 'Agent drafted 3 emails'])
    await user.click(screen.getByRole('tab', { name: /^All/ }))
    await user.click(screen.getByRole('tab', { name: /^Unread/ }))
    expect(rowTitles()).toEqual(['Agent drafted 3 emails'])
  })

  it('names each day list by its header, and each type list by its type', () => {
    const { rerender } = renderWithSatin(<Center defaultOpen />)
    const today = screen.getByRole('list', { name: 'Today' })
    expect(within(today).getAllByRole('listitem')).toHaveLength(2)
    expect(within(screen.getByRole('list', { name: 'Yesterday' })).getAllByRole('listitem')).toHaveLength(1)

    rerender(<Center defaultOpen groupBy="type" />)
    expect(screen.getByRole('list', { name: 'Mentions' })).toBeTruthy()
    expect(screen.getByRole('list', { name: 'Agent' })).toBeTruthy()
    expect(screen.getByRole('list', { name: 'System' })).toBeTruthy()

    // Not grouped: one list, named only by the box around it.
    rerender(<Center defaultOpen groupBy="none" />)
    const list = within(region()).getByRole('list')
    expect(list.hasAttribute('aria-label')).toBe(false)
    expect(within(list).getAllByRole('listitem')).toHaveLength(3)
  })

  it('marks the list busy while loading', () => {
    renderWithSatin(<Center defaultOpen loading />)
    expect(region().getAttribute('aria-busy')).toBe('true')
    expect(region().querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0)
    expect(screen.queryByRole('article')).toBeNull()
  })

  it('loads more, focuses the first new row and does not announce it', async () => {
    const older: NotificationCenterItem[] = [
      { id: 'd', title: 'Older one', at: daysAgo(3) },
      { id: 'e', title: 'Older two', at: daysAgo(4) },
    ]
    // The page arrives when the test says so, not on a timer: a timer short enough to keep the
    // test fast can fire before a slow runner gets from the click to the aria-busy check.
    let arrive = () => {}
    function Paged() {
      const [items, setItems] = React.useState(base)
      const [loadingMore, setLoadingMore] = React.useState(false)
      return (
        <Center
          defaultOpen
          items={items}
          hasMore={items.length < 5}
          loadingMore={loadingMore}
          onLoadMore={() => {
            setLoadingMore(true)
            arrive = () => {
              setItems((all) => [...all, ...older])
              setLoadingMore(false)
            }
          }}
        />
      )
    }
    const { user } = renderWithSatin(<Paged />)
    await user.click(screen.getByRole('button', { name: 'Load more' }))
    expect(region().getAttribute('aria-busy')).toBe('true')
    act(() => arrive())
    await waitFor(() => expect(rowTitles()).toHaveLength(5))
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Older one' }))
    expect(live().textContent).toBe('')
    expect(region().querySelector('[data-entering]')).toBeNull()
  })

  it.each([false, true])('announces a new item at the top, one by its title, several by count (reduced motion %s)', async (reduced) => {
    setReducedMotion(reduced)
    const { rerender } = renderWithSatin(<Center />)
    expect(live().textContent).toBe('')
    const one = { id: 'n1', title: 'Ben replied', at: minutesAgo(0) }
    rerender(<Center items={[one, ...base]} />)
    expect(live().textContent).toBe('New notification: Ben replied')
    expect(bell().getAttribute('aria-label')).toBe('Notifications, 3 unread')

    const two = [
      { id: 'n2', title: 'Cleo shared a file', at: new Date(Date.now() + 1000) },
      { id: 'n3', title: 'Dan joined', at: new Date(Date.now() + 2000) },
    ]
    rerender(<Center items={[...two, one, ...base]} />)
    expect(live().textContent).toBe('2 new notifications')
    await waitFor(() => expect(live().textContent).toBe(''), { timeout: 2000 })
  })

  it('fades a new row in, but not under reduced motion', async () => {
    const one = { id: 'n1', title: 'Ben replied', at: minutesAgo(0) }
    const { rerender } = renderWithSatin(<Center defaultOpen />)
    rerender(<Center defaultOpen items={[one, ...base]} />)
    expect(screen.getByRole('article', { name: 'Ben replied' }).closest('li')!.hasAttribute('data-entering')).toBe(true)
    await waitFor(() => expect(document.querySelector('[data-entering]')).toBeNull())

    setReducedMotion(true)
    const two = { id: 'n2', title: 'Cleo', at: new Date(Date.now() + 1000) }
    rerender(<Center defaultOpen items={[two, one, ...base]} />)
    expect(document.querySelector('[data-entering]')).toBeNull()
    expect(live().textContent).toBe('New notification: Cleo')
  })

  it('does not announce the first load', () => {
    const { rerender } = renderWithSatin(<Center loading items={[]} />)
    rerender(<Center items={base} />)
    expect(live().textContent).toBe('')
  })

  it('keeps a disabled bell shut', async () => {
    const onOpenChange = vi.fn()
    const { user } = renderWithSatin(<Center disabled onOpenChange={onOpenChange} />)
    expect(bell().disabled).toBe(true)
    await user.click(bell())
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('shows the panel in place with trigger={null}', () => {
    renderWithSatin(<Center trigger={null} />)
    expect(document.querySelector('[data-slot="notification-center-trigger"]')).toBeNull()
    const dialog = screen.getByRole('dialog', { name: 'Notifications' })
    expect(within(dialog).getByRole('tab', { name: /^All/ })).toBeTruthy()
    expect(within(dialog).queryByRole('button', { name: 'Close' })).toBeNull()
  })

  it('shows its title as the list\'s first row, hidden from screen readers, while the dialog keeps its name', async () => {
    const { user } = renderWithSatin(<Center />)
    await user.click(bell())
    const dialog = screen.getByRole('dialog', { name: 'Notifications' })
    const scroll = dialog.querySelector('[data-slot="notification-center-scroll"]')!
    const titleRow = scroll.firstElementChild!
    expect(titleRow.getAttribute('data-slot')).toBe('notification-center-title')
    expect(titleRow.getAttribute('aria-hidden')).toBe('true')
    expect(titleRow.textContent).toBe('Notifications3')
    // Then Mark all as read, still first in the tab order, then the tabs and the rows, all in the one box.
    expect(titleRow.nextElementSibling!.getAttribute('data-slot')).toBe('notification-center-mark-all-bar')
    expect(within(scroll as HTMLElement).getByRole('tablist')).toBeTruthy()
    expect(scroll.contains(region())).toBe(true)
  })

  it('runs the Popover\'s list down to its foot: no padding under it, its own header for screen readers only', async () => {
    const { user } = renderWithSatin(<Center />)
    await user.click(bell())
    const dialog = screen.getByRole('dialog', { name: 'Notifications' })
    expect(dialog.className).toContain('pb-0')
    expect(dialog.className).not.toContain('pb-2.5')
    expect(dialog.className).toContain('[&>[data-slot=popover-header]]:sr-only')
    expect(dialog.className).toContain('[&>[data-slot=popover-body]]:p-0')
  })

  it('marks the box scrolled and the tab row stuck as it scrolls, and goes back to the rows\' top on a new tab', async () => {
    const { user } = renderWithSatin(<Center />)
    await user.click(bell())
    const scroll = document.querySelector<HTMLElement>('[data-slot="notification-center-scroll"]')!
    expect(scroll.hasAttribute('data-scrolled')).toBe(false)
    // jsdom lays nothing out: the title row is 0 high, so any scroll is past it.
    act(() => {
      scroll.scrollTop = 40
      scroll.dispatchEvent(new Event('scroll'))
    })
    expect(scroll.hasAttribute('data-scrolled')).toBe(true)
    expect(scroll.hasAttribute('data-stuck')).toBe(true)
    await user.click(screen.getByRole('tab', { name: /^Unread/ }))
    expect(scroll.scrollTop).toBe(0)
    expect(scroll.hasAttribute('data-scrolled')).toBe(false)
  })

  it('takes a trigger of your own', async () => {
    const { user } = renderWithSatin(<Center trigger={<button type="button">Inbox</button>} />)
    await user.click(screen.getByRole('button', { name: 'Inbox' }))
    expect(screen.getByRole('dialog', { name: 'Notifications' })).toBeTruthy()
  })

  it('opens a bottom sheet that traps focus and returns it to the bell', async () => {
    const { user } = renderWithSatin(<Center shell="sheet" />)
    await user.click(bell())
    const sheet = await screen.findByRole('dialog', { name: 'Notifications' })
    expect(sheet.getAttribute('data-slot')).toBe('sheet')
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('tab', { name: /^All/ })))
    for (let i = 0; i < 12; i++) {
      await user.tab()
      expect(sheet.contains(document.activeElement)).toBe(true)
    }
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(bell())
  })

  it('stays a popover without matchMedia', async () => {
    const saved = window.matchMedia
    // @ts-expect-error a browser without it
    delete window.matchMedia
    try {
      const { user } = renderWithSatin(<NotificationCenter items={base} />)
      await user.click(bell())
      expect(screen.getByRole('dialog', { name: 'Notifications' }).getAttribute('data-slot')).toBe('popover')
    } finally {
      window.matchMedia = saved
    }
  })

  it('opens the sheet on a narrow screen under auto', async () => {
    // The test matchMedia answers no to min-width, as a phone would.
    const { user } = renderWithSatin(<NotificationCenter items={base} />)
    await user.click(bell())
    expect((await screen.findByRole('dialog', { name: 'Notifications' })).getAttribute('data-slot')).toBe('sheet')
  })

  it('lets the row fade out where it was when the app takes it away at once, and Undo bring it back', async () => {
    function Controlled() {
      const [items, setItems] = React.useState(base)
      return (
        <>
          <button type="button" onClick={() => setItems(base)}>
            Undo
          </button>
          <Center defaultOpen items={items} onArchive={(id) => setItems((all) => all.filter((i) => i.id !== id))} />
        </>
      )
    }
    const { user } = renderWithSatin(<Controlled />)
    await user.click(within(screen.getByRole('article', { name: 'Agent drafted 3 emails' })).getByRole('button', { name: 'Archive' }))
    // Gone from items, still shown in its place, fading.
    const leaving = region().querySelector('[data-leaving]')!
    expect(leaving.textContent).toContain('Agent drafted 3 emails')
    expect(rowTitles()).toEqual(['Ana mentioned you', 'Agent drafted 3 emails', 'Export is ready'])
    expect(bell().getAttribute('aria-label')).toBe('Notifications, 1 unread')
    await waitFor(() => expect(rowTitles()).toEqual(['Ana mentioned you', 'Export is ready']))
    // As a toast's Undo would, without a press outside closing the popover.
    act(() => screen.getByRole('button', { name: 'Undo', hidden: true }).click())
    expect(rowTitles()).toEqual(['Ana mentioned you', 'Agent drafted 3 emails', 'Export is ready'])
    expect(region().querySelector('[data-leaving]')).toBeNull()
  })

  it('brings back a row archived under reduced motion when the app puts it back', async () => {
    setReducedMotion(true)
    function Controlled() {
      const [items, setItems] = React.useState(base)
      return (
        <>
          <button type="button" onClick={() => setItems(base)}>
            Undo
          </button>
          <Center defaultOpen items={items} onArchive={(id) => setItems((all) => all.filter((i) => i.id !== id))} />
        </>
      )
    }
    const { user } = renderWithSatin(<Controlled />)
    await user.click(within(screen.getByRole('article', { name: 'Ana mentioned you' })).getByRole('button', { name: 'Archive' }))
    expect(rowTitles()).toEqual(['Agent drafted 3 emails', 'Export is ready'])
    // As a toast's Undo would, without a press outside closing the popover.
    act(() => screen.getByRole('button', { name: 'Undo', hidden: true }).click())
    expect(rowTitles()).toEqual(['Ana mentioned you', 'Agent drafted 3 emails', 'Export is ready'])
  })

  it('passes the click to onItemClick, so a link can be routed by the app', async () => {
    const onItemClick = vi.fn((_id: string, _item: NotificationCenterItem, event: React.MouseEvent<HTMLElement>) => event.preventDefault())
    const linked = base.map((i) => ({ ...i, href: `#/inbox/${i.id}` }))
    const { user } = renderWithSatin(<Center defaultOpen items={linked} onItemClick={onItemClick} />)
    const before = window.location.hash
    await user.click(screen.getByRole('link', { name: 'Ana mentioned you' }))
    expect(onItemClick).toHaveBeenCalledTimes(1)
    expect(onItemClick.mock.calls[0][2].defaultPrevented).toBe(true)
    expect(window.location.hash).toBe(before)
  })

  it('names the Unread tab with its count once, and archives with a close button named Archive', () => {
    renderWithSatin(<Center defaultOpen />)
    const tab = screen.getByRole('tab', { name: 'Unread, 2' })
    // The badge shows the count; the name has it once.
    expect(tab.textContent).toBe('Unread2')
    expect(tab.getAttribute('aria-label')).toBe('Unread, 2')
    expect(screen.getAllByRole('button', { name: 'Archive' })).toHaveLength(3)
    expect(screen.queryByRole('button', { name: 'Dismiss' })).toBeNull()
  })

  it('describes each row\'s More options by its title', () => {
    renderWithSatin(<Center defaultOpen />)
    const row = screen.getByRole('article', { name: 'Ana mentioned you' })
    const more = within(row).getByRole('button', { name: 'More options' })
    expect(document.getElementById(more.getAttribute('aria-describedby')!)!.textContent).toBe('Ana mentioned you')
  })

  it('names the list of a tab whose label is not text "Notifications"', () => {
    renderWithSatin(<Center defaultOpen defaultTab="m" tabs={['all', { value: 'm', label: <b>Mentions</b>, filter: (i) => i.type === 'mention' }]} />)
    expect(screen.getByRole('group', { name: 'Notifications' })).toBeTruthy()
  })

  it('does not trap focus in the popover: Tab goes on past the panel, Shift+Tab back to the bell', async () => {
    const { user } = renderWithSatin(
      <>
        <Center />
        <button type="button">After</button>
      </>,
    )
    await user.click(bell())
    const dialog = await screen.findByRole('dialog', { name: 'Notifications' })
    // Mark all as read is the panel's first stop: Shift+Tab from it goes back to the bell.
    screen.getByRole('button', { name: 'Mark all as read' }).focus()
    await user.tab({ shift: true })
    expect(document.activeElement).toBe(bell())
    // There is no close button: Tab from its last control leaves the panel, which closes.
    expect(within(dialog).queryByRole('button', { name: 'Close' })).toBeNull()
    const buttons = within(dialog).getAllByRole('button')
    buttons[buttons.length - 1].focus()
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'After' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('never leaves focus on the tab list itself', async () => {
    renderWithSatin(<Center defaultOpen />)
    act(() => screen.getByRole('tablist').focus())
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: /^All/ }))
  })

  it('reads out new items from inside the open Sheet, and from beside the bell otherwise', async () => {
    const { user, rerender } = renderWithSatin(<Center shell="sheet" />)
    expect(document.querySelectorAll('[data-slot="notification-center-live"]')).toHaveLength(1)
    await user.click(bell())
    const sheet = await screen.findByRole('dialog', { name: 'Notifications' })
    const regions = document.querySelectorAll('[data-slot="notification-center-live"]')
    expect(regions).toHaveLength(1)
    expect(sheet.contains(regions[0])).toBe(true)
    rerender(<Center shell="sheet" items={[{ id: 'n1', title: 'Ben replied', at: minutesAgo(0) }, ...base]} />)
    expect(sheet.querySelector('[data-slot="notification-center-live"]')!.textContent).toBe('New notification: Ben replied')
  })

  it('counts an item as recent as the newest seen as new, and skips a time it cannot read', () => {
    const at = minutesAgo(1)
    const first = [{ id: 'x', title: 'X', at }, { id: 'bad', title: 'Bad', at: 'not a date' }]
    const { rerender } = renderWithSatin(<Center items={first} />)
    rerender(<Center items={[{ id: 'y', title: 'Same time', at }, ...first]} />)
    expect(live().textContent).toBe('New notification: Same time')
  })

  it('keeps focus on Load more when the page brings nothing new, and goes past the rows there were otherwise', async () => {
    function Paged({ page }: { page: NotificationCenterItem[] }) {
      const [items, setItems] = React.useState(base)
      const [loadingMore, setLoadingMore] = React.useState(false)
      return (
        <Center
          defaultOpen
          items={items}
          hasMore
          loadingMore={loadingMore}
          onLoadMore={() => {
            setLoadingMore(true)
            setTimeout(() => {
              setItems((all) => [...all, ...page])
              setLoadingMore(false)
            }, 10)
          }}
        />
      )
    }
    const { user, unmount } = renderWithSatin(<Paged page={[]} />)
    await user.click(screen.getByRole('button', { name: 'Load more' }))
    await waitFor(() => expect(region().getAttribute('aria-busy')).toBeNull())
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Load more' }))
    unmount()

    const page = [
      { id: 'p1', title: 'Older one', at: daysAgo(3) },
      { id: 'p2', title: 'Older two', at: daysAgo(4) },
    ]
    const second = renderWithSatin(<Paged page={page} />)
    await second.user.click(screen.getByRole('button', { name: 'Load more' }))
    await waitFor(() => expect(rowTitles()).toHaveLength(5))
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Older one' }))
  })

  it('works as a list on its own, with rows composed by hand', async () => {
    const onRead = vi.fn()
    const { user } = renderWithSatin(
      <>
        <NotificationCenterList items={base} onRead={onRead} />
        <ul role="list" aria-label="Pinned">
          <NotificationCenterItem item={base[1]} onRead={onRead} />
        </ul>
      </>,
    )
    expect(screen.getByRole('tab', { name: /^All/ })).toBeTruthy()
    await user.click(within(screen.getByRole('list', { name: 'Pinned' })).getByRole('button', { name: 'Agent drafted 3 emails' }))
    expect(onRead).toHaveBeenCalledWith('b')
  })

  it.each(['light', 'dark'] as const)('has no axe violations with the panel open in %s', async (theme) => {
    const { user } = renderWithSatin(<Center />, { theme })
    await user.click(bell())
    await screen.findByRole('dialog')
    await expectNoAxeViolations()
    await act(async () => {})
  })
})
