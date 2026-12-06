'use client'

import * as React from 'react'
import { DropdownMenu as DropdownPrimitive } from 'radix-ui'
import { Check, NavArrowDown, Search } from 'iconoir-react'
import { Badge } from '@uisatin/ui/badge'
import { Button, type ButtonProps } from '@uisatin/ui/button'
import { Chip } from '@uisatin/ui/chip'
import { CloseIcon, DialogContent, DialogDescription, DialogHeader, DialogRoot, DialogTitle, DialogTrigger } from '@uisatin/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  MenuItemContent,
  menuItemClass,
} from '@uisatin/ui/dropdown'
import { EmptyState } from '@uisatin/ui/empty-state'
import { Input } from '@uisatin/ui/input'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'
import { Sheet } from '@uisatin/ui/sheet'
import { Separator } from '@uisatin/ui/separator'
import { Skeleton } from '@uisatin/ui/skeleton'
import { useReducedMotion } from './rolling-number'

/**
 * ConnectApps: a catalog of apps and skills to browse, search and connect, in a Dialog (a bottom
 * Sheet under 768px), or in place for docs and settings pages.
 *
 * - Header: the title and the close button: the Dialog's own, or in place the same button when
 *   `onOpenChange` is given (it calls `onOpenChange(false)`); `closeButton` forces it on or off.
 * - Toolbar: a search field ("/" focuses it while the panel is open, unless typing in a field
 *   or a menu; `searchShortcut={false}` turns that off; Escape with text in it clears the text
 *   rather than closing) and an optional `toolbarAction`, under the field in the Sheet.
 * - Filters: Chips in a radiogroup. While anything is connected the first is the connected pill:
 *   up to three of their logos overlapping (first on top) and "3 connected", which picks the
 *   `'connected'` category (`onConnectedClick` runs first; `preventDefault()` there keeps the
 *   filter off), then a divider. Then "All", as many categories as fit on the one line (at most
 *   `visibleCategoryCount - 1`), and a "More" menu for the rest, opening under its own end, whose
 *   chip takes the picked category's name and whose chevron turns up while it is open. The chips
 *   never wrap, in any shell. With nothing connected the pill and the divider are left out; while
 *   the pill is picked it stays, at "0 connected", until another chip is. Arrow keys, Home and End
 *   move focus, Enter or Space picks.
 * - List: with no search and "All", the `sections` (by default "Recommended for you", "This
 *   Mac", then "More apps" for items in no known section), each showing `featuredCount` (6) rows
 *   and a "View all" that shows the rest, two columns wide, one in the Sheet. A search or a
 *   category flattens everything that matches into one "Results" list. Search matches the name,
 *   description, category and "skill", ignoring case. No match: an EmptyState with "Clear
 *   filters". `loading` shows skeleton rows and marks the list `aria-busy`.
 * - Rows: the logo on a tile, the name (with a "Skill" badge), a muted description and an
 *   action: Connect (runs `onConnect`, a promise; the button spins at the same width), a
 *   "Connected" menu (Manage: `onManage` or the item's `href`; Disconnect: `onDisconnect`),
 *   Retry after a failure (the failure is shown in the row and announced), or "Open settings"
 *   (`action: 'settings'`, runs `onOpenSettings`). A rejected promise isn't swallowed: it shows as
 *   Retry, and logging it is the app's. Statuses the app passes in `items` win over the
 *   component's own once they change.
 * - Rows "View all" adds fade up 4px into place; nothing moves on search or filter, and nothing
 *   at all under reduced motion. The result count is read politely 400 ms after the search or
 *   filter changes; connecting and disconnecting are announced.
 *
 * `trigger` opens it (default: a secondary "Connect apps" Button); `trigger={null}` renders the
 * panel in place, with no dialog. `shell` picks the Dialog or the Sheet instead of the width.
 * Open, query, category and expanded sections each work controlled or not.
 *
 * Other props, `ref` included, go to the panel: the Dialog's content, the Sheet's panel, or the
 * in-place root. Style it through `[data-connect-apps]`, which the panel carries in every shell
 * (the Dialog and the Sheet keep their own `data-slot`), with `data-shell` saying which.
 *
 * To compose the body, pass `children` built from `ConnectAppsSearch`, `ConnectAppsFilters` and
 * `ConnectAppsList` (or `ConnectAppsSection` and `ConnectAppsItem`, which don't filter).
 */

/** The words Connect apps says on its own. They join SatinLabels, so the app translates them there. */
export const connectAppsLabels = {
  /** The title and the default trigger's label. */
  connectApps: 'Connect apps',
  /** The dialog's description, read after the title. */
  connectAppsDescription: 'Browse, search and connect apps and skills',
  /** The search field's placeholder and name. */
  searchAppsAndSkills: 'Search across apps and skills',
  /** The filter chips' radiogroup and the More menu. */
  categories: 'Categories',
  /** The first filter chip. */
  allCategories: 'All',
  /** The overflow chip, while none of its categories is picked. */
  moreCategories: 'More',
  /** The default sections. */
  recommendedForYou: 'Recommended for you',
  thisMac: 'This Mac',
  /** The section for items in no known section. */
  otherApps: 'More apps',
  /** The heading over what a search or a filter finds. */
  results: 'Results',
  /** The button that shows a section's every row. */
  viewAll: 'View all',
  /** Its accessible name: "View all, This Mac". */
  viewAllIn: (section: string) => `View all, ${section}`,
  /** The connected pill, first among the filter chips: "3 connected". */
  connectedCount: (count: number) => `${count} connected`,
  /** The connected pill's accessible name; it starts with the visible words. */
  connectedSummary: (count: number, names: string[]) => (names.length ? `${count} connected: ${names.join(', ')}` : `${count} connected`),
  /** The result count, read out and shown by Results: "12 apps". */
  resultsCount: (count: number) => (count === 1 ? '1 app' : `${count} apps`),
  /** The empty state's title with no search, and the count read out when nothing matches. */
  noAppsFound: 'No apps found',
  /** The empty state's description. */
  noAppsDescription: 'Try another search or category.',
  /** The empty state's button: clears the search and picks All. */
  clearFilters: 'Clear filters',
  /** A row's Connect button and its name. */
  connect: 'Connect',
  connectItem: (name: string) => `Connect ${name}`,
  /** The Connect button's name while it spins. */
  connectingItem: (name: string) => `Connecting ${name}`,
  /** A connected row's menu button and its name: "Connected, Google Drive". */
  connected: 'Connected',
  connectedItem: (name: string) => `Connected, ${name}`,
  /** The menu's rows. */
  manage: 'Manage',
  disconnect: 'Disconnect',
  /** The menu button's name while Disconnect runs. */
  disconnectingItem: (name: string) => `Disconnecting ${name}`,
  /** Retry's name after a failure (the visible word is SatinLabels' `retry`). */
  retryConnecting: (name: string) => `Retry connecting ${name}`,
  retryDisconnecting: (name: string) => `Retry disconnecting ${name}`,
  /** Shown in the row and announced when `onConnect` or `onDisconnect` rejects. */
  connectFailed: (name: string) => `Couldn’t connect ${name}`,
  disconnectFailed: (name: string) => `Couldn’t disconnect ${name}`,
  /** Announced when it works. */
  connectedAnnouncement: (name: string) => `Connected ${name}`,
  disconnectedAnnouncement: (name: string) => `Disconnected ${name}`,
  /** A settings row's button and its name. */
  openSettings: 'Open settings',
  openSettingsFor: (name: string) => `Open settings for ${name}`,
  /** The badge after a skill's name; search finds skills by it too. */
  skill: 'Skill',
}

type ConnectAppsLabels = typeof connectAppsLabels
declare module '@uisatin/ui/labels' {
  interface SatinLabelSet extends ConnectAppsLabels {}
}

const useLabels = () => {
  const labels = useSatinLabels()
  return React.useMemo(() => ({ ...connectAppsLabels, ...labels }), [labels])
}

/* ---------- types ---------- */

/** Where an item stands. `connecting` spins its button; `error` shows Retry. */
export type ConnectAppsItemStatus = 'disconnected' | 'connecting' | 'connected' | 'error'

/** The category filter: `'all'`, `'connected'` (whatever is connected), or a category's `id`. */
export type ConnectAppsCategoryValue = 'all' | 'connected' | (string & {})

/** `auto` is the Dialog from 768px (48rem) and the bottom Sheet under it. */
export type ConnectAppsShell = 'auto' | 'dialog' | 'sheet'

/** One app or skill in the catalog. */
export interface ConnectAppsItem {
  /** Unique among the items. */
  id: string
  /** Shown, searched and used in the action's name ("Connect Google Drive"). */
  name: string
  /** One muted line under the name, cut to fit. Searched. */
  description?: string
  /** The mark on the row's tile (20px) and in the connected pill (12px): an `<svg>` or `<img>`. The app supplies it; Satin ships no brand marks. */
  logo: React.ReactNode
  /** The `id` of its category (one of `categories`, or any string when they're derived). */
  category: string
  /** A skill gets a "Skill" badge after its name. Defaults to `app`. */
  kind?: 'app' | 'skill'
  /** The `id` of the section it's listed in; items in none of `sections` go under "More apps". */
  section?: string
  /** Its status from the app. Defaults to `disconnected`. Once it changes it wins over the component's own. */
  status?: ConnectAppsItemStatus
  /** `settings`: the row's action is "Open settings" (`onOpenSettings`) instead of Connect. Defaults to `connect`. */
  action?: 'connect' | 'settings'
  /** Where Manage goes, as a link in the Connected menu. */
  href?: string
}

/** A filter chip: an `id` items point to with `category`, and its label. */
export interface ConnectAppsCategory {
  /** What items point to with `category`. Not `all` or `connected`, which are taken. */
  id: string
  /** The chip's text (or the More menu row's); search matches it too. */
  label: string
}

/** A titled group of rows while nothing is searched or filtered. */
export interface ConnectAppsSection {
  /** What items point to with `section`. */
  id: string
  /** The heading; it also names the list for screen readers. */
  label: string
  /** How many rows show before "View all". Defaults to 6. */
  featuredCount?: number
}

export interface ConnectAppsProps extends Omit<React.ComponentProps<'div'>, 'title' | 'children'> {
  /** Every app and skill. */
  items: ConnectAppsItem[]
  /** The filter chips after All, in order. Left out, one per distinct `category` of the items, labelled with it. */
  categories?: ConnectAppsCategory[]
  /** The sections, in order. Left out: "Recommended for you" (`recommended`) and "This Mac" (`this-mac`). */
  sections?: ConnectAppsSection[]
  /** At most how many chips show before the More menu, All included; fewer when they don't fit the line. Defaults to 7. */
  visibleCategoryCount?: number
  /** Controlled: whether the dialog is open. */
  open?: boolean
  /** Open at first, when uncontrolled. */
  defaultOpen?: boolean
  /** Called when the dialog opens or closes. In place, giving it shows the close button, which calls it with `false`. */
  onOpenChange?: (open: boolean) => void
  /**
   * Shows the close button at the header's end. Defaults to true in the Dialog and, in place, to
   * whether `onOpenChange` is given. The bottom Sheet closes from its handle and ignores this.
   */
  closeButton?: boolean
  /** Controlled: the search text. */
  query?: string
  /** The search text at first, when uncontrolled. */
  defaultQuery?: string
  /** Called as the search text changes. */
  onQueryChange?: (query: string) => void
  /** Controlled: the picked filter. */
  category?: ConnectAppsCategoryValue
  /** The filter at first, when uncontrolled. Defaults to `all`. */
  defaultCategory?: ConnectAppsCategoryValue
  /** Called when a chip (the connected pill too), the More menu or Clear filters changes the filter. */
  onCategoryChange?: (category: ConnectAppsCategoryValue) => void
  /** Controlled: the ids of sections showing every row. */
  expandedSections?: string[]
  /** The expanded sections at first, when uncontrolled. */
  defaultExpandedSections?: string[]
  /** Called with the new list when "View all" expands a section. */
  onExpandedChange?: (expandedSections: string[]) => void
  /** Connects an item. The button spins until it settles: resolved, the row is connected; rejected, it shows Retry. */
  onConnect: (item: ConnectAppsItem) => Promise<void>
  /** Disconnects an item, from its Connected menu. Left out, the menu has no Disconnect. */
  onDisconnect?: (item: ConnectAppsItem) => Promise<void>
  /** Runs from a settings row's "Open settings" (`action: 'settings'`). */
  onOpenSettings?: (item: ConnectAppsItem) => void
  /** Adds Manage to the Connected menu. An item's `href` makes Manage a link as well. */
  onManage?: (item: ConnectAppsItem) => void
  /** Runs when the "N connected" pill is pressed; call `event.preventDefault()` to keep the Connected filter off. */
  onConnectedClick?: (event: React.MouseEvent<HTMLButtonElement>) => void
  /** An optional slot beside the search field (under it in the Sheet), for a Button. */
  toolbarAction?: React.ReactNode
  /** What opens the dialog, rendered `asChild` (pass a Button). Defaults to `ConnectAppsTrigger`. `null` renders the panel in place, with no dialog. */
  trigger?: React.ReactNode | null
  /** The title. Defaults to "Connect apps". */
  title?: React.ReactNode
  /** Shows skeleton rows in place of the list and marks it `aria-busy`. */
  loading?: boolean
  /** "/" focuses the search while the panel is open. Defaults to true. */
  searchShortcut?: boolean
  /** Disables the default trigger. */
  disabled?: boolean
  /** The Dialog, the bottom Sheet, or `auto`: the Dialog from 768px wide. Defaults to `auto`. */
  shell?: ConnectAppsShell
  /** Portal target for the dialog and its menus. Defaults to `document.body`. */
  container?: HTMLElement | null
  /** Replaces the panel's body (search, filters and list): compose it from the parts. The header stays. */
  children?: React.ReactNode
  /** Classes for the panel. */
  className?: string
}

/* ---------- state ---------- */

type Op = 'connect' | 'disconnect'
type RowStatus = ConnectAppsItemStatus | 'disconnecting'

/** The component's own status for an item, kept while the app's status is still `base`. */
interface LocalEntry {
  status: RowStatus
  op: Op
  base: ConnectAppsItemStatus
  token: number
  /** Started from Retry, so the Retry button spins rather than the menu. */
  retry: boolean
}

interface RowView {
  status: RowStatus
  op?: Op
  retry: boolean
}

interface Live {
  text: string
  key: number
}

interface ConnectAppsContextValue {
  labels: ReturnType<typeof useLabels>
  shell: 'dialog' | 'sheet' | 'inline'
  items: ConnectAppsItem[]
  visibleCategories: ConnectAppsCategory[]
  overflowCategories: ConnectAppsCategory[]
  sections: ConnectAppsSection[]
  itemsBySection: Map<string, ConnectAppsItem[]>
  filtered: ConnectAppsItem[]
  filtersActive: boolean
  connectedItems: ConnectAppsItem[]
  query: string
  setQuery: (query: string) => void
  category: ConnectAppsCategoryValue
  setCategory: (category: ConnectAppsCategoryValue) => void
  expanded: string[]
  expand: (section: string) => void
  clearFilters: () => void
  showConnected: (event: React.MouseEvent<HTMLButtonElement>) => void
  viewOf: (item: ConnectAppsItem) => RowView
  run: (item: ConnectAppsItem, op: Op) => void
  openSettings: (item: ConnectAppsItem) => void
  onManage?: (item: ConnectAppsItem) => void
  canDisconnect: boolean
  toolbarAction?: React.ReactNode
  loading: boolean
  searchShortcut: boolean
  disabled: boolean
  container?: HTMLElement | null
  searchRef: React.RefObject<HTMLInputElement | null>
  /** A row that held focus went away: the list it was in and where, so focus lands nearby. */
  pendingFocus: React.RefObject<{ list: Element; index: number } | null>
  reduced: boolean
  polite: Live
  assertive: Live
}

const ConnectAppsContext = React.createContext<ConnectAppsContextValue | null>(null)

function useConnectApps(part: string) {
  const ctx = React.useContext(ConnectAppsContext)
  if (!ctx) throw new Error(`${part} must be inside ConnectApps`)
  return ctx
}

/** A value that is controlled when `prop` is defined, and the component's own otherwise. */
function useControllable<T>(prop: T | undefined, initial: T, onChange?: (value: T) => void) {
  const [own, setOwn] = React.useState(initial)
  const controlled = prop !== undefined
  const value = controlled ? prop : own
  const latest = React.useRef(value)
  latest.current = value
  const changeRef = React.useRef(onChange)
  React.useLayoutEffect(() => {
    changeRef.current = onChange
  })
  const set = React.useCallback(
    (next: T) => {
      if (Object.is(next, latest.current)) return
      latest.current = next
      if (!controlled) setOwn(next)
      changeRef.current?.(next)
    },
    [controlled],
  )
  return [value, set] as const
}

const WIDE = '(min-width: 48rem)'
const subscribeWide = (onChange: () => void) => {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {}
  const list = window.matchMedia(WIDE)
  list.addEventListener('change', onChange)
  return () => list.removeEventListener('change', onChange)
}
/** From 768px wide; the server renders the wide (Dialog) shell. */
const useWide = () =>
  React.useSyncExternalStore(
    subscribeWide,
    () => typeof window === 'undefined' || !window.matchMedia || window.matchMedia(WIDE).matches,
    () => true,
  )

/** The section items in no known section are listed under. */
const OTHER_SECTION = 'other-apps'
/** The flattened list a search or a filter shows. */
const RESULTS_SECTION = 'results'
const DEFAULT_FEATURED = 6
/** How long after the last change to the search or filter the count is read out. */
const COUNT_DELAY = 400

const parentStatus = (item: ConnectAppsItem): ConnectAppsItemStatus => item.status ?? 'disconnected'
/** Still connected as far as the person can tell: connected, being disconnected, or a disconnect that failed. */
const isConnected = (view: RowView) =>
  view.status === 'connected' || view.status === 'disconnecting' || (view.status === 'error' && view.op === 'disconnect')

function setRef<T>(ref: React.Ref<T> | undefined, node: T | null) {
  if (typeof ref === 'function') ref(node)
  else if (ref) (ref as React.RefObject<T | null>).current = node
}

/** Focuses the action in a row (`li`), if there is one to focus. */
function focusRowAction(row: Element | null | undefined) {
  const target = row?.querySelector<HTMLElement>('[data-slot="connect-apps-action"] :is(button, a)')
  target?.focus()
  return !!target
}

/* ---------- the root ---------- */

export function ConnectApps({
  items,
  categories,
  sections,
  visibleCategoryCount = 7,
  open,
  defaultOpen = false,
  onOpenChange,
  closeButton,
  query: queryProp,
  defaultQuery = '',
  onQueryChange,
  category: categoryProp,
  defaultCategory = 'all',
  onCategoryChange,
  expandedSections,
  defaultExpandedSections = [],
  onExpandedChange,
  onConnect,
  onDisconnect,
  onOpenSettings,
  onManage,
  onConnectedClick,
  toolbarAction,
  trigger,
  title,
  loading = false,
  searchShortcut = true,
  disabled = false,
  shell = 'auto',
  container,
  children,
  className,
  onKeyDown,
  ref,
  ...props
}: ConnectAppsProps) {
  const labels = useLabels()
  const reduced = useReducedMotion()
  const wide = useWide()
  const kind: ConnectAppsContextValue['shell'] =
    trigger === null ? 'inline' : shell === 'auto' ? (wide ? 'dialog' : 'sheet') : shell

  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const [query, setQuery] = useControllable(queryProp, defaultQuery, onQueryChange)
  const [category, setCategory] = useControllable<ConnectAppsCategoryValue>(categoryProp, defaultCategory, onCategoryChange)
  const [expanded, setExpanded] = useControllable(expandedSections, defaultExpandedSections, onExpandedChange)

  const searchRef = React.useRef<HTMLInputElement>(null)
  const pendingFocus = React.useRef<{ list: Element; index: number } | null>(null)

  /* Statuses: the app's, unless the component has its own for an item whose app status hasn't moved since. */
  const [entries, setEntries] = React.useState<Record<string, LocalEntry>>({})
  const itemsRef = React.useRef(items)
  React.useLayoutEffect(() => {
    itemsRef.current = items
  })
  const busy = React.useRef(new Set<string>())
  const tokens = React.useRef(new Map<string, number>())
  const nextToken = React.useRef(0)

  // Forget the component's status once it's out of date: the app no longer lists the item, or its
  // status moved on while nothing ran. Runs on entries too, because a settle can read the items
  // before an update the app made inside onConnect has rendered.
  React.useEffect(() => {
    setEntries((prev) => {
      const byId = new Map(items.map((item) => [item.id, item]))
      let next: Record<string, LocalEntry> | null = null
      for (const [id, entry] of Object.entries(prev)) {
        const item = byId.get(id)
        const now = item ? parentStatus(item) : undefined
        if (item && (entry.base === now || busy.current.has(id))) continue
        next ??= { ...prev }
        // The app reports the failure too: keep ours, which knows it was a disconnect.
        if (now === 'error' && entry.status === 'error') next[id] = { ...entry, base: now }
        else delete next[id]
      }
      return next ?? prev
    })
  }, [items, entries])

  const viewOf = React.useCallback(
    (item: ConnectAppsItem): RowView => {
      const entry = entries[item.id]
      if (entry && entry.base === parentStatus(item)) return entry
      const status = parentStatus(item)
      // An error the app reports with no attempt of ours behind it: Retry connects.
      return { status, op: status === 'error' ? 'connect' : undefined, retry: false }
    },
    [entries],
  )

  const [polite, setPolite] = React.useState<Live>({ text: '', key: 0 })
  const [assertive, setAssertive] = React.useState<Live>({ text: '', key: 0 })
  const sayPolitely = React.useCallback((text: string) => setPolite((prev) => ({ text, key: prev.key + 1 })), [])
  const sayAssertively = React.useCallback((text: string) => setAssertive((prev) => ({ text, key: prev.key + 1 })), [])

  const run = React.useCallback(
    (item: ConnectAppsItem, op: Op) => {
      const work = op === 'connect' ? onConnect : onDisconnect
      if (!work || busy.current.has(item.id)) return
      const before = viewOf(item)
      busy.current.add(item.id)
      const token = ++nextToken.current
      tokens.current.set(item.id, token)
      setEntries((prev) => ({
        ...prev,
        [item.id]: {
          status: op === 'connect' ? 'connecting' : 'disconnecting',
          op,
          base: parentStatus(item),
          token,
          retry: before.status === 'error',
        },
      }))
      let promise: Promise<void>
      try {
        promise = Promise.resolve(work(item))
      } catch (error) {
        promise = Promise.reject(error)
      }
      const settle = (ok: boolean) => {
        busy.current.delete(item.id)
        if (tokens.current.get(item.id) !== token) return
        tokens.current.delete(item.id)
        const target: ConnectAppsItemStatus = ok ? (op === 'connect' ? 'connected' : 'disconnected') : 'error'
        setEntries((prev) => {
          const entry = prev[item.id]
          if (!entry || entry.token !== token) return prev
          const latest = itemsRef.current.find((i) => i.id === item.id)
          const now = latest ? parentStatus(latest) : 'disconnected'
          const next = { ...prev }
          // A success the app already reports: its status is enough. A failure stays ours, so Retry
          // knows whether it connects or disconnects.
          if (!latest || (ok && now === target)) delete next[item.id]
          else next[item.id] = { status: target, op, base: now, token, retry: false }
          return next
        })
        if (ok) sayPolitely(op === 'connect' ? labels.connectedAnnouncement(item.name) : labels.disconnectedAnnouncement(item.name))
        else sayAssertively(op === 'connect' ? labels.connectFailed(item.name) : labels.disconnectFailed(item.name))
      }
      promise.then(
        () => settle(true),
        () => settle(false),
      )
    },
    [onConnect, onDisconnect, viewOf, labels, sayPolitely, sayAssertively],
  )

  /* Categories and sections. */
  const allCategories = React.useMemo<ConnectAppsCategory[]>(() => {
    if (categories) return categories
    const seen = new Map<string, ConnectAppsCategory>()
    for (const item of items) if (!seen.has(item.category)) seen.set(item.category, { id: item.category, label: item.category })
    return [...seen.values()]
  }, [categories, items])
  const visibleCount = Math.max(0, visibleCategoryCount - 1)
  const visibleCategories = allCategories.slice(0, visibleCount)
  const overflowCategories = allCategories.slice(visibleCount)
  const categoryLabel = React.useMemo(() => new Map(allCategories.map((c) => [c.id, c.label])), [allCategories])

  const resolvedSections = React.useMemo<ConnectAppsSection[]>(
    () =>
      sections ?? [
        { id: 'recommended', label: labels.recommendedForYou },
        { id: 'this-mac', label: labels.thisMac },
      ],
    [sections, labels],
  )
  const { itemsBySection, sectionList } = React.useMemo(() => {
    const known = new Set(resolvedSections.map((s) => s.id))
    const map = new Map<string, ConnectAppsItem[]>()
    for (const item of items) {
      const id = item.section && known.has(item.section) ? item.section : OTHER_SECTION
      const list = map.get(id) ?? []
      list.push(item)
      map.set(id, list)
    }
    const list = map.has(OTHER_SECTION) ? [...resolvedSections, { id: OTHER_SECTION, label: labels.otherApps }] : resolvedSections
    return { itemsBySection: map, sectionList: list }
  }, [items, resolvedSections, labels])

  /* Search and filter. */
  const needle = query.trim().toLowerCase()
  const filtersActive = needle !== '' || category !== 'all'
  const filtered = React.useMemo(
    () =>
      items.filter((item) => {
        if (category === 'connected') {
          if (!isConnected(viewOf(item))) return false
        } else if (category !== 'all' && item.category !== category) return false
        if (!needle) return true
        const text = [
          item.name,
          item.description ?? '',
          categoryLabel.get(item.category) ?? item.category,
          item.kind === 'skill' ? `skill ${labels.skill}` : '',
        ]
          .join(' ')
          .toLowerCase()
        return text.includes(needle)
      }),
    [items, category, needle, categoryLabel, viewOf, labels],
  )
  const connectedItems = React.useMemo(() => items.filter((item) => isConnected(viewOf(item))), [items, viewOf])

  /* The count, read out a moment after the search or filter settles, and only when it changed. */
  const countText = filtered.length ? labels.resultsCount(filtered.length) : labels.noAppsFound
  const countRef = React.useRef(countText)
  const saidCount = React.useRef(countText)
  React.useLayoutEffect(() => {
    countRef.current = countText
  })
  const filterKey = `${needle}\u0000${category}`
  const lastFilterKey = React.useRef(filterKey)
  React.useEffect(() => {
    if (lastFilterKey.current === filterKey) return
    lastFilterKey.current = filterKey
    const timer = setTimeout(() => {
      if (countRef.current === saidCount.current) return
      saidCount.current = countRef.current
      sayPolitely(countRef.current)
    }, COUNT_DELAY)
    return () => clearTimeout(timer)
  }, [filterKey, sayPolitely])

  // Rows that unmount because the panel closed leave a marker (later than the close itself while
  // the exit animation plays). Drop it on close and on the next open, so it can't pull focus to
  // the search then.
  React.useLayoutEffect(() => {
    pendingFocus.current = null
  }, [isOpen])

  // A row that held focus went away and no list took it (the last match): the search takes it.
  React.useLayoutEffect(() => {
    if (!pendingFocus.current) return
    pendingFocus.current = null
    searchRef.current?.focus()
  })

  const expand = React.useCallback(
    (id: string) => {
      if (!expanded.includes(id)) setExpanded([...expanded, id])
    },
    [expanded, setExpanded],
  )
  const clearFilters = React.useCallback(() => {
    setQuery('')
    setCategory('all')
    searchRef.current?.focus()
  }, [setQuery, setCategory])
  const showConnected = React.useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      onConnectedClick?.(event)
      if (!event.defaultPrevented) setCategory('connected')
    },
    [onConnectedClick, setCategory],
  )
  const openSettings = React.useCallback((item: ConnectAppsItem) => onOpenSettings?.(item), [onOpenSettings])

  const ctx: ConnectAppsContextValue = {
    labels,
    shell: kind,
    items,
    visibleCategories,
    overflowCategories,
    sections: sectionList,
    itemsBySection,
    filtered,
    filtersActive,
    connectedItems,
    query,
    setQuery,
    category,
    setCategory,
    expanded,
    expand,
    clearFilters,
    showConnected,
    viewOf,
    run,
    openSettings,
    onManage,
    canDisconnect: !!onDisconnect,
    toolbarAction,
    loading,
    searchShortcut,
    disabled,
    container,
    searchRef,
    pendingFocus,
    reduced,
    polite,
    assertive,
  }

  /** "/" focuses the search, unless focus is in a field, editable text or a menu. */
  const onPanelKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event)
    if (event.defaultPrevented || !searchShortcut || event.key !== '/') return
    if (event.metaKey || event.ctrlKey || event.altKey) return
    const target = event.target as HTMLElement
    if (target.isContentEditable || target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="menu"]')) return
    event.preventDefault()
    searchRef.current?.focus()
  }

  /** Escape in the search with text in it clears the text (ConnectAppsSearch does) rather than closing. */
  const keepOpenWhileClearing = (event: KeyboardEvent) => {
    if (event.target === searchRef.current && searchRef.current?.value) event.preventDefault()
  }

  const heading = title ?? labels.connectApps
  const body = children ?? <ConnectAppsContent />
  const titleId = React.useId()

  const inlineClose = closeButton ?? !!onOpenChange

  let panel: React.ReactNode
  if (kind === 'inline') {
    panel = (
      <div
        ref={ref}
        role="region"
        aria-labelledby={titleId}
        {...props}
        data-slot="connect-apps"
        data-connect-apps=""
        data-shell="inline"
        onKeyDown={onPanelKeyDown}
        className={cn(
          'relative flex w-[672px] max-w-full flex-col overflow-clip rounded-2xl border border-border-subtle bg-bg-popover',
          className,
        )}
      >
        <div data-slot="connect-apps-header" className="flex min-h-6 shrink-0 items-center px-4 pt-4 pb-3">
          <h2
            id={titleId}
            // Clear of the close button.
            className={cn('min-w-0 flex-1 truncate text-base leading-5 font-medium tracking-normal text-text-default', inlineClose && 'pe-8')}
          >
            {heading}
          </h2>
        </div>
        {inlineClose && (
          // The Dialog's close button, same look and place; in place it only reports the close.
          <Button
            variant="tertiary"
            size="xl"
            iconOnly
            aria-label={labels.close}
            className="absolute end-[7px] top-[7px] rounded-lg"
            // Straight to the app: in place nothing is open to close, so setOpen(false) would be a no-op.
            onClick={() => onOpenChange?.(false)}
          >
            <CloseIcon />
          </Button>
        )}
        {body}
        <LiveRegions />
      </div>
    )
  } else {
    const triggerNode = trigger === undefined ? <ConnectAppsTrigger /> : trigger
    if (kind === 'dialog') {
      panel = (
        <DialogRoot open={isOpen} onOpenChange={setOpen}>
          {triggerNode != null && triggerNode !== false ? <DialogTrigger asChild>{triggerNode}</DialogTrigger> : null}
          <DialogContent
            ref={ref}
            {...props}
            // DialogContent sets its own data-slot, so Connect apps marks its panel with this.
            data-connect-apps=""
            data-shell="dialog"
            container={container}
            closeButton={closeButton ?? true}
            onKeyDown={onPanelKeyDown}
            onOpenAutoFocus={(event) => {
              event.preventDefault()
              searchRef.current?.focus()
            }}
            onEscapeKeyDown={keepOpenWhileClearing}
            className={cn('h-[min(640px,100%)] w-[672px] max-w-full', className)}
          >
            <DialogHeader data-slot="connect-apps-header" className="pb-3">
              {/* Clear of the close button. */}
              <div className={cn('flex min-h-6 min-w-0 items-center', closeButton !== false && 'pe-8')}>
                <DialogTitle className="min-w-0 flex-1 truncate pe-0 leading-5">{heading}</DialogTitle>
              </div>
              <DialogDescription className="sr-only">{labels.connectAppsDescription}</DialogDescription>
            </DialogHeader>
            {body}
            <LiveRegions />
          </DialogContent>
        </DialogRoot>
      )
    } else {
      panel = (
        <Sheet
          ref={ref}
          {...props}
          // Sheet sets its own data-slot, so Connect apps marks its panel with this.
          data-connect-apps=""
          data-shell="sheet"
          side="bottom"
          open={isOpen}
          onOpenChange={setOpen}
          title={heading}
          description={<span className="sr-only">{labels.connectAppsDescription}</span>}
          trigger={triggerNode}
          container={container}
          onKeyDown={onPanelKeyDown}
          // On a phone focus goes to the panel (tabIndex -1), not the grip's Close button or the
          // search, so the keyboard doesn't cover the sheet.
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            ;(event.currentTarget as HTMLElement).focus()
          }}
          onEscapeKeyDown={keepOpenWhileClearing}
          className={cn('h-[85%]', className)}
        >
          {body}
          <LiveRegions />
        </Sheet>
      )
    }
  }

  return <ConnectAppsContext.Provider value={ctx}>{panel}</ConnectAppsContext.Provider>
}

/** The polite region (counts, connected, disconnected) and the assertive one (failures). */
function LiveRegions() {
  const { polite, assertive } = useConnectApps('ConnectApps')
  return (
    <>
      <div data-slot="connect-apps-status" role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {polite.text ? <span key={polite.key}>{polite.text}</span> : null}
      </div>
      <div data-slot="connect-apps-alert" aria-live="assertive" aria-atomic="true" className="sr-only">
        {assertive.text ? <span key={assertive.key}>{assertive.text}</span> : null}
      </div>
    </>
  )
}

/* ---------- trigger ---------- */

export type ConnectAppsTriggerProps = ButtonProps

/**
 * The default trigger: a secondary Button saying "Connect apps", disabled by ConnectApps'
 * `disabled`. Pass it (or your own Button) as `trigger`; it opens the dialog from there.
 *
 * Other props, `ref` included, go to the Button.
 */
export function ConnectAppsTrigger({ children, disabled, ...props }: ConnectAppsTriggerProps) {
  const ctx = useConnectApps('ConnectAppsTrigger')
  return (
    // data-slot after the props: DialogTrigger's asChild passes its own, which would win otherwise.
    <Button variant="secondary" disabled={disabled ?? ctx.disabled} {...props} data-slot="connect-apps-trigger">
      {children ?? ctx.labels.connectApps}
    </Button>
  )
}

/* ---------- content ---------- */

export interface ConnectAppsContentProps extends React.ComponentProps<'div'> {
  /** Replaces the search, filters and list. */
  children?: React.ReactNode
}

/**
 * The panel's body: the search, the filters and the list, which scrolls on its own under them.
 * ConnectApps renders it unless given children.
 *
 * Other props, `ref` included, go to its root.
 */
export function ConnectAppsContent({ children, className, ...props }: ConnectAppsContentProps) {
  const { shell } = useConnectApps('ConnectAppsContent')
  return (
    <div
      data-slot="connect-apps-content"
      className={cn(
        '@container flex min-h-0 flex-1 flex-col gap-3',
        // The Sheet pads itself; 4px in keeps the rows' focus rings clear of its scroller's edge.
        shell === 'sheet' ? 'px-1 pt-1' : 'px-4 pt-1',
        className,
      )}
      {...props}
    >
      {children ?? (
        <>
          <ConnectAppsSearch />
          <ConnectAppsFilters />
          <ConnectAppsList />
        </>
      )}
    </div>
  )
}

/* ---------- search ---------- */

export interface ConnectAppsSearchProps extends React.ComponentProps<'div'> {}

/**
 * The search field (`type="search"`, named "Search across apps and skills"), with "/" as its
 * hint while the shortcut is on, and ConnectApps' `toolbarAction` beside it (under it in the
 * Sheet, so the field keeps the width). Escape with text in the field clears it, and the dialog
 * stays open; with the field empty Escape closes as usual.
 *
 * Other props, `ref` included, go to the row around them.
 */
export function ConnectAppsSearch({ className, ...props }: ConnectAppsSearchProps) {
  const { labels, shell, query, setQuery, searchRef, searchShortcut, toolbarAction } = useConnectApps('ConnectAppsSearch')
  const narrow = shell === 'sheet'
  return (
    <div
      data-slot="connect-apps-search"
      className={cn('flex shrink-0 gap-2', narrow ? 'flex-col items-start' : 'items-center', className)}
      {...props}
    >
      <Input
        ref={searchRef}
        type="search"
        size="lg"
        wrapperClassName={cn('min-w-0', narrow ? 'w-full' : 'flex-1')}
        leadingIcon={<Search />}
        aria-label={labels.searchAppsAndSkills}
        placeholder={labels.searchAppsAndSkills}
        aria-keyshortcuts={searchShortcut ? '/' : undefined}
        // A visual hint only; the field's aria-keyshortcuts says it.
        trailingText={searchShortcut ? <span aria-hidden>/</span> : undefined}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || !event.currentTarget.value) return
          // The shell already kept itself open (onEscapeKeyDown); nothing outside closes on it either.
          event.preventDefault()
          event.stopPropagation()
          setQuery('')
        }}
      />
      {toolbarAction}
    </div>
  )
}

/* ---------- filters ---------- */

export interface ConnectAppsFiltersProps extends React.ComponentProps<'div'> {}

/**
 * The filter chips, on one line in every shell: a radiogroup of the connected pill (while anything
 * is connected, or while it is picked) and a divider, then All and as many categories as fit (at
 * most `visibleCategoryCount - 1`); then the More menu for the rest, which opens under its own end.
 * The pill, the divider and All always show. The fit is measured on an invisible copy of every chip
 * and again whenever the row or the chips change size; until then (on the server, or with no
 * layout) it shows up to the cap and clips what doesn't fit. The picked chip is the tab stop (All
 * when the pick is in More); arrows, Home and End move focus across every radio, the pill
 * included, Enter or Space picks.
 *
 * Other props, `ref` included, go to the row around them.
 */
export function ConnectAppsFilters({ className, ref, ...props }: ConnectAppsFiltersProps) {
  const { labels, visibleCategories, overflowCategories, category, setCategory, container, connectedItems, showConnected } =
    useConnectApps('ConnectAppsFilters')
  const count = connectedItems.length
  // Kept while picked at 0, so the tab stop doesn't vanish under focus.
  const pill = count > 0 || category === 'connected'
  const all = [...visibleCategories, ...overflowCategories]
  const cap = visibleCategories.length
  const pick = all.findIndex((c) => c.id === category)
  // How many categories fit after All; undefined until measured.
  const [fit, setFit] = React.useState<number>()
  const shown = fit ?? cap
  const lead: ConnectAppsCategory[] = [
    ...(pill ? [{ id: 'connected', label: labels.connectedCount(count) }] : []),
    { id: 'all', label: labels.allCategories },
  ]
  const radios = [...lead, ...all.slice(0, shown)]
  const menu = all.slice(shown)
  const overflowPick = pick >= shown ? all[pick] : undefined
  const refs = React.useRef<(HTMLButtonElement | null)[]>([])
  const rowRef = React.useRef<HTMLDivElement>(null)
  const copyRef = React.useRef<HTMLDivElement>(null)
  const checked = radios.findIndex((radio) => radio.id === category)
  const stop = checked >= 0 ? checked : pill ? 1 : 0

  React.useLayoutEffect(() => {
    const row = rowRef.current
    const copy = copyRef.current
    if (!row || !copy) return
    const measure = () => {
      const width = (key: string) => copy.querySelector(`[data-m="${key}"]`)?.getBoundingClientRect().width ?? 0
      const room = row.getBoundingClientRect().width
      // No layout (hidden, or not in a browser): keep the cap.
      if (!room) return setFit(undefined)
      const gap = parseFloat(getComputedStyle(copy).columnGap) || 0
      let used = width('lead')
      let next = 0
      for (let k = 0; k <= cap; k++) {
        if (k) used += gap + width(`c${k - 1}`)
        // More, if anything is left for it, named after the pick when the pick is in it.
        const more = k < all.length ? gap + width(pick >= k ? `m${pick}` : 'more') : 0
        if (used + more <= room + 0.5) next = k
      }
      setFit(next)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    // The row's width, and the copy's, which changes with the labels, the count and the font.
    const observer = new ResizeObserver(measure)
    observer.observe(row)
    observer.observe(copy)
    return () => observer.disconnect()
  }, [cap, all.length, pick])

  function onKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl'
    const last = radios.length - 1
    const next = (
      {
        ArrowRight: rtl ? index - 1 : index + 1,
        ArrowLeft: rtl ? index + 1 : index - 1,
        ArrowDown: index + 1,
        ArrowUp: index - 1,
        Home: 0,
        End: last,
      } as Record<string, number>
    )[event.key]
    if (next === undefined) return
    event.preventDefault()
    refs.current[(next + radios.length) % radios.length]?.focus()
  }

  const face = (radio: ConnectAppsCategory) =>
    radio.id === 'connected' && count ? (
      <>
        <span aria-hidden className="-ms-1 me-1.5 flex items-center">
          {connectedItems.slice(0, 3).map((item, n) => (
            <span
              key={item.id}
              // The first on top, each over the next by 4px.
              style={{ zIndex: 3 - n }}
              className="relative grid size-4 shrink-0 place-items-center rounded-sm border border-border-default bg-bg-card not-first:-ms-1 [&>*]:block [&>img]:size-3 [&>svg]:size-3"
            >
              {item.logo}
            </span>
          ))}
        </span>
        {radio.label}
      </>
    ) : (
      radio.label
    )
  const moreFace = (picked?: ConnectAppsCategory) => (
    <>
      {picked ? picked.label : labels.moreCategories}
      {picked ? (
        <>
          {' '}
          <span className="sr-only">{labels.selected}</span>
        </>
      ) : null}
      {/* After a picked category the space before "selected" already sets it off. Up while the menu is open. */}
      <NavArrowDown
        aria-hidden
        className={cn('-me-1 size-4 text-text-muted [stroke-width:1.875] group-data-[state=open]/chip:rotate-180', !picked && 'ms-1')}
      />
    </>
  )

  return (
    <div
      ref={(node) => {
        rowRef.current = node
        setRef(ref, node)
      }}
      data-slot="connect-apps-filters"
      className={cn('relative flex shrink-0 flex-nowrap items-center gap-2', className)}
      {...props}
    >
      <div
        role="radiogroup"
        aria-label={labels.categories}
        // One line; padded so the focus ring isn't cut, and clipping what doesn't fit until measured.
        className="-m-1 flex min-w-0 flex-1 flex-nowrap items-center gap-2 overflow-hidden p-1"
      >
        {radios.map((radio, i) => {
          const connected = radio.id === 'connected'
          return (
            <React.Fragment key={radio.id}>
              <Chip
                ref={(el) => {
                  refs.current[i] = el
                }}
                role="radio"
                // Chip keeps its own data-slot; this marks the pill.
                data-connected={connected ? '' : undefined}
                aria-label={
                  connected
                    ? labels.connectedSummary(
                        count,
                        connectedItems.map((item) => item.name),
                      )
                    : undefined
                }
                selected={radio.id === category}
                tabIndex={i === stop ? 0 : -1}
                onClick={connected ? showConnected : () => setCategory(radio.id)}
                onKeyDown={(event) => onKeyDown(event, i)}
              >
                {face(radio)}
              </Chip>
              {connected ? <Separator orientation="vertical" className="my-1" /> : null}
            </React.Fragment>
          )
        })}
      </div>
      {menu.length ? (
        <div data-slot="connect-apps-more" className="flex shrink-0">
          <DropdownMenu
            container={container}
            align="end"
            aria-label={labels.categories}
            trigger={<Chip selected={!!overflowPick}>{moreFace(overflowPick)}</Chip>}
          >
            <DropdownMenuRadioGroup value={category} onValueChange={setCategory}>
              {menu.map((c) => (
                <DropdownMenuRadioItem key={c.id} value={c.id} label={c.label} />
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenu>
        </div>
      ) : null}
      {/* The measuring copy: every chip at its own width, More under each name it can take. */}
      <div aria-hidden inert className="pointer-events-none invisible absolute inset-x-0 top-0 h-0 overflow-hidden">
        <div ref={copyRef} data-slot="connect-apps-filters-copy" className="flex w-max items-center gap-2">
          <div data-m="lead" className="flex items-center gap-2">
            {lead.map((radio) => (
              <React.Fragment key={radio.id}>
                <Chip tabIndex={-1}>{face(radio)}</Chip>
                {radio.id === 'connected' ? <Separator orientation="vertical" className="my-1" /> : null}
              </React.Fragment>
            ))}
          </div>
          {all.slice(0, cap).map((c, i) => (
            <Chip key={c.id} data-m={`c${i}`} tabIndex={-1}>
              {c.label}
            </Chip>
          ))}
          <Chip data-m="more" tabIndex={-1}>
            {moreFace()}
          </Chip>
          {all.map((c, i) => (
            <Chip key={c.id} data-m={`m${i}`} tabIndex={-1}>
              {moreFace(c)}
            </Chip>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ---------- list ---------- */

export interface ConnectAppsListProps extends Omit<React.ComponentProps<'div'>, 'children'> {}

/**
 * The list under the search and filters, scrolling on its own: skeletons while loading; with no
 * search and All, the sections; otherwise one "Results" list of everything the search and filter
 * find, or the empty state with Clear filters. Use it in a composed body to keep filtering; a
 * `ConnectAppsSection` alone always lists its whole section.
 *
 * Other props, `ref` included, go to its root.
 */
export function ConnectAppsList({ className, ...props }: ConnectAppsListProps) {
  const ctx = useConnectApps('ConnectAppsList')
  const { shell, loading, filtersActive, filtered, sections, itemsBySection, labels, items } = ctx
  let content: React.ReactNode
  if (loading) content = <LoadingRows />
  else if (filtersActive) {
    content = filtered.length ? (
      <SectionView section={{ id: RESULTS_SECTION, label: labels.results }} items={filtered} showAll count={filtered.length} />
    ) : (
      <Empty />
    )
  } else if (!items.length) content = <Empty />
  else content = sections.map((section) => <SectionView key={section.id} section={section} items={itemsBySection.get(section.id) ?? []} />)

  return (
    <div
      data-slot="connect-apps-results"
      aria-busy={loading || undefined}
      className={cn(
        'flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto pt-1',
        // Padded over the panel's edge, so focus rings at the edges aren't cut.
        shell === 'sheet' ? '-mx-1 px-1 pb-1' : '-mx-4 px-4 pb-4',
        className,
      )}
      {...props}
    >
      {content}
    </div>
  )
}

function LoadingRows() {
  const { shell } = useConnectApps('ConnectApps')
  return (
    <div data-slot="connect-apps-loading" className={cn('grid gap-2', shell !== 'sheet' && '@lg:grid-cols-2')}>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-lg border border-border-default px-3 py-2">
          <Skeleton shape="rect" className="size-8 rounded-lg" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="w-24" />
            <Skeleton className="w-40" />
          </div>
          <Skeleton shape="rect" className="h-7 w-18" />
        </div>
      ))}
    </div>
  )
}

function Empty() {
  const { labels, query, filtersActive, clearFilters } = useConnectApps('ConnectApps')
  const q = query.trim()
  return (
    <div data-slot="connect-apps-empty" className="flex flex-1 items-center justify-center py-6">
      <EmptyState
        className="max-w-full"
        icon={<Search />}
        title={q ? labels.noResultsFor(q) : labels.noAppsFound}
        description={filtersActive ? labels.noAppsDescription : undefined}
        actions={
          filtersActive ? (
            <Button variant="secondary" onClick={clearFilters}>
              {labels.clearFilters}
            </Button>
          ) : undefined
        }
      />
    </div>
  )
}

export interface ConnectAppsSectionProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  /** The section: its heading, and how many rows show before "View all". */
  section: ConnectAppsSection
  /** Its rows. Defaults to the items whose `section` is this one's `id`. */
  items?: ConnectAppsItem[]
}

/**
 * A titled list of rows: the heading, "View all" while rows are left out, and the list (two
 * columns wide, one in the Sheet), named by the heading. Nothing when it has no rows. It shows
 * its section unfiltered, whatever the search and the category; `ConnectAppsList` is the part
 * that follows them.
 *
 * Other props, `ref` included, go to its root.
 */
export function ConnectAppsSection({ section, items, ...props }: ConnectAppsSectionProps) {
  const ctx = useConnectApps('ConnectAppsSection')
  return <SectionView section={section} items={items ?? ctx.itemsBySection.get(section.id) ?? []} {...props} />
}

interface SectionViewProps extends ConnectAppsSectionProps {
  items: ConnectAppsItem[]
  /** Results: every row, no View all. */
  showAll?: boolean
  /** Shown after the heading. */
  count?: number
}

function SectionView({ section, items, showAll = false, count, className, ...props }: SectionViewProps) {
  const ctx = useConnectApps('ConnectAppsSection')
  const { labels, expanded, expand, shell, reduced, pendingFocus } = ctx
  const headingId = React.useId()
  const listRef = React.useRef<HTMLUListElement>(null)
  const featured = showAll ? Infinity : (section.featuredCount ?? DEFAULT_FEATURED)
  const isExpanded = showAll || expanded.includes(section.id)
  const shown = isExpanded ? items : items.slice(0, featured)
  const hasMore = !isExpanded && items.length > featured
  // Set by View all: the rows it adds fade in, and the first of them takes focus from the button that goes away.
  const [revealed, setRevealed] = React.useState(false)
  const focusRow = React.useRef<number | null>(null)

  React.useLayoutEffect(() => {
    const list = listRef.current
    if (focusRow.current !== null && isExpanded) {
      focusRowAction(list?.children[focusRow.current])
      focusRow.current = null
    }
    // A row with focus left this list: its neighbour takes it.
    const pending = pendingFocus.current
    if (pending && list && pending.list === list) {
      pendingFocus.current = null
      if (!focusRowAction(list.children[pending.index] ?? list.children[pending.index - 1])) ctx.searchRef.current?.focus()
    }
  })

  if (!items.length) return null
  return (
    <div data-slot="connect-apps-section" data-section={section.id} className={cn('flex flex-col gap-1', className)} {...props}>
      <div className="flex min-h-6 items-center gap-2">
        <h3 id={headingId} className="text-sm leading-5 font-medium text-text-default">
          {section.label}
        </h3>
        {count !== undefined ? <span className="text-sm leading-5 text-text-muted">{labels.resultsCount(count)}</span> : null}
        {hasMore ? (
          <Button
            variant="tertiary"
            size="xs"
            className="ms-auto"
            aria-label={labels.viewAllIn(section.label)}
            onClick={() => {
              focusRow.current = featured
              setRevealed(true)
              expand(section.id)
            }}
          >
            {labels.viewAll}
          </Button>
        ) : null}
      </div>
      <ul
        ref={listRef}
        data-slot="connect-apps-list"
        aria-labelledby={headingId}
        className={cn('grid gap-2', shell !== 'sheet' && '@lg:grid-cols-2')}
      >
        {shown.map((item, i) => (
          <ConnectAppsItem key={item.id} item={item} data-reveal={revealed && !reduced && i >= featured ? '' : undefined} />
        ))}
      </ul>
    </div>
  )
}

/* ---------- row ---------- */

export interface ConnectAppsItemProps extends Omit<React.ComponentProps<'li'>, 'children'> {
  /** The app or skill on this row. */
  item: ConnectAppsItem
}

/**
 * One row (`li`, so put it in a `ul`): the logo on its tile, the name, a muted description and
 * the action for its status. Focus stays on the action as it changes from Connect to Connected
 * and back.
 *
 * Other props, `ref` included, go to the `li`.
 */
export function ConnectAppsItem({ item, className, ref, ...props }: ConnectAppsItemProps) {
  const ctx = useConnectApps('ConnectAppsItem')
  const { labels } = ctx
  const view = ctx.viewOf(item)
  const { status } = view
  const errorId = React.useId()
  const liRef = React.useRef<HTMLLIElement | null>(null)
  const actionRef = React.useRef<HTMLDivElement>(null)
  /** Focus was on the action, so it follows the action when the control is swapped. */
  const focusIn = React.useRef(false)
  const [menuOpen, setMenuOpen] = React.useState(false)

  const settings = item.action === 'settings'
  const menu = !settings && (status === 'connected' || (status === 'disconnecting' && !view.retry))
  const mode = settings ? 'settings' : menu ? 'menu' : 'button'

  // The control changed under focus (Connect became the Connected menu, or back): focus the new one.
  React.useLayoutEffect(() => {
    const wrap = actionRef.current
    if (!focusIn.current || !wrap) return
    const active = document.activeElement
    if (active && wrap.contains(active)) return
    if (active && active !== document.body && !active.matches('[data-connect-apps]')) return
    wrap.querySelector<HTMLElement>('button, a')?.focus()
  }, [mode])

  // Going away with focus in it (Disconnect under the Connected filter): the list moves focus to a neighbour.
  const pendingFocus = ctx.pendingFocus
  React.useLayoutEffect(
    () => () => {
      const li = liRef.current
      const list = li?.parentElement
      const active = document.activeElement
      // Focus in the row, or still in its menu (a quick Disconnect settles before the menu hands focus back).
      const held = li?.contains(active) || (focusIn.current && (!active || active === document.body || !!active.closest('[role="menu"]')))
      if (li && list && held) pendingFocus.current = { list, index: [...list.children].indexOf(li) }
    },
    [pendingFocus],
  )

  const error = status === 'error'
  const failedText = view.op === 'disconnect' ? labels.disconnectFailed(item.name) : labels.connectFailed(item.name)

  let action: React.ReactNode
  if (settings) {
    action = (
      <Button variant="secondary" aria-label={labels.openSettingsFor(item.name)} onClick={() => ctx.openSettings(item)}>
        {labels.openSettings}
      </Button>
    )
  } else if (menu) {
    const busy = status === 'disconnecting'
    const manage = !!(ctx.onManage || item.href)
    if (!manage && !ctx.canDisconnect) {
      action = (
        <span className="inline-flex h-control-height items-center gap-1.5 px-2.5 text-sm font-medium text-text-default [&_svg]:size-icon-size [&_svg]:text-status-green-fg">
          <Check aria-hidden />
          {labels.connected}
        </span>
      )
    } else {
      action = (
        <DropdownMenu
          // A spinning trigger stays shut: Radix opens on pointerdown, which `loading` doesn't stop.
          open={menuOpen && !busy}
          onOpenChange={(next) => setMenuOpen(busy ? false : next)}
          align="end"
          container={ctx.container}
          trigger={
            <Button
              variant="secondary"
              loading={busy}
              aria-label={busy ? labels.disconnectingItem(item.name) : labels.connectedItem(item.name)}
              // Green over the Button's muted icon colour, which selects every svg in it.
              className="[&_[data-slot=connect-apps-check]]:text-status-green-fg"
            >
              <Check data-slot="connect-apps-check" />
              {labels.connected}
            </Button>
          }
        >
          {manage ? (
            item.href ? (
              <DropdownPrimitive.Item asChild onSelect={() => ctx.onManage?.(item)}>
                <a href={item.href} data-slot="dropdown-item" className={menuItemClass}>
                  <MenuItemContent label={labels.manage} />
                </a>
              </DropdownPrimitive.Item>
            ) : (
              <DropdownMenuItem label={labels.manage} onSelect={() => ctx.onManage?.(item)} />
            )
          ) : null}
          {ctx.canDisconnect ? <DropdownMenuItem label={labels.disconnect} onSelect={() => ctx.run(item, 'disconnect')} /> : null}
        </DropdownMenu>
      )
    }
  } else {
    // One Button from Connect through Connecting, Retry and back, so focus never leaves it.
    const spinning = status === 'connecting' || status === 'disconnecting'
    const retry = error || view.retry
    const op: Op = error ? (view.op ?? 'connect') : status === 'disconnecting' ? 'disconnect' : 'connect'
    const name = spinning
      ? status === 'connecting'
        ? labels.connectingItem(item.name)
        : labels.disconnectingItem(item.name)
      : error
        ? op === 'disconnect'
          ? labels.retryDisconnecting(item.name)
          : labels.retryConnecting(item.name)
        : labels.connectItem(item.name)
    action = (
      <Button
        variant="secondary"
        loading={spinning}
        aria-label={name}
        aria-describedby={error ? errorId : undefined}
        onClick={() => ctx.run(item, op)}
      >
        {retry ? labels.retry : labels.connect}
      </Button>
    )
  }

  return (
    <li
      ref={(node) => {
        liRef.current = node
        setRef(ref, node)
      }}
      data-slot="connect-apps-item"
      data-status={status}
      data-kind={item.kind ?? 'app'}
      className={cn(
        // A card, filled on hover like Free's interactive List rows.
        'flex min-w-0 items-center gap-3 rounded-lg border border-border-default px-3 py-2',
        'transition-colors duration-(--duration-fast) ease-(--ease-out) hover:bg-bg-hover',
        className,
      )}
      {...props}
    >
      <span
        data-slot="connect-apps-logo"
        aria-hidden
        // The card's own edge and fill (none: the panel shows through, and the hover fill with it).
        className="grid size-8 shrink-0 place-items-center rounded-lg border border-border-default [&>*]:block [&>img]:size-5 [&>svg]:size-5"
      >
        {item.logo}
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-sm leading-5 font-medium text-text-default">{item.name}</span>
          {item.kind === 'skill' ? <Badge size="sm">{labels.skill}</Badge> : null}
        </div>
        {error ? (
          <span id={errorId} className="truncate text-sm leading-5 text-text-destructive">
            {failedText}
          </span>
        ) : item.description ? (
          <span className="truncate text-sm leading-5 text-text-muted">{item.description}</span>
        ) : null}
      </div>
      <div
        ref={actionRef}
        data-slot="connect-apps-action"
        className="ms-auto flex shrink-0"
        onFocus={() => {
          focusIn.current = true
        }}
        onBlur={(event) => {
          const next = event.relatedTarget as Node | null
          if (next && event.currentTarget.contains(next)) return
          if (next) {
            focusIn.current = false
            return
          }
          // Nothing took focus: a real blur if the control is still there, its swap if it's gone.
          const control = event.target
          queueMicrotask(() => {
            if (control.isConnected) focusIn.current = false
          })
        }}
      >
        {action}
      </div>
    </li>
  )
}
