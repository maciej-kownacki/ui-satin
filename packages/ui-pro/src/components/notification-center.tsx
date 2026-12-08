'use client'

import * as React from 'react'
import { Bell, Check, DoubleCheck, MoreHoriz } from 'iconoir-react'
import { Badge } from '@uisatin/ui/badge'
import { Button, type ButtonProps } from '@uisatin/ui/button'
import { DropdownMenu, DropdownMenuItem } from '@uisatin/ui/dropdown'
import { EmptyState } from '@uisatin/ui/empty-state'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'
import { Notification } from '@uisatin/ui/notification'
import { Popover, PopoverPanel } from '@uisatin/ui/popover'
import { RelativeTime, dayName, useRelativeClock } from '@uisatin/ui/relative-time'
import { Sheet } from '@uisatin/ui/sheet'
import { Skeleton } from '@uisatin/ui/skeleton'
import { Spinner } from '@uisatin/ui/spinner'
import { Tabs, TabsContent } from '@uisatin/ui/tabs'
import { Tooltip } from '@uisatin/ui/tooltip'

/**
 * NotificationCenter: the bell in an app's header and the panel it opens, with every
 * notification the app has for the person, in tabs (All, Unread, or your own filters), grouped
 * by day or by type.
 *
 * - The bell (`NotificationCenterTrigger`): a tertiary icon button with a Tooltip and a small
 *   rounded Badge on its corner with the unread count ("99+" past 99). Its name says the count
 *   ("Notifications, 3 unread"); the badge is hidden from screen readers. Pass your own
 *   `trigger`, or `null` to show the panel in place, without one.
 * - The panel: a Popover (380 wide, a fixed-height list that runs to its foot, so switching tabs
 *   doesn't resize it) on screens 640px and wider, a bottom Sheet below that (`shell` forces one). Server render and
 *   first paint are the Popover; the Sheet takes over in an effect. One open state for both.
 * - Pill tabs (24px) over the list, and a muted "Mark all as read" at the end of their row while
 *   anything is unread (an icon button with a Tooltip when there are more than two tabs). It comes
 *   first in the tab order, before the tabs. The title, the tabs and the rows scroll in one box:
 *   scrolled, the title goes up and fades out and the tab row (with Mark all as read) sticks to
 *   the top. The title you see is hidden from screen readers; Popover's own header, kept for
 *   them alone, names the panel "Notifications". In the Sheet its own header stays put.
 * - Rows: Notification `variant="plain"` with the unread dot, a RelativeTime (with the date when
 *   not grouped by day), the item's link, a `⋯` menu (Mark as read, Archive) and the close
 *   button, which archives. Clicking a row marks it read and runs `onItemClick`; a link then
 *   follows `href`.
 * - Groups: a small header over each, naming its list ("Today", "Yesterday", "Monday, November
 *   30"; or Mentions, Agent, System by `type`).
 * - States: Skeleton rows while `loading` (`aria-busy` on the list), an empty state per tab, a
 *   "Load more" button for `hasMore` (`onLoadMore`) that shows a Spinner while `loadingMore`.
 *
 * Read and archive work on their own: a row marked read or archived here stays so until the
 * `items` you pass say otherwise (your update wins; you can't turn down a read). Call `onRead`,
 * `onReadAll` and `onArchive` to keep your store in step. The unread count covers loaded items
 * only.
 *
 * New items (an id it hasn't seen, newer than the newest it has) fade in at the top and are
 * read out politely from a live region next to the bell, so they're heard with the panel closed;
 * the first load, load more and an item put back (Undo) aren't. An archived row slides 24px
 * toward the end of the line and fades out where it was before it goes, also when `onArchive`
 * takes it out of `items` at once, and a pinch of dust lifts off it and settles away (a layer on
 * `document.body`, hidden from screen readers, gone after 800 ms). Under reduced motion nothing
 * fades, slides or scatters; the list still updates and announces.
 *
 * Layout: the title, the tabs and the group headers share one 12px inset, the rows' own; the tab
 * row's rule and the rows run edge to edge of the Popover or the Sheet.
 *
 * Focus: opening moves it to the selected tab; Escape closes and returns it to the bell. The
 * Popover doesn't trap it: Tab past the panel goes on to what follows the bell (and closes it),
 * Shift+Tab before it back to the bell; the Sheet, being modal, does. After Mark all as read it
 * goes to the selected tab, after Archive to the next row (else the one before, else the tab),
 * after Load more to the first new row after the ones there were (none: it stays on Load more).
 * On the Unread tab a row you mark read stays (its dot fades) until you change tabs or open the
 * panel again.
 *
 * Other props, `ref` included, go to the root `div` around the bell and the live region.
 */

/** The words the Notification center says on its own. They join SatinLabels, so the app translates them there. */
export const notificationCenterLabels = {
  /** The "all" tab. */
  notificationCenterAll: 'All',
  /** The button at the end of the tabs' row. */
  notificationCenterMarkAllRead: 'Mark all as read',
  /** The row menu's items. */
  notificationCenterMarkRead: 'Mark as read',
  notificationCenterArchive: 'Archive',
  /** The button at the foot of the list. */
  notificationCenterLoadMore: 'Load more',
  /** The bell's name. `formatted` is the count written in `dateLocale`. */
  notificationCenterTrigger: (unread: number, formatted: string) => (unread ? `Notifications, ${formatted} unread` : 'Notifications, no unread'),
  /** The count on the bell and on the Unread tab. */
  notificationCenterCount: (count: number, formatted: string) => (count > 99 ? '99+' : formatted),
  /** The Unread tab's name while anything is unread, from its label (`unread`): "Unread, 4". */
  notificationCenterUnreadTab: (tab: string, count: number, formatted: string) => `${tab}, ${formatted}`,
  /** The scrolling list's name, from its tab's: "All notifications". */
  notificationCenterRegion: (tab: string) => `${tab} notifications`,
  /** A group's header under `groupBy="type"`. */
  notificationCenterType: (type: string) =>
    type === 'mention' ? 'Mentions' : type === 'agent' ? 'Agent' : type === 'system' ? 'System' : type,
  /** The All tab with nothing in it. */
  notificationCenterEmptyAll: 'No notifications yet',
  notificationCenterEmptyAllDescription: 'When something needs you, it shows up here.',
  /** The Unread tab with nothing in it. */
  notificationCenterEmptyUnread: "You're all caught up",
  notificationCenterEmptyUnreadDescription: 'Nothing unread right now.',
  /** A tab of your own with nothing in it. */
  notificationCenterEmptyTab: 'Nothing here yet',
  /** Read out when one new notification comes in, with its title. */
  notificationCenterNewOne: (title: string) => `New notification: ${title}`,
  /** Read out when several come in at once, or one whose title isn't text. */
  notificationCenterNewCount: (count: number, formatted: string) =>
    count === 1 ? 'New notification' : `${formatted} new notifications`,
}

type NotificationCenterLabels = typeof notificationCenterLabels
declare module '@uisatin/ui/labels' {
  interface SatinLabelSet extends NotificationCenterLabels {}
}

const useLabels = () => {
  const labels = useSatinLabels()
  return React.useMemo(() => ({ ...notificationCenterLabels, ...labels }), [labels])
}
type Labels = ReturnType<typeof useLabels>

const formatNumber = (locale: string, n: number) => new Intl.NumberFormat(locale).format(n)

/** --duration-base, ms: a new row's fade in and an archived row's fade out. */
const BASE_MS = 200
/** Archive's dust: how many specks, and how long their layer stays (the longest speck is 660 ms). */
const DUST_SPECKS = 26
const DUST_MS = 800
/** How long an announcement stays in the live region before it's cleared. */
const ANNOUNCE_MS = 1000
/** Tailwind's sm: the Popover from here up, the bottom Sheet below. */
const WIDE = '(min-width: 640px)'

const REDUCED = '(prefers-reduced-motion: reduce)'
const subscribeMotion = (onChange: () => void) => {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {}
  const list = window.matchMedia(REDUCED)
  list.addEventListener('change', onChange)
  return () => list.removeEventListener('change', onChange)
}
const useReducedMotion = () =>
  React.useSyncExternalStore(
    subscribeMotion,
    () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(REDUCED).matches,
    () => false,
  )

function useControllable<T>(value: T | undefined, defaultValue: T, onChange?: (value: T) => void) {
  const [inner, setInner] = React.useState(defaultValue)
  const controlled = value !== undefined
  const onChangeRef = React.useRef(onChange)
  onChangeRef.current = onChange
  const set = React.useCallback(
    (next: T) => {
      if (!controlled) setInner(next)
      onChangeRef.current?.(next)
    },
    [controlled],
  )
  return [controlled ? (value as T) : inner, set] as const
}

/* ---------- types ---------- */

/** One notification, as the app keeps it. */
export interface NotificationCenterItem {
  id: string
  title: React.ReactNode
  /** Under the title, muted, cut to one line in the center (screen readers still hear all of it). */
  description?: React.ReactNode
  /** The picture on the left, 32px in the center: an Avatar at size 32, an app icon. */
  media?: React.ReactNode
  /** After the title. A string becomes a small rounded neutral Badge. */
  badge?: React.ReactNode
  /** When it happened. Grouping and the row's <time> are derived from this. */
  at: Date | string
  /** Default false. */
  read?: boolean
  /** Makes the row a link to it. */
  href?: string
  /** Used by groupBy "type" and by custom tab filters. Default 'system'. */
  type?: 'mention' | 'agent' | 'system' | (string & {})
}

/**
 * A tab: `'all'`, `'unread'`, or your own, with a label and the items it shows. A filter gets each
 * item with `read` as the center shows it (marked read here counts) and `type` filled in. A
 * `label` that isn't a string names the tab's list "Notifications" (`notifications` in
 * SatinLabels); the tab panel around it is still named by the tab.
 */
export type NotificationCenterTabConfig =
  | 'all'
  | 'unread'
  | { value: string; label: React.ReactNode; filter: (item: NotificationCenterItem) => boolean }

export interface NotificationCenterListProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  /**
   * The notifications, newest first. An item that turns up later with an id not seen before and
   * an `at` at least as recent as the newest seen is new: it fades in and is read out. Pass
   * `loading` while the first fetch runs, or the first batch counts as new.
   */
  items: NotificationCenterItem[]
  /** A row was marked read: clicked, or Mark as read in its menu. */
  onRead?: (id: string) => void
  /** Mark all as read was pressed. Only this runs, not `onRead` for each. */
  onReadAll?: () => void
  /**
   * A row was archived: its close button, or Archive in its menu. Runs at once; take the item out
   * of `items` here. The row fades out where it was either way.
   */
  onArchive?: (id: string) => void
  /**
   * A row was clicked (after it's marked read), with the click: with `href` the link is followed
   * afterwards, unless you call `event.preventDefault()` (to route it yourself).
   */
  onItemClick?: (id: string, item: NotificationCenterItem, event: React.MouseEvent<HTMLElement>) => void
  /** The tabs, in order. Default `['all', 'unread']`. */
  tabs?: NotificationCenterTabConfig[]
  /** The selected tab's value (controlled). */
  tab?: string
  /** The tab selected first (uncontrolled). Default the first tab. */
  defaultTab?: string
  onTabChange?: (tab: string) => void
  /** Headers over the rows: by day (default), by `type`, or none. Past today, ungrouped rows show the date. */
  groupBy?: 'day' | 'type' | 'none'
  /**
   * The first fetch: Skeleton rows and `aria-busy`. Pass it from the start until the first items
   * are in: the list there is when it turns false is what later items are compared with, so a
   * first batch that arrives without it is announced as new.
   */
  loading?: boolean
  /** A further page is on its way: the Load more button spins. Items that come in now aren't announced. */
  loadingMore?: boolean
  /** Shows Load more at the foot of the list. */
  hasMore?: boolean
  /** Load more was pressed. Append the older items to `items`. */
  onLoadMore?: () => void
  /** Portal target for the rows' menus. Defaults to `document.body`. */
  container?: HTMLElement | null
  className?: string
}

export interface NotificationCenterProps extends NotificationCenterListProps {
  /** Open (controlled). */
  open?: boolean
  /** Open at first (uncontrolled). */
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /**
   * What opens the panel, rendered with `asChild` (pass a Button that takes a ref). Left out, the
   * bell: a `NotificationCenterTrigger` with the unread count. `null` shows the panel in place,
   * with no trigger, no popover and no close button.
   */
  trigger?: React.ReactNode
  /** The bell can't be pressed and the panel doesn't open. */
  disabled?: boolean
  /** `auto` (default): a Popover from 640px up, a bottom Sheet below. Force one with `popover` or `sheet`. */
  shell?: 'auto' | 'popover' | 'sheet'
  /** Portal target for the panel and the rows' menus. Defaults to `document.body`. */
  container?: HTMLElement | null
  ref?: React.Ref<HTMLDivElement>
}

/** What the state needs from the props. */
type CenterOptions = Pick<
  NotificationCenterListProps,
  | 'items'
  | 'onRead'
  | 'onReadAll'
  | 'onArchive'
  | 'onItemClick'
  | 'tabs'
  | 'tab'
  | 'defaultTab'
  | 'onTabChange'
  | 'groupBy'
  | 'loading'
  | 'loadingMore'
  | 'hasMore'
  | 'onLoadMore'
  | 'container'
>

/* ---------- state ---------- */

type Tab = { value: string; name: string; label: React.ReactNode; filter: (item: NotificationCenterItem) => boolean }

type Center = {
  labels: Labels
  /** Items not archived, leaving ones included, as given. */
  items: NotificationCenterItem[]
  isRead: (item: NotificationCenterItem) => boolean
  leaving: ReadonlySet<string>
  entering: ReadonlySet<string>
  unread: number
  markRead: (id: string) => void
  markAllRead: () => void
  /** Archives the row; `row` is its element, for the dust it leaves. */
  archive: (id: string, row?: HTMLElement | null) => void
  click: (item: NotificationCenterItem, event: React.MouseEvent<HTMLElement>) => void
  tabs: Tab[]
  tab: string
  setTab: (tab: string) => void
  groupBy: 'day' | 'type' | 'none'
  loading: boolean
  loadingMore: boolean
  hasMore: boolean
  onLoadMore?: () => void
  announcement: string
  container?: HTMLElement | null
}

const CenterContext = React.createContext<Center | null>(null)

const timeOf = (item: NotificationCenterItem) => new Date(item.at).getTime()

type Leaving = { item: NotificationCenterItem; index: number; removed: boolean }

function useCenter({
  items,
  onRead,
  onReadAll,
  onArchive,
  onItemClick,
  tabs: tabsProp,
  tab: tabProp,
  defaultTab,
  onTabChange,
  groupBy = 'day',
  loading = false,
  loadingMore = false,
  hasMore = false,
  onLoadMore,
  container,
}: CenterOptions): Center {
  const labels = useLabels()
  const reduced = useReducedMotion()

  // Read here: the item's `read` when it was marked, so the app's next change to it wins.
  const [reads, setReads] = React.useState<ReadonlyMap<string, boolean>>(() => new Map())
  const [archived, setArchived] = React.useState<ReadonlySet<string>>(() => new Set())
  // An archived row fading out: the item as it was and its place, so it can finish fading where
  // it was even when the app takes it out of `items` at once. `removed`: the app has done so.
  const [leavingItems, setLeavingItems] = React.useState<ReadonlyMap<string, Leaving>>(() => new Map())
  const itemsRef = React.useRef(items)
  itemsRef.current = items
  const leavingRef = React.useRef(leavingItems)
  leavingRef.current = leavingItems
  const [entering, setEntering] = React.useState<ReadonlySet<string>>(() => new Set())
  const [announcement, setAnnouncement] = React.useState('')

  const timers = React.useRef(new Set<ReturnType<typeof setTimeout>>())
  const later = React.useCallback((run: () => void, ms: number) => {
    const t = setTimeout(() => {
      timers.current.delete(t)
      run()
    }, ms)
    timers.current.add(t)
    return t
  }, [])
  React.useEffect(() => {
    const all = timers.current
    return () => all.forEach(clearTimeout)
  }, [])

  // Archive's dust, after the sature prototype: specks inside the row's box that drift toward the
  // end of the line, rise a little and fade (styles/components/notification-center.css). On
  // document.body, fixed, so no panel clips it and a Popover in a `container` or the modal Sheet
  // place it the same; hidden from screen readers. Removed after DUST_MS, or with the center.
  const dustLayers = React.useRef(new Set<HTMLElement>())
  React.useEffect(() => {
    const all = dustLayers.current
    return () => {
      for (const layer of all) layer.remove()
      all.clear()
    }
  }, [])
  const dust = (row: HTMLElement) => {
    const doc = row.ownerDocument
    const box = row.getBoundingClientRect()
    const dir = getComputedStyle(row).direction === 'rtl' ? -1 : 1
    const layer = doc.createElement('div')
    layer.setAttribute('data-slot', 'notification-center-dust')
    layer.setAttribute('aria-hidden', 'true')
    for (let i = 0; i < DUST_SPECKS; i++) {
      const speck = doc.createElement('span')
      const size = 1.5 + Math.random() * 2.5
      const set = (name: string, value: string) => speck.style.setProperty(name, value)
      set('left', `${box.left + Math.random() * box.width}px`)
      set('top', `${box.top + Math.random() * box.height}px`)
      set('width', `${size}px`)
      set('height', `${size}px`)
      set('--satin-notification-center-dust-opacity', String(0.25 + Math.random() * 0.45))
      set('--satin-notification-center-dust-x', `${dir * 30 + (Math.random() - 0.5) * 36}px`)
      set('--satin-notification-center-dust-y', `${-10 - Math.random() * 22}px`)
      set('--satin-notification-center-dust-duration', `${Math.round(350 + Math.random() * 250)}ms`)
      set('--satin-notification-center-dust-delay', `${Math.round(Math.random() * 60)}ms`)
      layer.appendChild(speck)
    }
    doc.body.appendChild(layer)
    dustLayers.current.add(layer)
    later(() => {
      layer.remove()
      dustLayers.current.delete(layer)
    }, DUST_MS)
  }

  // Forget what the app has changed or taken away; an id put back comes back.
  React.useEffect(() => {
    const byId = new Map(items.map((i) => [i.id, i]))
    setReads((m) => {
      const stale = [...m].filter(([id, was]) => !byId.has(id) || !!byId.get(id)!.read !== was)
      if (!stale.length) return m
      const next = new Map(m)
      for (const [id] of stale) next.delete(id)
      return next
    })
    setArchived((s) => ([...s].some((id) => !byId.has(id)) ? new Set([...s].filter((id) => byId.has(id))) : s))
    // A leaving row the app took away stays until its fade ends; put back (Undo), it stops leaving.
    setLeavingItems((m) => {
      let next: Map<string, Leaving> | null = null
      for (const [id, entry] of m) {
        const present = byId.has(id)
        if (present === !entry.removed) continue
        next ??= new Map(m)
        if (present) next.delete(id)
        else next.set(id, { ...entry, removed: true })
      }
      return next ?? m
    })
  }, [items])

  const isRead = React.useCallback((item: NotificationCenterItem) => !!item.read || reads.get(item.id) === !!item.read, [reads])

  const visible = React.useMemo(() => {
    const list = items.filter((i) => !archived.has(i.id))
    for (const [id, entry] of [...leavingItems].sort((a, b) => a[1].index - b[1].index))
      if (!list.some((i) => i.id === id)) list.splice(Math.min(entry.index, list.length), 0, entry.item)
    return list
  }, [items, archived, leavingItems])
  const leaving = React.useMemo(() => new Set(leavingItems.keys()), [leavingItems])
  const unread = visible.filter((i) => !leaving.has(i.id) && !isRead(i)).length

  const markRead = (id: string) => {
    const item = items.find((i) => i.id === id)
    if (!item || isRead(item)) return
    setReads((m) => new Map(m).set(id, !!item.read))
    onRead?.(id)
  }
  const markAllRead = () => {
    setReads((m) => {
      const next = new Map(m)
      for (const i of visible) if (!isRead(i)) next.set(i.id, !!i.read)
      return next
    })
    onReadAll?.()
  }
  const archive = (id: string, row?: HTMLElement | null) => {
    const index = visible.findIndex((i) => i.id === id)
    const item = visible[index]
    if (!item || leaving.has(id)) return
    onArchive?.(id)
    // Hidden here too, for an app that keeps it in `items`; pruned once the app takes it away,
    // so an id put back (Undo) shows again.
    if (reduced) {
      setArchived((s) => new Set(s).add(id))
      return
    }
    setLeavingItems((m) => new Map(m).set(id, { item: { ...item, read: isRead(item) }, index, removed: false }))
    if (row) dust(row)
    later(() => {
      // Put back during the fade: nothing left to do.
      if (!leavingRef.current.has(id)) return
      setLeavingItems((m) => {
        const next = new Map(m)
        next.delete(id)
        return next
      })
      if (itemsRef.current.some((i) => i.id === id)) setArchived((s) => new Set(s).add(id))
    }, BASE_MS)
  }
  const click = (item: NotificationCenterItem, event: React.MouseEvent<HTMLElement>) => {
    markRead(item.id)
    onItemClick?.(item.id, item, event)
  }

  // New: an id never seen, newer than the newest seen. The baseline is the first list after
  // `loading`; nothing that comes in while `loadingMore` counts.
  const seen = React.useRef<Set<string> | null>(null)
  const newest = React.useRef(-Infinity)
  const announceTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  React.useLayoutEffect(() => {
    if (loading) return
    if (!seen.current) {
      seen.current = new Set(items.map((i) => i.id))
      newest.current = Math.max(-Infinity, ...items.map(timeOf).filter((t) => !Number.isNaN(t)))
      return
    }
    const fresh = items.filter((i) => !seen.current!.has(i.id))
    if (!fresh.length) return
    const before = newest.current
    for (const i of fresh) {
      seen.current.add(i.id)
      const t = timeOf(i)
      if (!Number.isNaN(t)) newest.current = Math.max(newest.current, t)
    }
    if (loadingMore) return
    // As recent as the newest seen counts: the seen set already keeps out anything put back.
    const arrived = fresh.filter((i) => timeOf(i) >= before)
    if (!arrived.length) return
    const text =
      arrived.length === 1 && typeof arrived[0].title === 'string'
        ? labels.notificationCenterNewOne(arrived[0].title)
        : labels.notificationCenterNewCount(arrived.length, formatNumber(labels.dateLocale, arrived.length))
    setAnnouncement(text)
    clearTimeout(announceTimer.current)
    announceTimer.current = setTimeout(() => setAnnouncement(''), ANNOUNCE_MS)
    if (reduced) return
    const ids = arrived.map((i) => i.id)
    setEntering((s) => new Set([...s, ...ids]))
    // Cleared by time, not by mount, so switching tabs or reopening doesn't play it again.
    later(() => setEntering((s) => new Set([...s].filter((id) => !ids.includes(id)))), BASE_MS)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, loading, loadingMore])
  React.useEffect(() => () => clearTimeout(announceTimer.current), [])

  const tabs: Tab[] = (tabsProp ?? ['all', 'unread']).map((t) =>
    t === 'all'
      ? { value: 'all', name: labels.notificationCenterAll, label: labels.notificationCenterAll, filter: () => true }
      : t === 'unread'
        ? { value: 'unread', name: labels.unread, label: labels.unread, filter: (i) => !i.read }
        : { value: t.value, name: typeof t.label === 'string' ? t.label : '', label: t.label, filter: t.filter },
  )
  const [tab, setTab] = useControllable(tabProp, defaultTab ?? tabs[0]?.value ?? 'all', onTabChange)

  return {
    labels,
    items: visible,
    isRead,
    leaving,
    entering,
    unread,
    markRead,
    markAllRead,
    archive,
    click,
    tabs,
    tab,
    setTab,
    groupBy,
    loading,
    loadingMore,
    hasMore,
    onLoadMore,
    announcement,
    container,
  }
}

/** The polite live region new notifications are read from. */
function LiveRegion({ text }: { text: string }) {
  return (
    <span aria-live="polite" data-slot="notification-center-live" className="sr-only">
      {text}
    </span>
  )
}

/**
 * The Popover's insets: its body runs edge to edge and down to the panel's foot (no padding under
 * the list, so it scrolls to the edge). Its own header only names the dialog; the title you see is
 * the first row of the list, so it scrolls away with it.
 */
const panelInsets = 'w-[380px] pb-0 [&>[data-slot=popover-header]]:sr-only [&>[data-slot=popover-body]]:p-0'

/** The bell's shell: the Popover from 640px up. Server render and first paint are wide. */
function useWide(shell: 'auto' | 'popover' | 'sheet') {
  const [wide, setWide] = React.useState(true)
  React.useEffect(() => {
    if (shell !== 'auto' || typeof window === 'undefined') return
    const list = window.matchMedia?.(WIDE)
    if (!list) return
    const update = () => setWide(list.matches)
    update()
    list.addEventListener?.('change', update)
    return () => list.removeEventListener?.('change', update)
  }, [shell])
  return shell === 'popover' || (shell === 'auto' && wide)
}

/* ---------- the center ---------- */

export function NotificationCenter({
  items,
  onRead,
  onReadAll,
  onArchive,
  onItemClick,
  tabs,
  tab,
  defaultTab,
  onTabChange,
  groupBy,
  loading,
  loadingMore,
  hasMore,
  onLoadMore,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  trigger,
  disabled = false,
  shell = 'auto',
  container,
  className,
  ...props
}: NotificationCenterProps) {
  const center = useCenter({
    items,
    onRead,
    onReadAll,
    onArchive,
    onItemClick,
    tabs,
    tab,
    defaultTab,
    onTabChange,
    groupBy,
    loading,
    loadingMore,
    hasMore,
    onLoadMore,
    container,
  })
  const { labels } = center
  const [open, setOpenState] = useControllable(openProp, defaultOpen, onOpenChange)
  const setOpen = (next: boolean) => {
    if (next && disabled) return
    setOpenState(next)
  }
  const wide = useWide(shell)
  const listRef = React.useRef<HTMLDivElement>(null)

  // The Popover is non-modal, so Tab doesn't go round inside it (Radix's focus scope would loop):
  // past its last control focus goes on to what follows the bell, before its first back to the
  // bell. Leaving it closes it, as any focus outside does.
  const leaveAtEdges = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return
    const panelEl = event.currentTarget
    const inside = tabbables(panelEl)
    const edge = event.shiftKey ? inside[0] : inside[inside.length - 1]
    if (!edge || document.activeElement !== edge) return
    const bellEl = panelEl.id ? [...document.querySelectorAll<HTMLElement>('[aria-controls]')].find((el) => el.getAttribute('aria-controls') === panelEl.id) : undefined
    if (!bellEl) return
    const next = event.shiftKey
      ? bellEl
      : tabbables(document.body).find((el) => !panelEl.contains(el) && !!(bellEl.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING))
    event.preventDefault()
    // Before the focus scope's own Tab handling, which would loop.
    event.stopPropagation()
    if (next) next.focus()
    else setOpen(false)
  }

  // Opening moves focus to the selected tab, not the first button in the panel.
  const focusTab = (event: Event) => {
    const tabEl = listRef.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
    if (!tabEl) return
    event.preventDefault()
    tabEl.focus()
  }

  // The heading carries the total; the number is aria-hidden, so the panel is still named "Notifications".
  const total = center.items.filter((i) => !center.leaving.has(i.id)).length
  const title = (
    <span className="inline-flex items-center gap-1.5">
      {labels.notifications}
      {total > 0 && (
        // A plain muted number, not a Badge: the Unread tab's count is the one that asks for action.
        <span aria-hidden data-slot="notification-center-total" className="font-normal text-text-muted tabular-nums">
          {labels.notificationCenterCount(total, formatNumber(labels.dateLocale, total))}
        </span>
      )}
    </span>
  )

  // Popover and in place: the visible title is the list's first row (the dialog is named by
  // Popover's own header, kept for screen readers only).
  const shown = <ListBody ref={listRef} center={center} heading={title} />

  const bell = trigger === undefined ? <NotificationCenterTrigger unread={center.unread} disabled={disabled} /> : trigger

  let panel: React.ReactNode
  if (trigger === null) {
    panel =
      openProp === false ? null : (
        <PopoverPanel title={labels.notifications} closeButton={false} className={panelInsets} body={shown} />
      )
  } else if (wide) {
    panel = (
      <Popover
        title={labels.notifications}
        open={open && !disabled}
        onOpenChange={setOpen}
        align="end"
        container={container}
        onOpenAutoFocus={focusTab}
        onKeyDownCapture={leaveAtEdges}
        // No close glyph (the uiKit frame has none): the bell, Escape and a press outside close it.
        closeButton={false}
        className={panelInsets}
        body={shown}
      >
        {bell}
      </Popover>
    )
  } else {
    panel = (
      <Sheet
        side="bottom"
        title={title}
        open={open && !disabled}
        onOpenChange={setOpen}
        container={container}
        onOpenAutoFocus={focusTab}
        trigger={bell}
        // The list runs edge to edge and down to the foot; the title keeps the rows' 12px inset. 8px
        // to the tab row, whose own 8px on top makes the 16 there were.
        className="gap-2 px-0 pb-0 [&>[data-slot=sheet-header]]:px-3"
      >
        {/* The modal Sheet hides everything outside it from screen readers, so it reads out new
            items from inside while it's open. */}
        <ListBody ref={listRef} center={center} sheet live={<LiveRegion text={center.announcement} />} />
      </Sheet>
    )
  }
  const sheetOpen = trigger !== null && !wide && open && !disabled

  return (
    <div {...props} data-slot="notification-center" className={cn('inline-flex', className)}>
      <CenterContext.Provider value={center}>{panel}</CenterContext.Provider>
      {!sheetOpen && <LiveRegion text={center.announcement} />}
    </div>
  )
}

/* ---------- the bell ---------- */

export interface NotificationCenterTriggerProps extends Omit<ButtonProps, 'children'> {
  /** How many are unread: the badge on the bell and its name. 0 hides the badge. */
  unread?: number
}

/**
 * The bell: a tertiary icon button (32px) with a "Notifications" Tooltip and, while anything is
 * unread, a small rounded sky Badge on its corner with the count ("99+" past 99,
 * `notificationCenterCount`). The badge is hidden from screen readers; the button's name says the
 * count (`notificationCenterTrigger`: "Notifications, 3 unread").
 *
 * Other props, `ref` included, go to the button (not the Tooltip), so it works as a Popover's or
 * a Sheet's trigger.
 */
export function NotificationCenterTrigger({ unread = 0, className, ...props }: NotificationCenterTriggerProps) {
  const labels = useLabels()
  const formatted = formatNumber(labels.dateLocale, unread)
  return (
    <span data-slot="notification-center-trigger" className="relative inline-flex shrink-0">
      <Tooltip label={labels.notifications}>
        <Button
          variant="tertiary"
          size="lg"
          iconOnly
          aria-label={labels.notificationCenterTrigger(unread, formatted)}
          className={className}
          {...props}
        >
          <Bell />
        </Button>
      </Tooltip>
      {unread > 0 && (
        <Badge
          aria-hidden
          size="sm"
          shape="rounded"
          tone="sky"
          data-slot="notification-center-count"
          className="pointer-events-none absolute -end-1 -top-1 h-[18px] min-w-[18px] justify-center px-1 py-0 text-xs leading-none tabular-nums"
        >
          {labels.notificationCenterCount(unread, formatted)}
        </Badge>
      )}
    </span>
  )
}

/* ---------- the list ---------- */

/**
 * The panel's body on its own: tabs, Mark all as read, the grouped rows and their states, with
 * its own read and archive state and its own live region. For a page or a side panel of
 * notifications, or a panel you place yourself.
 *
 * Other props, `ref` included, go to the root `div` (`data-slot="notification-center-list"`).
 */
export function NotificationCenterList({
  items,
  onRead,
  onReadAll,
  onArchive,
  onItemClick,
  tabs,
  tab,
  defaultTab,
  onTabChange,
  groupBy,
  loading,
  loadingMore,
  hasMore,
  onLoadMore,
  container,
  ...props
}: NotificationCenterListProps) {
  const center = useCenter({
    items,
    onRead,
    onReadAll,
    onArchive,
    onItemClick,
    tabs,
    tab,
    defaultTab,
    onTabChange,
    groupBy,
    loading,
    loadingMore,
    hasMore,
    onLoadMore,
    container,
  })
  return (
    <CenterContext.Provider value={center}>
      <ListBody {...props} center={center} live={<LiveRegion text={center.announcement} />} />
    </CenterContext.Provider>
  )
}

const TABBABLE = 'a[href],button,input,select,textarea,[tabindex]'
/** What Tab stops on inside `root`, in DOM order. */
const tabbables = (root: Element) =>
  [...root.querySelectorAll<HTMLElement>(TABBABLE)].filter(
    (el) => el.tabIndex >= 0 && !(el as HTMLButtonElement).disabled && !el.closest('[inert],[hidden],[aria-hidden="true"]'),
  )

const selectedTab = (root: Element | null | undefined) => root?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]') ?? null
const targetOf = (row: Element | undefined) => row?.querySelector<HTMLElement>('[data-slot="notification-target"]') ?? null

/** The visible title row's height: scrolled past it, the tab row has stuck to the top. */
const titleHeight = (el: HTMLElement) => el.querySelector<HTMLElement>('[data-slot="notification-center-title"]')?.offsetHeight ?? 0

/**
 * Marks the scrolling box: scrolled at all (`data-scrolled`, the title fades), scrolled past the
 * title so the tab row is stuck (`data-stuck`, the shade under it), and more below its fold
 * (`data-more`, the fade at its foot).
 */
const markScroll = (el: HTMLElement) => {
  el.toggleAttribute('data-scrolled', el.scrollTop > 0)
  el.toggleAttribute('data-stuck', el.scrollTop > titleHeight(el))
  el.toggleAttribute('data-more', el.scrollTop + el.clientHeight < el.scrollHeight - 1)
}

/** Keeps track of whether the box scrolls, so its list takes focus only then. */
function useScrolls(ref: React.RefObject<HTMLElement | null>, deps: unknown) {
  const [scrolls, setScrolls] = React.useState(false)
  React.useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const check = () => {
      setScrolls(el.scrollHeight > el.clientHeight + 1)
      markScroll(el)
    }
    check()
    const observer = new ResizeObserver(check)
    observer.observe(el)
    for (const child of el.children) observer.observe(child)
    return () => observer.disconnect()
  }, [ref, deps])
  return scrolls
}

function ListBody({
  center,
  sheet = false,
  live,
  className,
  style,
  ref,
  heading,
  ...props
}: Omit<React.ComponentProps<'div'>, 'children'> & {
  center: Center
  sheet?: boolean
  live?: React.ReactNode
  /** The title row at the top of the list, which scrolls away under the tabs (Popover, in place). */
  heading?: React.ReactNode
}) {
  const { labels, tabs, tab, setTab, groupBy, loading, loadingMore, hasMore, onLoadMore, unread, isRead } = center
  const current = tabs.find((t) => t.value === tab) ?? tabs[0]
  const rootRef = React.useRef<HTMLDivElement>(null)
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const regionRef = React.useRef<HTMLDivElement>(null)
  const setRoot = (node: HTMLDivElement | null) => {
    rootRef.current = node
    if (typeof ref === 'function') ref(node)
    else if (ref) ref.current = node
  }

  // The Unread tab keeps a row it showed during this visit, so marking it read fades its dot
  // instead of pulling the row (and the menu it was opened from) away. A new tab, or the panel
  // opened again (this body mounts afresh), starts a new visit.
  const kept = React.useRef<{ tab: string; ids: Set<string> }>({ tab: '', ids: new Set() })
  if (kept.current.tab !== current?.value) kept.current = { tab: current?.value ?? '', ids: new Set() }

  const rows = center.items.filter((item) => {
    const seen = { ...item, read: isRead(item), type: item.type ?? 'system' }
    return current?.filter(seen) || (current?.value === 'unread' && kept.current.ids.has(item.id))
  })
  React.useLayoutEffect(() => {
    if (current?.value === 'unread') for (const r of rows) kept.current.ids.add(r.id)
  })

  // Load more, once: armed by the press, settled on the first commit after the page has come in
  // (loadingMore went true and back, or the items changed). Focus goes to the first new row after
  // the rows there were; none, it stays on Load more (or the list, once the button has gone).
  const pendingMore = React.useRef<{ ids: Set<string>; last: string | undefined; items: NotificationCenterItem[]; loaded: boolean } | null>(null)
  const armMore = () => {
    const rowEls = [...(regionRef.current?.querySelectorAll<HTMLElement>('[data-slot="notification-center-item"]') ?? [])]
    pendingMore.current = { ids: new Set(rowEls.map((el) => el.dataset.id ?? '')), last: rowEls.at(-1)?.dataset.id, items: center.items, loaded: false }
  }
  React.useLayoutEffect(() => {
    const pending = pendingMore.current
    if (!pending) return
    if (loadingMore) {
      pending.loaded = true
      return
    }
    if (!pending.loaded && pending.items === center.items) return
    pendingMore.current = null
    const active = document.activeElement
    if (active && active !== document.body && !rootRef.current?.contains(active)) return
    const region = regionRef.current
    const rowEls = [...(region?.querySelectorAll<HTMLElement>('[data-slot="notification-center-item"]') ?? [])]
    const after = rowEls.findIndex((el) => el.dataset.id === pending.last)
    const first = rowEls.slice(after + 1).find((el) => !pending.ids.has(el.dataset.id ?? ''))
    const loadMoreEl = region?.querySelector<HTMLElement>('[data-slot="notification-center-load-more"]')
    ;(targetOf(first) ?? loadMoreEl ?? (region && region.tabIndex >= 0 ? region : selectedTab(rootRef.current)))?.focus()
  }, [rows, loadingMore, hasMore, center.items])

  const scrolls = useScrolls(scrollRef, `${current?.value}|${rows.length}|${loading}`)

  // One box scrolls the title, the tabs and every tab's rows, so a new tab starts at the top of
  // its rows: scrolled further, it goes back to where the tab row has just stuck.
  const shownTab = React.useRef(current?.value)
  React.useLayoutEffect(() => {
    if (shownTab.current === current?.value) return
    shownTab.current = current?.value
    const el = scrollRef.current
    if (!el) return
    const top = titleHeight(el)
    if (el.scrollTop > top) el.scrollTop = top
    markScroll(el)
  }, [current?.value])

  // Mark all as read sits at the end of the tabs' row; the tab list keeps that much room free.
  const markAllRef = React.useRef<HTMLSpanElement>(null)
  const [markAllWidth, setMarkAllWidth] = React.useState(0)
  const showMarkAll = unread > 0
  const iconOnly = tabs.length > 2
  React.useLayoutEffect(() => {
    const el = markAllRef.current
    if (!el) return
    const measure = () => setMarkAllWidth(el.getBoundingClientRect().width)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [showMarkAll, iconOnly])

  const markAll = () => {
    const tabEl = selectedTab(rootRef.current)
    center.markAllRead()
    tabEl?.focus()
  }

  const markAllButton = (
    <Button
      variant="tertiary"
      size="xs"
      iconOnly={iconOnly}
      aria-label={iconOnly ? labels.notificationCenterMarkAllRead : undefined}
      onClick={markAll}
      data-slot="notification-center-mark-all"
      // A second action next to the tabs: muted until it's hovered or focused, so the tabs lead.
      className="text-text-muted satin-hover:text-text-default satin-focus:text-text-default"
    >
      {iconOnly ? <DoubleCheck /> : labels.notificationCenterMarkAllRead}
    </Button>
  )

  // The Unread tab is named "Unread, 4" by an aria-label (set below), so the badge's number isn't
  // read twice: browsers differ on whether an aria-hidden child counts in a name from content.
  const unreadFormatted = formatNumber(labels.dateLocale, unread)
  const unreadName = unread > 0 ? labels.notificationCenterUnreadTab(labels.unread, unread, unreadFormatted) : null
  const unreadLabel = (
    <>
      {labels.unread}
      {unread > 0 && (
        <Badge aria-hidden size="sm" shape="rounded" className="ms-1.5 tabular-nums">
          {labels.notificationCenterCount(unread, unreadFormatted)}
        </Badge>
      )}
    </>
  )
  // The Tabs items take no name of their own, so the tab gets it here; React doesn't own it.
  React.useLayoutEffect(() => {
    // The triggers come in the order of `tabs`.
    const tabEl = rootRef.current?.querySelectorAll<HTMLElement>('[role="tab"]')[tabs.findIndex((t) => t.value === 'unread')]
    if (!tabEl) return
    if (unreadName) tabEl.setAttribute('aria-label', unreadName)
    else tabEl.removeAttribute('aria-label')
  })

  // The tab list's own box takes focus only to hand it to the selected tab: arriving there (a
  // press on its empty end, or Tab while Radix thinks a mouse is down) mustn't leave a stop on it.
  const toSelectedTab = (event: React.FocusEvent<HTMLDivElement>) => {
    if ((event.target as Element).getAttribute('role') === 'tablist') selectedTab(event.currentTarget)?.focus()
  }

  const chain = sheet && 'min-h-0 flex-1'
  return (
    <div
      {...props}
      ref={setRoot}
      data-slot="notification-center-list"
      data-mark-all={showMarkAll ? '' : undefined}
      className={cn('relative flex flex-col', chain, className)}
      style={showMarkAll ? ({ '--satin-notification-center-mark-all': `${markAllWidth}px`, ...style } as React.CSSProperties) : style}
      onFocus={(event) => {
        props.onFocus?.(event)
        toSelectedTab(event)
      }}
    >
      {/* One box scrolls the title row, the tabs and the rows: the title goes up and out, the tab
          row sticks to its top (styles/components/notification-center.css). The motion is the
          scroll's own; the title only fades. */}
      <div
        ref={scrollRef}
        onScroll={(event) => markScroll(event.currentTarget)}
        data-slot="notification-center-scroll"
        data-shell={sheet ? 'sheet' : undefined}
        // Overflow-x hidden, so an archived row sliding out doesn't make it scroll sideways. A fixed
        // height in the Popover (title 36 + tab row 40 + 420 of rows), so switching tabs doesn't
        // resize it.
        className={cn('flex flex-col overflow-x-hidden overflow-y-auto overscroll-contain', sheet ? 'min-h-40 flex-1' : 'h-[min(496px,calc(60vh_+_76px))]')}
      >
        {heading != null && (
          // Seen, not read: the dialog is already named "Notifications" by Popover's own header.
          <div aria-hidden data-slot="notification-center-title" className="shrink-0 px-3 pt-2.5 pb-2 text-sm leading-[18px] font-medium text-text-default">
            {heading}
          </div>
        )}
        {showMarkAll && (
          // First in the DOM (before the tabs), drawn at the end of their row: a box of no height
          // that sticks with them. 4px in, so its label ends 12px from the edge, centred on the
          // 24px pill row under the row's 8px.
          <div data-slot="notification-center-mark-all-bar" className="sticky top-0 z-30 h-0 shrink-0">
            <span ref={markAllRef} className="absolute end-1 top-2 flex">
              {iconOnly ? <Tooltip label={labels.notificationCenterMarkAllRead}>{markAllButton}</Tooltip> : markAllButton}
            </span>
          </div>
        )}
        <Tabs
          size="sm"
          variant="pill"
          items={tabs.map((t) => ({ value: t.value, label: t.value === 'unread' ? unreadLabel : t.label }))}
          value={current?.value}
          onValueChange={setTab}
          aria-label={labels.notifications}
          // The rest of the box, so an empty tab centres its message in what's left.
          className="flex-1"
        >
          {tabs.map((t) => (
            <TabsContent key={t.value} value={t.value} tabIndex={-1} className="flex flex-1 flex-col">
              <div
                ref={regionRef}
                role="group"
                aria-label={t.name ? labels.notificationCenterRegion(t.name) : labels.notifications}
                aria-busy={loading || loadingMore || undefined}
                // A stop only when the box scrolls, so the keys can scroll it (they scroll the box
                // around a focused element). Inside the tab panel, so it comes after the tabs, as
                // the rows do; its ring is drawn on the scrolling box.
                tabIndex={scrolls ? 0 : undefined}
                data-slot="notification-center-region"
                className="flex flex-1 flex-col outline-none"
              >
                {t.value === current?.value && (
                  <Rows
                    center={center}
                    tab={t}
                    rows={rows}
                    onLoadMore={
                      onLoadMore &&
                      (() => {
                        armMore()
                        onLoadMore()
                      })
                    }
                    hasMore={hasMore}
                    loadingMore={loadingMore}
                    loading={loading}
                    groupBy={groupBy}
                  />
                )}
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </div>
      {live}
    </div>
  )
}

function Rows({
  center,
  tab,
  rows,
  groupBy,
  loading,
  loadingMore,
  hasMore,
  onLoadMore,
}: {
  center: Center
  tab: Tab
  rows: NotificationCenterItem[]
  groupBy: 'day' | 'type' | 'none'
  loading: boolean
  loadingMore: boolean
  hasMore: boolean
  onLoadMore?: () => void
}) {
  const { labels } = center
  const id = React.useId()
  // The start of today, from the page's one clock, so day headers turn over at midnight.
  const today = Number(useRelativeClock((now) => String(new Date(now).setHours(0, 0, 0, 0))))

  if (loading) {
    return (
      <div className="flex flex-col">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 px-3 py-2.5">
            <Skeleton shape="circle" className="size-8" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="w-2/3" />
              <Skeleton className="w-full" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  const groups: { key: string; label: string; items: NotificationCenterItem[] }[] = []
  for (const item of rows) {
    let key = 'all'
    let label = ''
    if (groupBy === 'day') {
      const d = new Date(item.at)
      key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
      label = dayName(d, today, labels.dateLocale)
    } else if (groupBy === 'type') {
      key = item.type ?? 'system'
      label = labels.notificationCenterType(key)
    }
    const group = groups.find((g) => g.key === key)
    if (group) group.items.push(item)
    else groups.push({ key, label, items: [item] })
  }

  const more = hasMore ? (
    <div className="px-3 pt-2 pb-1">
      <Button variant="secondary" size="xs" className="w-full" loading={loadingMore} onClick={onLoadMore} data-slot="notification-center-load-more">
        {labels.notificationCenterLoadMore}
      </Button>
    </div>
  ) : loadingMore ? (
    <div className="flex justify-center py-2 text-text-muted">
      <Spinner label={null} />
    </div>
  ) : null

  if (!rows.length) {
    const [title, description] =
      tab.value === 'all'
        ? [labels.notificationCenterEmptyAll, labels.notificationCenterEmptyAllDescription]
        : tab.value === 'unread'
          ? [labels.notificationCenterEmptyUnread, labels.notificationCenterEmptyUnreadDescription]
          : [labels.notificationCenterEmptyTab, undefined]
    return (
      <div className="flex flex-1 flex-col">
        <EmptyState
          data-slot="notification-center-empty"
          icon={tab.value === 'unread' ? <Check /> : <Bell />}
          title={title}
          description={description}
          className="my-auto w-full max-w-none min-w-0 self-center"
        />
        {more}
      </div>
    )
  }

  return (
    <div className="flex flex-col">
      {groups.map((group, i) =>
        groupBy === 'none' ? (
          // Named by the list's box around it ("All notifications"), not again here.
          <ul key={group.key} role="list" className="m-0 flex list-none flex-col p-0">
            {group.items.map((item) => (
              <NotificationCenterItem key={item.id} item={item} />
            ))}
          </ul>
        ) : (
          <div key={group.key} className="flex flex-col">
            <div id={`${id}-group-${i}`} data-slot="notification-center-group" className="px-3 pt-3 pb-1 text-xs leading-4 font-medium text-text-muted">
              {group.label}
            </div>
            <ul role="list" aria-labelledby={`${id}-group-${i}`} className="m-0 flex list-none flex-col p-0">
              {group.items.map((item) => (
                <NotificationCenterItem key={item.id} item={item} />
              ))}
            </ul>
          </div>
        ),
      )}
      {more}
    </div>
  )
}

/* ---------- a row ---------- */

export interface NotificationCenterItemProps extends Omit<React.ComponentProps<'li'>, 'children' | 'onClick'> {
  item: NotificationCenterItem
  /** Past today, the date before the time. Default: when the list isn't grouped by day. */
  withDate?: boolean
  /** On its own, outside a NotificationCenter or NotificationCenterList: marked read. Inside, the center's runs. */
  onRead?: (id: string) => void
  /** On its own: archived. Inside, the center's runs. */
  onArchive?: (id: string) => void
  /** On its own: clicked, with the click (`preventDefault()` keeps a link from being followed). Inside, the center's runs. */
  onItemClick?: (id: string, item: NotificationCenterItem, event: React.MouseEvent<HTMLElement>) => void
}

/**
 * One row, for a list composed by hand: a plain Notification with the unread dot, the time, the
 * item's link, a `⋯` menu (Mark as read while unread, Archive) and the close button (Archive).
 * Clicking it marks it read, then runs `onItemClick`. Inside a NotificationCenter or a
 * NotificationCenterList it reads and changes their state; on its own it shows `item.read` and
 * runs its own callbacks. After Archive, focus goes to the next row, else the one before, else
 * the selected tab.
 *
 * Other props, `ref` included, go to the `li`.
 */
export function NotificationCenterItem({ item, withDate, onRead, onArchive, onItemClick, className, ref, ...props }: NotificationCenterItemProps) {
  const center = React.useContext(CenterContext)
  const labels = useLabels()
  const rowRef = React.useRef<HTMLLIElement>(null)
  const pending = React.useRef<(() => void) | null>(null)
  const read = center ? center.isRead(item) : !!item.read
  const leaving = center?.leaving.has(item.id) ?? false
  const entering = center?.entering.has(item.id) ?? false
  // The ⋯ button is described by its row's title, so "More options" says which row.
  const [titleId, setTitleId] = React.useState<string>()
  React.useLayoutEffect(() => setTitleId(rowRef.current?.querySelector('[data-slot="notification-title"]')?.id), [])

  const markRead = () => {
    if (read) return
    if (center) center.markRead(item.id)
    else onRead?.(item.id)
  }
  const archive = () => {
    // Before it goes: the next row, else the one before, else the selected tab.
    const row = rowRef.current
    const list = row?.closest('[data-slot="notification-center-scroll"]') ?? row?.parentElement?.parentElement
    const rowEls = [...(list?.querySelectorAll('[data-slot="notification-center-item"]:not([data-leaving])') ?? [])]
    const at = row ? rowEls.indexOf(row) : -1
    const next = targetOf(rowEls[at + 1]) ?? targetOf(rowEls[at - 1]) ?? selectedTab(row?.closest('[data-slot="notification-center-list"]'))
    next?.focus()
    if (center) center.archive(item.id, row)
    else onArchive?.(item.id)
  }

  const menu = (
    <DropdownMenu
      align="end"
      container={center?.container}
      trigger={
        <Button variant="tertiary" size="xs" iconOnly aria-label={labels.moreOptions} aria-describedby={titleId}>
          <MoreHoriz />
        </Button>
      }
      // Archive runs once the menu has closed, so its row can take focus somewhere else.
      onCloseAutoFocus={(event) => {
        const run = pending.current
        if (!run) return
        pending.current = null
        event.preventDefault()
        run()
      }}
    >
      {!read && <DropdownMenuItem label={labels.notificationCenterMarkRead} onSelect={markRead} />}
      <DropdownMenuItem label={labels.notificationCenterArchive} onSelect={() => {
          pending.current = archive
        }}
      />
    </DropdownMenu>
  )

  return (
    <li
      {...props}
      ref={(node) => {
        rowRef.current = node
        if (typeof ref === 'function') ref(node)
        else if (ref) ref.current = node
      }}
      data-slot="notification-center-item"
      data-id={item.id}
      data-leaving={leaving || undefined}
      data-entering={entering || undefined}
      inert={leaving || undefined}
      className={cn('list-none', className)}
    >
      <Notification
        variant="plain"
        title={item.title}
        description={item.description}
        media={item.media}
        badge={item.badge}
        time={<RelativeTime at={item.at} withDate={withDate ?? (center ? center.groupBy !== 'day' : true)} />}
        unread={!read}
        href={item.href}
        onClick={(event) => {
          if (center) center.click(item, event)
          else {
            markRead()
            onItemClick?.(item.id, item, event)
          }
        }}
        onDismiss={archive}
        dismissLabel={labels.notificationCenterArchive}
        actions={menu}
      />
    </li>
  )
}
