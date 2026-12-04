'use client'

import * as React from 'react'
import { cn } from '../lib/utils'
import { Badge } from './badge'
import { Dot } from './dot'
import { useSatinLabels } from './labels'

/**
 * Notification: something the app did or heard about, as a card in a panel or a corner of the
 * page, or as a row in a notification list. It stays until it's dismissed; for a passing message
 * use Toast.
 *
 * - `media` in a 40px slot: an Avatar (`size={40}`), an app icon or an image.
 * - A 14px medium `title` (13px in `variant="plain"`) over a 13px muted `description`, each cut to one line (both
 *   to two in `variant="plain"`).
 * - On the title row, after the title: `badge` (a string becomes a small rounded neutral Badge, or
 *   pass your own), then `time` (a RelativeTime, 12px in `variant="plain"`), then the `unread` dot.
 *   A read notification (`unread={false}`) has a muted title.
 * - `actions` after the text, its own controls (a DropdownMenu `⋯`).
 * - `onDismiss` adds a round close button. On a card its centre sits on the top-right corner,
 *   half over the card's edge, and shows on hover and while focus is inside (always on touch
 *   screens, which can't hover); `dismissVisibility="always"` keeps it on.
 * - On a plain row, `actions` and the close button are one cluster at the end of the row. It
 *   shows on hover, on keyboard focus in the row and while a menu of its own is open, laid over
 *   the end of the title row on the row's hover colour, so the title keeps the whole width while
 *   it's hidden. On touch screens, and with `dismissVisibility="always"`, it stays on and the row
 *   makes room for it.
 * - `stacked` draws up to two plain cards peeking 8px below a card, for a group shown folded. For
 *   real notifications that unfold, put them in a `NotificationStack`.
 *
 * `variant="card"` (default) is the popover surface with an edge and a shadow. `variant="plain"`
 * has none of them, for rows in a list or a panel: 12px across, 10px down, radius-lg.
 *
 * With `href` the title is a link, with `onClick` (and no `href`) a button, and its ::after
 * stretches over the whole notification, so the notification is the target: hover and pressed
 * colours, a pointer and the focus ring around it. `actions` and the close button sit above it and
 * stay their own controls. The link or button is named by the title and described by the unread
 * dot, the description and the time.
 *
 * The root is an `article` named by the title and described by the description. It is not a
 * live region: when a new one should be read out, announce it from the app (or use Toast).
 * Other props, `ref` included, go to the `article`.
 */
export interface NotificationProps extends Omit<React.ComponentProps<'article'>, 'title' | 'onClick'> {
  title: React.ReactNode
  /** Under the title, muted: one line on a card, up to two on a plain row, cut with an ellipsis. */
  description?: React.ReactNode
  /** The picture on the left: an Avatar at size 40, an app icon or an image. */
  media?: React.ReactNode
  /** On the right of the title. A string becomes a small rounded neutral Badge. */
  badge?: React.ReactNode
  /**
   * `card` (default): the popover surface with an edge and a shadow. `plain`: no surface, 12px by
   * 10px padding and radius-lg, for rows in a list; the title and description each wrap to two lines, and
   * `actions` and the close button show over the end of the row on hover or focus. `stacked` is
   * ignored.
   */
  variant?: 'card' | 'plain'
  /**
   * When it happened, at the end of the title row after the badge: a RelativeTime, or a `time` of
   * your own. It describes the link or button.
   */
  time?: React.ReactNode
  /**
   * An 8px sky Dot named "Unread" (`unread` in SatinLabels) at the end of the title row, after the
   * time. `false` keeps its place, invisible and hidden from screen readers, and mutes the title, so
   * marking it read fades the dot out without moving anything; leave it out (`undefined`) for no dot.
   */
  unread?: boolean
  /** Makes the title a link whose target covers the whole notification. */
  href?: string
  /**
   * Without `href`, makes the title a button whose target covers the whole notification; with
   * `href`, runs on the link's click before it's followed. It goes to that link or button, not the
   * `article`, so the event's target is it, and presses on `actions` and the close button don't
   * reach it.
   */
  onClick?: React.MouseEventHandler<HTMLElement>
  /** After the text, above the link's target, so they stay their own controls: a DropdownMenu `⋯`. */
  actions?: React.ReactNode
  /** Plain cards peeking below it, for a folded group: 0, 1 or 2. Ignored inside a NotificationStack and on a plain row. */
  stacked?: 0 | 1 | 2
  /** Shows the close button (on the top-right corner of a card, at the end of a plain row); called when it is pressed. */
  onDismiss?: () => void
  /**
   * `hover` (default) shows the close button on hover and focus, `always` keeps it on. On a plain
   * row it applies to `actions` too, and `always` makes room for them at the end of the row.
   */
  dismissVisibility?: 'hover' | 'always'
  /**
   * The close button's accessible name, for what dismissing does here ("Archive"). Defaults to
   * `dismiss` in SatinLabels ("Dismiss").
   */
  dismissLabel?: string
}

/** How far each card behind peeks out, px, how much narrower it is per step back, the gap unfolded. */
const PEEK = 8
const SCALE_STEP = 0.05
const GAP = 8
/** Cards that show folded: the front one and two behind it. */
const DEPTH = 3
/** A card with a title and description, until it has been measured. */
const FALLBACK_HEIGHT = 66
/** Unfold, fold and re-stack, ms, on the kit's ease-out, as in Toast. */
const MOTION_MS = 500
const ease = 'var(--ease-out)'

const surface = 'rounded-2xl border border-border-subtle bg-bg-popover'

/** What a NotificationStack tells each card in it. */
type StackItem = {
  /** Cut to this height (the front card's) while it waits behind; undefined is its own. */
  height?: number
  /** Folded, the cards behind show only their surface. */
  contentVisible: boolean
  /** Reports the card's own height, content plus padding and border. */
  onMeasure: (height: number) => void
}
const StackItemContext = React.createContext<StackItem | null>(null)

/** The close button's 12px X, the close glyph at 1.25. */
function DismissGlyph() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M4.50551 11.4951L8.0006 8M8.0006 8L11.4957 4.50491M8.0006 8L4.50551 4.50491M8.0006 8L11.4957 11.4951"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function Notification({
  title,
  description,
  media,
  badge,
  variant = 'card',
  time,
  unread,
  href,
  onClick,
  actions,
  stacked = 0,
  onDismiss,
  dismissVisibility = 'hover',
  dismissLabel,
  className,
  style,
  ...props
}: NotificationProps) {
  const labels = useSatinLabels()
  const item = React.useContext(StackItemContext)
  const id = React.useId()
  const titleId = `${id}-title`
  const descriptionId = `${id}-description`
  const timeId = `${id}-time`
  const unreadId = `${id}-unread`
  const plain = variant === 'plain'
  const behind = item || plain ? 0 : Math.max(0, Math.min(2, stacked))
  const hidden = item ? !item.contentVisible : false
  const interactive = href != null || onClick != null
  const hasControls = actions != null || onDismiss != null
  // A plain row's controls lie over the end of the row while shown, unless they always show.
  const overlay = plain && hasControls && dismissVisibility === 'hover' && !hidden

  // Inside a stack, report the card's own height whatever the stack cuts it to.
  const onMeasure = item?.onMeasure
  const measured = React.useCallback(
    (node: HTMLDivElement | null) => {
      if (!node || !onMeasure) return
      const card = node.parentElement as HTMLElement
      const report = () => {
        const cs = getComputedStyle(card)
        const chrome = ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'].reduce((t, k) => t + parseFloat(cs[k as 'paddingTop']), 0)
        // Unrounded (offsetHeight rounds) and from layout, not a rect: the cards behind are scaled.
        // motion-allow: offsetHeight only where computed style has no height (jsdom)
        onMeasure((parseFloat(getComputedStyle(node).height) || node.offsetHeight) + chrome)
      }
      report()
      const observer = new ResizeObserver(report)
      observer.observe(node)
      return () => observer.disconnect()
    },
    [onMeasure],
  )

  // The link or button is the title; its ::after stretches over the article (the nearest
  // positioned box, so the card's clip doesn't cut it) and draws the focus ring there.
  const badgeNode =
    badge == null ? null : typeof badge === 'string' ? (
      <Badge size="sm" shape="rounded" className="shrink-0 bg-component-notification-badge-bg">
        {badge}
      </Badge>
    ) : (
      badge
    )
  const dotFade = 'transition-opacity duration-(--duration-base) ease-(--ease-out)'
  const describedBy = [unread === true && unreadId, description ? descriptionId : false, time != null && timeId].filter(Boolean).join(' ')
  const target = cn(
    // Plain rows let the title take two lines (a 380px panel or a phone has no room for one); cards keep one.
    plain ? 'outline-none after:absolute after:inset-0' : 'block truncate outline-none after:absolute after:inset-0',
    'satin-focus:after:outline-2 satin-focus:after:outline-solid satin-focus:after:outline-action-focus-ring',
    plain ? 'after:rounded-lg satin-focus:after:-outline-offset-2' : 'after:rounded-2xl satin-focus:after:outline-offset-2',
  )
  const titleNode =
    href != null ? (
      <a
        href={href}
        data-slot="notification-target"
        aria-describedby={describedBy || undefined}
        onClick={onClick}
        className={cn(target, 'text-inherit no-underline')}
      >
        {title}
      </a>
    ) : onClick ? (
      <button
        type="button"
        data-slot="notification-target"
        aria-describedby={describedBy || undefined}
        onClick={onClick}
        className={cn(target, 'w-full cursor-pointer text-start')}
      >
        {title}
      </button>
    ) : (
      title
    )

  const dismiss = onDismiss && (
    <button
      type="button"
      data-slot="notification-dismiss"
      aria-label={dismissLabel ?? labels.dismiss}
      onClick={onDismiss}
      className={cn(
        'relative z-10 grid size-6 shrink-0 cursor-pointer place-items-center rounded-full text-text-muted',
        'transition-[opacity,color,background-color] duration-(--duration-fast) ease-(--ease-out)',
        'satin-focus:outline-2 satin-focus:outline-solid satin-focus:outline-offset-2 satin-focus:outline-action-focus-ring',
        plain
          ? // In the row's cluster, which shows and hides it; the row's hover is bg-hover, so its own is a step darker.
            'hover:bg-bg-pressed hover:text-text-default active:bg-bg-selected'
          : [
              // 24px, centred on the corner: half above the top edge, half past the end edge.
              'absolute end-0 top-0 -translate-y-1/2 translate-x-1/2 rtl:-translate-x-1/2',
              'border border-strong border-border-subtle bg-bg-popover [box-shadow:0_1px_3px_0_var(--effect-shadow-sm)]',
              'hover:bg-bg-hover hover:text-text-default active:bg-bg-selected',
              hidden
                ? 'opacity-0'
                : dismissVisibility === 'hover' &&
                    'opacity-0 group-focus-within/notification:opacity-100 group-hover/notification:opacity-100 [@media(hover:none)]:opacity-100',
            ],
      )}
    >
      <DismissGlyph />
    </button>
  )

  const actionsNode = actions != null && (
    // Above the stretched target, so they stay their own controls.
    <div data-slot="notification-actions" className="relative z-10 flex shrink-0 items-center gap-1">
      {actions}
    </div>
  )

  // A plain row's actions and close button, one cluster at the end. Laid over the row
  // (data-overlay), styles/components/notification.css shows and hides it and gives it the row's
  // colour; on touch screens it sits in the row.
  const controls = plain && hasControls && (
    <div
      data-slot="notification-controls"
      data-overlay={overlay || undefined}
      className={cn('z-10 flex shrink-0 items-center gap-1', !overlay && 'relative', hidden && 'opacity-0')}
    >
      {actionsNode}
      {dismiss}
    </div>
  )

  return (
    <article
      data-slot="notification"
      data-variant={variant}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      // The cards behind the front one show no content, so nothing in them can be reached.
      aria-hidden={hidden || undefined}
      inert={hidden || undefined}
      className={cn('group/notification relative isolate w-full', className)}
      // Room under it for the cards behind, so the stack doesn't overlap what follows.
      style={behind ? { marginBottom: behind * PEEK, ...style } : style}
      {...props}
    >
      {Array.from({ length: behind }, (_, i) => i + 1).map((step) => (
        <div
          key={step}
          aria-hidden
          data-slot="notification-behind"
          className={cn('absolute inset-0 origin-bottom [box-shadow:0_1px_2px_0_var(--effect-shadow-xs)]', surface)}
          style={{ zIndex: -step, transform: `translateY(${step * PEEK}px) scale(${1 - step * SCALE_STEP})` }}
        />
      ))}
      <div
        className={cn(
          'flex items-start',
          plain
            ? 'rounded-lg px-3 py-2.5'
            : [
                'overflow-clip p-3',
                surface,
                '[box-shadow:0_4px_6px_-1px_var(--effect-shadow-sm),0_2px_4px_-2px_var(--effect-shadow-sm)]',
              ],
          (interactive || overlay) && 'transition-colors duration-(--duration-fast) ease-(--ease-out)',
          // Hover anywhere on it; pressed only while the link or button is held, not its actions.
          interactive && 'hover:bg-bg-hover has-[[data-slot=notification-target]:active]:bg-bg-selected',
          // While the controls lie over the row, the row's colour is under them: on hover, on
          // keyboard focus and while their menu is open.
          overlay && 'hover:bg-bg-hover has-[[data-state=open]]:bg-bg-hover has-[:focus-visible]:bg-bg-hover',
        )}
        // motion-allow: the stack's cut to the front card's height (MOTION.md rule 1)
        style={item ? { height: item.height, transition: `height 150ms ${ease}${interactive ? `, background-color 150ms ${ease}` : ''}` } : undefined}
      >
        <div
          ref={measured}
          className={cn('flex w-full min-w-0 gap-3', plain ? 'items-start' : 'items-center')}
          style={item ? { opacity: hidden ? 0 : 1, transition: `opacity 250ms ${ease}` } : undefined}
        >
          {media && (
            <div data-slot="notification-media" className="grid size-10 shrink-0 place-items-center overflow-clip rounded-full [&>img]:size-full [&>img]:object-cover">
              {media}
            </div>
          )}
          <div className="flex min-w-0 flex-1 flex-col">
            <div className={cn('flex min-w-0 gap-2', plain ? 'items-start' : 'items-center')}>
              <p
                id={titleId}
                data-slot="notification-title"
                className={cn(
                  'min-w-0 flex-1 font-medium transition-colors duration-(--duration-base) ease-(--ease-out)',
                  // Read rows step back: the title goes muted, so unread ones stand out without the dot.
                  unread === false ? 'text-text-muted' : 'text-text-default',
                  plain ? 'line-clamp-2 text-sm leading-[18px]' : 'truncate text-base leading-5',
                )}
              >
                {titleNode}
              </p>
              {badgeNode && <span className={cn('flex shrink-0', plain && '-my-px')}>{badgeNode}</span>}
              {time != null && (
                <span
                  id={timeId}
                  data-slot="notification-time"
                  className={cn(
                    'shrink-0 whitespace-nowrap text-text-muted tabular-nums',
                    // Plain rows: a 12px time on the title's 18px line, so they share a baseline and the
                    // title keeps the width. RelativeTime sets its own size.
                    plain ? 'text-xs leading-[18px] [&>*]:text-xs [&>*]:leading-[18px]' : 'text-sm leading-5',
                  )}
                >
                  {time}
                </span>
              )}
              {unread != null && (
                // After the time, centred on the title's first line. Read, it keeps its place and
                // fades, so the time doesn't move. Not on the picture: there it reads as presence.
                <Dot
                  id={unreadId}
                  tone="sky"
                  label={unread ? labels.unread : undefined}
                  className={cn('-ms-1 size-2', plain && 'mt-[5px]', dotFade, !unread && 'opacity-0')}
                />
              )}
            </div>
            {description ? (
              <p id={descriptionId} data-slot="notification-description" className={cn('mt-0.5 text-sm leading-[18px] text-text-muted', plain ? 'line-clamp-2' : 'truncate')}>
                {description}
              </p>
            ) : null}
          </div>
          {!plain && actionsNode}
          {!overlay && controls}
        </div>
        {overlay && controls}
      </div>
      {!plain && dismiss}
    </article>
  )
}

/* ---------- the stack ---------- */

/**
 * NotificationStack: several Notifications folded into one pile that unfolds, the way Toast's
 * stack does. Pass them as children, newest first, each with a `key`.
 *
 * Folded, the first card is in front and the next two peek 8px below it, each 5% narrower, cut
 * to the front one's height with their content faded out; the rest wait behind. Hovering the
 * stack, moving focus into it, or tapping it on a touch screen unfolds it: every card one under
 * another, 8px apart at its own height, each with its own close button. Leaving it folds it again.
 * While it is folded, a tap only unfolds it: it doesn't follow the front card's link or run its
 * `onClick` (its close button and actions still work). A click from the keyboard or a screen
 * reader (no pointer, `detail` 0) goes through. Your own `onClickCapture` runs first.
 *
 * Unfolded cards spill over what follows instead of pushing it down, so the page doesn't jump;
 * the stack takes only its folded height. Leave room below it, or put it in a panel.
 *
 * Cards move as whole cards: one transform each, 500 ms on the kit's ease-out. A card that
 * leaves (its child is gone) fades out where it was while the rest move up; a new one fades in
 * at the front. Other props, `ref` included, go to the root `div`.
 */
export interface NotificationStackProps extends React.ComponentProps<'div'> {
  /** Notifications, newest first, each with a key. */
  children?: React.ReactNode
  /** Unfolded from the start and kept unfolded. */
  expanded?: boolean
}

type Entry = { key: string; element: React.ReactElement; leaving: boolean }

export function NotificationStack({ children, expanded: alwaysExpanded = false, className, style, onClickCapture, ...props }: NotificationStackProps) {
  const live = React.Children.toArray(children).filter(React.isValidElement) as React.ReactElement[]

  // A child that's gone stays one motion longer, in the place it had, to fade out.
  const [leaving, setLeaving] = React.useState<Map<string, { element: React.ReactElement; index: number }>>(() => new Map())
  const previous = React.useRef<React.ReactElement[]>([])
  React.useLayoutEffect(() => {
    const now = new Set(live.map((e) => String(e.key)))
    const gone = previous.current.map((element, index) => ({ element, index })).filter((g) => !now.has(String(g.element.key)))
    const back = [...leaving.keys()].filter((k) => now.has(k))
    if (gone.length || back.length)
      setLeaving((m) => {
        const next = new Map(m)
        for (const k of back) next.delete(k)
        for (const g of gone) next.set(String(g.element.key), g)
        return next
      })
    for (const g of gone)
      setTimeout(
        () =>
          setLeaving((m) => {
            if (!m.has(String(g.element.key))) return m
            const next = new Map(m)
            next.delete(String(g.element.key))
            return next
          }),
        MOTION_MS,
      )
    previous.current = live
    // A removed card takes focus with it, and no blur says so: hand it to the next close
    // button from the keyboard, or let the stack fold.
    const root = rootRef.current
    if (gone.length && focused && root && !root.contains(document.activeElement)) {
      const next = root.querySelector<HTMLElement>('[data-slot="notification-dismiss"]:not([inert] *)')
      if (next) next.focus()
      else setFocused(false)
    }
  })

  const entries: Entry[] = live.map((element) => ({ key: String(element.key), element, leaving: false }))
  for (const [key, { element, index }] of [...leaving.entries()].sort((a, b) => a[1].index - b[1].index))
    if (!entries.some((e) => e.key === key)) entries.splice(Math.min(index, entries.length), 0, { key, element, leaving: true })

  // Hover, focus or a tap unfolds it.
  const [hovered, setHovered] = React.useState(false)
  const [focused, setFocused] = React.useState(false)
  const [tapped, setTapped] = React.useState(false)
  const rootRef = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    if (!tapped) return
    const outside = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setTapped(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [tapped])
  const expanded = alwaysExpanded || ((hovered || focused || tapped) && live.length > 1)

  const [heights, setHeights] = React.useState<Record<string, number>>({})
  const measureFor = React.useMemo(() => {
    const cache = new Map<string, (h: number) => void>()
    return (key: string) => {
      if (!cache.has(key)) cache.set(key, (h: number) => setHeights((c) => (c[key] === h ? c : { ...c, [key]: h })))
      return cache.get(key)!
    }
  }, [])

  const heightOf = (key: string) => heights[key] ?? FALLBACK_HEIGHT
  const frontHeight = live.length ? heightOf(String(live[0].key)) : 0
  const count = Math.min(live.length, DEPTH)
  const foldedHeight = count ? frontHeight + (count - 1) * PEEK : 0
  const expandedHeight = live.reduce((t, e, i) => t + heightOf(String(e.key)) + (i ? GAP : 0), 0)

  // Px down from the top. Folded, each card behind is the front one's height scaled from its
  // bottom edge, so moving it down PEEK per step leaves PEEK of it showing under the one before.
  let slot = 0
  let y = 0
  const placed = entries.map((entry) => {
    const s = slot
    const folded = Math.min(s, DEPTH - 1)
    const place = {
      ...entry,
      slot: s,
      y: expanded ? y : folded * PEEK,
      scale: expanded ? 1 : 1 - folded * SCALE_STEP,
      beyond: !expanded && s >= DEPTH,
    }
    if (!entry.leaving) {
      y += heightOf(entry.key) + GAP
      slot += 1
    }
    return place
  })

  return (
    <div
      ref={rootRef}
      data-slot="notification-stack"
      data-expanded={expanded || undefined}
      className={cn('relative isolate w-full', className)}
      style={{ height: foldedHeight, ...style }}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHovered(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setHovered(false)}
      // Focus from the keyboard unfolds it; a click on a close button doesn't.
      onFocus={(e) => e.target.matches(':focus-visible') && setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false)
      }}
      {...props}
      // Folded, a tap unfolds it and does nothing else: it doesn't reach the front card's link or
      // button. Its close button and actions still work, and so does a click with no pointer
      // behind it (detail 0: Enter, Space, a screen reader's activate), which must follow the link.
      onClickCapture={(e) => {
        onClickCapture?.(e)
        if (e.detail === 0 || expanded || live.length < 2) return
        if ((e.target as Element).closest('[data-slot="notification-dismiss"],[data-slot="notification-actions"],[data-slot="notification-controls"]')) return
        e.preventDefault()
        e.stopPropagation()
        setTapped(true)
      }}
    >
      {/* Covers the unfolded stack, gaps included, so moving between cards never folds it. */}
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10" style={{ height: expanded ? expandedHeight : foldedHeight }} />
      {placed.map(({ key, element, leaving: isLeaving, slot: s, y: top, scale, beyond }) => (
        <StackSlot
          key={key}
          y={top}
          scale={scale}
          z={100 - s}
          hidden={beyond || isLeaving}
          item={{
            height: !expanded && s > 0 && !isLeaving ? frontHeight : undefined,
            contentVisible: expanded || s === 0,
            onMeasure: measureFor(key),
          }}
        >
          {element}
        </StackSlot>
      ))}
    </div>
  )
}

/** One card's place in the stack; a new one fades in a few px above it. */
function StackSlot({ y, scale, z, hidden, item, children }: { y: number; scale: number; z: number; hidden: boolean; item: StackItem; children: React.ReactNode }) {
  const [entered, setEntered] = React.useState(false)
  const ref = React.useRef<HTMLDivElement>(null)
  React.useLayoutEffect(() => {
    // Read the start so the browser has it, then move to the place.
    ref.current?.getBoundingClientRect()
    setEntered(true)
  }, [])
  const shown = entered && !hidden
  return (
    <div
      ref={ref}
      className="absolute inset-x-0 top-0 origin-bottom"
      style={{
        transform: `translate3d(0, ${entered ? y : y - PEEK}px, 0) scale(${scale})`,
        opacity: shown ? 1 : 0,
        zIndex: z,
        pointerEvents: hidden ? 'none' : undefined,
        transition: `transform ${MOTION_MS}ms ${ease}, opacity 250ms ${ease}`,
        willChange: 'transform',
      }}
    >
      <StackItemContext.Provider value={item}>{children}</StackItemContext.Provider>
    </div>
  )
}
