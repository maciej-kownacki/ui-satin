'use client'

import * as React from 'react'
import { flushSync } from 'react-dom'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'
import { curve, easeSize, measure } from '@uisatin/ui/pixel-motion'

/**
 * Resizable panels: a row (or column) of panels with a handle between each two, dragged or moved
 * from the keyboard to give one panel more room. Parts: `ResizablePanelGroup` › `ResizablePanel`,
 * `ResizableHandle`, `ResizablePanel`…; a group nests inside a panel for a split the other way.
 *
 * - Sizes: a number is a share in % (`flex: N 1 0`), `'240px'` a fixed size (`flex: 0 0 240px`).
 *   % panels share the room the fixed ones leave, in proportion. `minSize` and `maxSize` take
 *   the same units and go to `min-width` / `max-width` (heights in a vertical group), so the
 *   first paint is already right, server-rendered too. After a move the group writes every %
 *   panel as its share of the whole group, so `onSizesChange` hands back real percentages.
 * - Drag: the panels follow the pointer frame by frame (written to their style, no React render)
 *   and the new sizes are committed on release (`onSizesChange`). The pointer is captured; the
 *   page shows the resize cursor and selects no text until the drag ends.
 * - Collapse: a `collapsible` panel dragged under half its `minSize` snaps to `collapsedSize`
 *   (0 by default, or a rail such as `'48px'`); dragged back out past half its `minSize` it opens
 *   at `minSize` or more. Enter on a handle folds the collapsible panel next to it (the one
 *   before it, else the one after) and opens it again at the size it had. A collapsed panel has
 *   `data-collapsed`, and `inert` when its collapsed size is 0. `onCollapsedChange` fires when a
 *   fold is committed (a drag's release, a key); mid-drag, content inside the panel reads the
 *   fold as it shows with `useResizablePanel()`, to swap to a rail at once.
 * - Double-click a handle: the panels on both sides go back to their own `defaultSize`, easing on
 *   the pixel grid over --duration-base (pixel-motion's easeSize; none under reduced motion).
 * - Keys on the handle (`role="separator"`, its value the panel before it in % of the group):
 *   arrows move it 1% (Shift: 10%), mirrored right to left; Home and End take that panel to its
 *   minimum and maximum, as far as the panel after it lets it go; Enter folds or opens the
 *   collapsible panel beside it.
 * - Look: a hairline in border/default at border-width/default. After 150 ms of hover, and all
 *   through a drag, a 2px bar in action/focus-ring fades in over it (opacity on a bar that is
 *   always 2px, so nothing is laid out); keyboard focus shows the same bar as its ring. The hit
 *   area is 8px wide, centred on the line. Each panel is its own stacking context, so a handle
 *   of a group nested in a panel never covers the outer handle's hit area where they meet.
 *
 * A panel's `minSize` is its own: a group nested inside it doesn't raise it, so give the outer
 * panel a minimum its inner panels fit in. The component keeps no sizes between visits; store
 * `onSizesChange`'s sizes and pass them back as `sizes` or `defaultSizes`.
 *
 * Other props, `ref` included, go to the group's, the panel's or the handle's element.
 */

/** The words the Resizable panels say on their own. They join SatinLabels, so the app translates them there. */
export const resizableLabels = {
  /** A handle's name, after the panel before it: its `label`, else its `id`. */
  resizePanel: (panel: string) => `Resize ${panel}`,
}

type ResizableLabels = typeof resizableLabels
declare module '@uisatin/ui/labels' {
  interface SatinLabelSet extends ResizableLabels {}
}

const useLabels = () => {
  const labels = useSatinLabels()
  return React.useMemo(() => ({ ...resizableLabels, ...labels }), [labels])
}

/** A panel's size: a number is % (a share of the group), `'240px'` a fixed size. */
export type ResizableSize = number | `${number}px`
/** Sizes keyed by panel `id`. */
export type ResizableSizes = Record<string, ResizableSize>
export type ResizableDirection = 'horizontal' | 'vertical'

/* ---------- sizes ---------- */

const isPx = (size: ResizableSize): size is `${number}px` => typeof size === 'string'
const pxOf = (size: ResizableSize | undefined, group: number, fallback: number) =>
  size === undefined ? fallback : isPx(size) ? parseFloat(size) : (size * group) / 100
const cssOf = (size: ResizableSize | undefined, fallback: string) =>
  size === undefined ? fallback : isPx(size) ? size : `${size}%`
const same = (a: ResizableSize, b: ResizableSize) => typeof a === typeof b && parseFloat(String(a)) === parseFloat(String(b))
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi))

interface PanelConfig {
  id: string
  label?: string
  defaultSize: ResizableSize
  minSize?: ResizableSize
  maxSize?: ResizableSize
  collapsible?: boolean
  collapsedSize?: ResizableSize
}

const collapsedOf = (config: PanelConfig) => config.collapsedSize ?? 0
const isCollapsed = (config: PanelConfig, size: ResizableSize) => !!config.collapsible && same(size, collapsedOf(config))

/** The style a panel's size and limits come to; the same for React and for a drag's direct writes. */
function panelCss(config: PanelConfig, size: ResizableSize) {
  const collapsed = isCollapsed(config, size)
  return {
    flex: isPx(size) ? `0 0 ${size}` : `${size} 1 0px`,
    min: collapsed ? '0px' : cssOf(config.minSize, '0px'),
    max: collapsed ? 'none' : cssOf(config.maxSize, 'none'),
  }
}

const axisOf = (direction: ResizableDirection) => (direction === 'horizontal' ? 'width' : 'height')

/** Writes a panel's style straight to the element, as React would, while a drag skips React. */
function writeCss(el: HTMLElement, direction: ResizableDirection, css: ReturnType<typeof panelCss>) {
  const axis = axisOf(direction)
  el.style.setProperty('flex', css.flex)
  el.style.setProperty(`min-${axis}`, css.min)
  el.style.setProperty(`max-${axis}`, css.max)
}

/* ---------- group ---------- */

interface GroupContextValue {
  direction: ResizableDirection
  /** The size a panel shows now, mid-drag too. */
  sizeOf: (config: PanelConfig) => ResizableSize
  /** The size committed for a panel: what `onCollapsedChange` follows. */
  committedOf: (config: PanelConfig) => ResizableSize
  register: (config: React.RefObject<PanelConfig>) => () => void
  /** Changes whenever sizes or panels do, for handles to measure again. */
  revision: number
  configOf: (id: string) => PanelConfig | undefined
  startDrag: (handle: HTMLElement, event: React.PointerEvent<HTMLElement>) => void
  keyDown: (handle: HTMLElement, event: React.KeyboardEvent<HTMLElement>) => void
  reset: (handle: HTMLElement) => void
  /** Ends a drag on this handle without committing it: the handle is going away. */
  drop: (handle: HTMLElement) => void
}

const GroupContext = React.createContext<GroupContextValue | null>(null)

function useGroup(part: string) {
  const ctx = React.useContext(GroupContext)
  if (!ctx) throw new Error(`${part} must be inside a ResizablePanelGroup.`)
  return ctx
}

/** A panel as measured when a move starts. */
interface Item {
  config: PanelConfig
  el: HTMLElement
  size: ResizableSize
  px: number
  minPx: number
  maxPx: number
  collapsedPx: number
  collapsed: boolean
}

interface Layout {
  group: number
  items: Item[]
}

/** Where a panel lands for a wanted size: within its limits, or collapsed. */
type Landing = { px: number; collapsed: boolean }

/** Arrow keys: 1% of the group, 10% with Shift. */
const STEP = 1
const STEP_LARGE = 10
/** --ease-out and --duration-base, for the double-click reset. */
const RESET_EASE = curve(0.23, 1, 0.32, 1)
const RESET_MS = 200

export interface ResizablePanelGroupProps extends React.ComponentProps<'div'> {
  /** Panels side by side (`horizontal`) or one over the other. @default 'horizontal' */
  direction?: ResizableDirection
  /** Controlled sizes, keyed by panel `id`; a panel missing here shows its `defaultSize`. */
  sizes?: ResizableSizes
  /** Starting sizes keyed by panel `id`, over the panels' own `defaultSize` (sizes saved from an earlier visit). */
  defaultSizes?: ResizableSizes
  /** Every panel's size after a drag ends, a key moves a handle or a double-click resets one. */
  onSizesChange?: (sizes: ResizableSizes) => void
}

export function ResizablePanelGroup({
  direction = 'horizontal',
  sizes,
  defaultSizes,
  onSizesChange,
  className,
  ref,
  ...props
}: ResizablePanelGroupProps) {
  const groupRef = React.useRef<HTMLDivElement | null>(null)
  const [own, setOwn] = React.useState<ResizableSizes>(() => defaultSizes ?? {})
  // Sizes shown mid-drag once a panel snaps shut or open, so its content can change with it.
  const [preview, setPreview] = React.useState<ResizableSizes | null>(null)
  const committed = sizes ?? own
  const current = preview ?? committed
  const configs = React.useRef(new Map<string, React.RefObject<PanelConfig>>())
  const [panels, setPanels] = React.useState(0)
  const [measured, setMeasured] = React.useState(0)
  // What each collapsed panel measured before it folded, to open it at that size again.
  const restore = React.useRef(new Map<string, ResizableSize>())
  const resync = React.useRef(false)
  const running = React.useRef<Animation | null>(null)
  // The drag under way, so an unmount mid-drag can let go of the page.
  const drag = React.useRef<{ handle: HTMLElement; end: (abort?: boolean) => void } | null>(null)

  const latest = React.useRef({ current, onSizesChange, controlled: sizes !== undefined, direction })
  latest.current = { current, onSizesChange, controlled: sizes !== undefined, direction }

  const sizeOf = React.useCallback((config: PanelConfig) => current[config.id] ?? config.defaultSize, [current])
  const committedOf = React.useCallback((config: PanelConfig) => committed[config.id] ?? config.defaultSize, [committed])
  const drop = React.useCallback((handle: HTMLElement) => {
    if (drag.current?.handle === handle) drag.current.end(true)
  }, [])
  const configOf = React.useCallback((id: string) => configs.current.get(id)?.current ?? undefined, [])

  const register = React.useCallback((config: React.RefObject<PanelConfig>) => {
    const id = config.current.id
    configs.current.set(id, config)
    setPanels((n) => n + 1)
    return () => {
      if (configs.current.get(id) === config) configs.current.delete(id)
      setPanels((n) => n + 1)
    }
  }, [])

  // The group's size changes (a window, an outer handle): handles read their values again.
  React.useEffect(() => {
    const el = groupRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => setMeasured((n) => n + 1))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // After a drag, the panels' style is put back to what React rendered: a drag that ends where it
  // started, or controlled sizes the app didn't take, leave React nothing to change.
  React.useLayoutEffect(() => {
    if (!resync.current) return
    resync.current = false
    for (const item of snapshot()?.items ?? []) writeCss(item.el, direction, panelCss(item.config, sizeOf(item.config)))
  })

  React.useEffect(
    () => () => {
      running.current?.cancel()
      drag.current?.end(true)
    },
    [],
  )

  /** Every panel of this group (not of a nested one), in order, measured. */
  function snapshot(): Layout | null {
    const el = groupRef.current
    if (!el) return null
    const axis = axisOf(latest.current.direction)
    const group = measure(el)[axis]
    const items: Item[] = []
    for (const child of Array.from(el.children)) {
      if (!(child instanceof HTMLElement) || child.dataset.slot !== 'resizable-panel') continue
      const config = configOf(child.dataset.panelId ?? '')
      if (!config) continue
      const size = latest.current.current[config.id] ?? config.defaultSize
      items.push({
        config,
        el: child,
        size,
        px: measure(child)[axis],
        minPx: pxOf(config.minSize, group, 0),
        maxPx: pxOf(config.maxSize, group, Infinity),
        collapsedPx: pxOf(collapsedOf(config), group, 0),
        collapsed: isCollapsed(config, size),
      })
    }
    return { group, items }
  }

  /** The panels on both sides of a handle. */
  function around(handle: HTMLElement, layout: Layout) {
    const before = handle.previousElementSibling
    const after = handle.nextElementSibling
    const a = layout.items.findIndex((i) => i.el === before)
    const b = layout.items.findIndex((i) => i.el === after)
    return a < 0 || b < 0 ? null : { a: layout.items[a], b: layout.items[b] }
  }

  /**
   * Where a panel lands when it would be `want` px. Dragged (`snap`), a collapsible panel under
   * half its minimum folds; from the keyboard it only stays folded while it isn't asked to grow.
   */
  function land(item: Item, want: number, snap: boolean): Landing {
    if (item.config.collapsible) {
      const folded = { px: item.collapsedPx, collapsed: true }
      if (snap && want < item.minPx / 2) return folded
      if (!snap && item.collapsed && want <= item.px) return folded
    }
    return { px: clamp(want, item.minPx, item.maxPx), collapsed: false }
  }

  /** Panel `a` wants `want` px and `b` takes the difference, both within their limits. */
  function split(a: Item, b: Item, want: number, snap: boolean): [Landing, Landing] {
    const total = a.px + b.px
    let la = land(a, want, snap)
    let lb = land(b, total - la.px, snap)
    if (!la.collapsed && lb.px !== total - la.px) la = { px: clamp(total - lb.px, a.minPx, a.maxPx), collapsed: false }
    if (!lb.collapsed) lb = { px: total - la.px, collapsed: false }
    return [la, lb]
  }

  /** A size in the panel's own units: % of the group, or px when its default is in px. */
  function unitOf(item: Item, px: number, group: number): ResizableSize {
    if (isPx(item.config.defaultSize)) return `${Math.round(px * 100) / 100}px`
    return group > 0 ? Math.round((px / group) * 100 * 1000) / 1000 : item.size
  }

  /** Every panel's size after `a` and `b` land; the others keep their size, written as real %. */
  function sizesAfter(layout: Layout, a: Item, b: Item, [la, lb]: [Landing, Landing]): ResizableSizes {
    const next: ResizableSizes = {}
    for (const item of layout.items) {
      const landing = item === a ? la : item === b ? lb : null
      if (landing) next[item.config.id] = landing.collapsed ? collapsedOf(item.config) : unitOf(item, landing.px, layout.group)
      else next[item.config.id] = item.collapsed ? item.size : unitOf(item, item.px, layout.group)
      // Folding now: remember the size it had, to open at it again.
      if (landing?.collapsed && !item.collapsed) restore.current.set(item.config.id, item.size)
    }
    return next
  }

  function commit(next: ResizableSizes) {
    const { controlled, onSizesChange: change } = latest.current
    if (!controlled) setOwn(next)
    setPreview(null)
    resync.current = true
    change?.(next)
  }

  /**
   * Each panel's px in the default layout: fixed ones at their size, % ones sharing the rest.
   * `saved` takes `defaultSizes` (the app's saved layout) over the panels' own `defaultSize`.
   */
  function defaultsPx(layout: Layout, saved: boolean) {
    const defaults = layout.items.map((i) => ((saved && defaultSizes?.[i.config.id]) || i.config.defaultSize) as ResizableSize)
    const panelsPx = layout.items.reduce((sum, i) => sum + i.px, 0)
    const fixed = defaults.reduce<number>((sum, s) => sum + (isPx(s) ? parseFloat(s) : 0), 0)
    const shares = defaults.reduce<number>((sum, s) => sum + (isPx(s) ? 0 : s), 0)
    const free = panelsPx - fixed
    return defaults.map((s) => (isPx(s) ? parseFloat(s) : shares > 0 ? (free * s) / shares : 0))
  }

  function startDrag(handle: HTMLElement, event: React.PointerEvent<HTMLElement>) {
    if (event.button !== 0) return
    const layout = snapshot()
    const pair = layout && around(handle, layout)
    if (!layout || !pair) return
    event.preventDefault()
    running.current?.cancel()
    drag.current?.end()
    handle.setPointerCapture?.(event.pointerId)
    const { direction: dir } = latest.current
    const rtl = dir === 'horizontal' && getComputedStyle(handle).direction === 'rtl'
    const start = dir === 'horizontal' ? event.clientX : event.clientY
    let at = start
    let frame = 0
    let last: ResizableSizes | null = null
    let folded = new Map(layout.items.map((i) => [i.config.id, i.collapsed]))
    const root = document.documentElement
    // The resize cursor on the whole page (the stylesheet makes everything inherit it) and no
    // text selection, until the drag ends.
    const before = [root.style.getPropertyValue('cursor'), root.style.getPropertyValue('user-select')]
    root.setAttribute('data-satin-resizing', dir)
    root.style.setProperty('cursor', dir === 'horizontal' ? 'col-resize' : 'row-resize')
    root.style.setProperty('user-select', 'none')
    handle.setAttribute('data-active', '')

    const apply = () => {
      frame = 0
      const delta = (at - start) * (rtl ? -1 : 1)
      const landing = split(pair.a, pair.b, pair.a.px + delta, true)
      const next = sizesAfter(layout, pair.a, pair.b, landing)
      last = next
      for (const item of [pair.a, pair.b]) writeCss(item.el, dir, panelCss(item.config, next[item.config.id]))
      // A panel snapped shut or open: render, so its content (a rail) and data-collapsed follow.
      const now = new Map(layout.items.map((i) => [i.config.id, isCollapsed(i.config, next[i.config.id])]))
      if ([...now].some(([id, c]) => folded.get(id) !== c)) {
        folded = now
        setPreview(next)
      }
    }
    const move = (e: PointerEvent) => {
      if (e.pointerId !== event.pointerId) return
      at = dir === 'horizontal' ? e.clientX : e.clientY
      if (!frame) frame = requestAnimationFrame(apply)
    }
    let ended = false
    // Release, cancel, a lost capture, or (abort) the group or handle unmounting: once only.
    const end = (abort = false) => {
      if (ended) return
      ended = true
      if (drag.current?.handle === handle) drag.current = null
      handle.removeEventListener('pointermove', move)
      handle.removeEventListener('pointerup', release)
      handle.removeEventListener('pointercancel', release)
      handle.removeEventListener('lostpointercapture', release)
      if (frame) {
        cancelAnimationFrame(frame)
        if (!abort) apply()
      }
      root.removeAttribute('data-satin-resizing')
      ;(['cursor', 'user-select'] as const).forEach((p, i) =>
        before[i] ? root.style.setProperty(p, before[i]) : root.style.removeProperty(p),
      )
      handle.removeAttribute('data-active')
      if (abort) return
      if (last) commit(last)
      else setPreview(null)
    }
    const release = () => end()
    drag.current = { handle, end }
    handle.addEventListener('pointermove', move)
    handle.addEventListener('pointerup', release)
    handle.addEventListener('pointercancel', release)
    handle.addEventListener('lostpointercapture', release)
  }

  function keyDown(handle: HTMLElement, event: React.KeyboardEvent<HTMLElement>) {
    const layout = snapshot()
    const pair = layout && around(handle, layout)
    if (!layout || !pair) return
    const { a, b } = pair
    const { direction: dir } = latest.current
    const rtl = dir === 'horizontal' && getComputedStyle(handle).direction === 'rtl'
    const step = ((event.shiftKey ? STEP_LARGE : STEP) * layout.group) / 100
    const grow = dir === 'horizontal' ? (rtl ? 'ArrowLeft' : 'ArrowRight') : 'ArrowDown'
    const shrink = dir === 'horizontal' ? (rtl ? 'ArrowRight' : 'ArrowLeft') : 'ArrowUp'
    let landing: [Landing, Landing] | null = null
    if (event.key === grow) landing = split(a, b, a.px + step, false)
    else if (event.key === shrink) landing = split(a, b, a.px - step, false)
    else if (event.key === 'Home') landing = split({ ...a, collapsed: false }, b, a.minPx, false)
    else if (event.key === 'End') landing = split({ ...a, collapsed: false }, b, a.maxPx, false)
    else if (event.key === 'Enter' && (a.config.collapsible || b.config.collapsible)) {
      // The panel before the handle if it folds, else the one after: Enter folds or opens it.
      const [fold, other] = a.config.collapsible ? [a, b] : [b, a]
      let turn: [Landing, Landing]
      if (fold.collapsed) {
        const back = restore.current.get(fold.config.id)
        const want = back !== undefined ? pxOf(back, layout.group, fold.minPx) : defaultsPx(layout, true)[layout.items.indexOf(fold)]
        turn = split({ ...fold, collapsed: false }, other, Math.max(want, fold.minPx), false)
      } else {
        turn = [{ px: fold.collapsedPx, collapsed: true }, { px: fold.px + other.px - fold.collapsedPx, collapsed: false }]
      }
      event.preventDefault()
      running.current?.cancel()
      return commit(sizesAfter(layout, fold, other, turn))
    } else return
    event.preventDefault()
    running.current?.cancel()
    commit(sizesAfter(layout, a, b, landing))
  }

  /** Double-click: both panels back to their defaults, the panel before easing on the pixel grid. */
  function reset(handle: HTMLElement) {
    const layout = snapshot()
    const pair = layout && around(handle, layout)
    if (!layout || !pair) return
    const { a, b } = pair
    running.current?.cancel()
    const { direction: dir } = latest.current
    const axis = axisOf(dir)
    const want = defaultsPx(layout, false)[layout.items.indexOf(a)]
    const landing = split({ ...a, collapsed: false }, { ...b, collapsed: false }, want, false)
    const next = sizesAfter(layout, a, b, landing)
    for (const item of [a, b]) {
      if (!isCollapsed(item.config, next[item.config.id])) restore.current.delete(item.config.id)
    }
    // The others are held at their size and the panel after fills the rest, so only the panel
    // before is eased (in width or height) and both sides land on their new layout exactly.
    const others = layout.items.filter((i) => i !== a && i !== b).map((i) => ({ el: i.el, px: i.px }))
    flushSync(() => commit(next))
    const to = measure(a.el)[axis]
    if (Math.abs(to - a.px) < 0.5) return
    const held: [HTMLElement, string, string][] = []
    const hold = (el: HTMLElement, property: string, value: string) => {
      held.push([el, property, el.style.getPropertyValue(property)])
      el.style.setProperty(property, value)
    }
    for (const o of others) hold(o.el, 'flex', `0 0 ${o.px}px`)
    hold(b.el, 'flex', '1 1 0px')
    hold(a.el, 'flex', 'none')
    // Held where it lands: the ease has no fill, so between its end and the release the panel
    // would drop to its content's size for a frame.
    hold(a.el, axis, `${to}px`)
    hold(a.el, `min-${axis}`, '0px')
    hold(a.el, `max-${axis}`, 'none')
    const release = () => {
      for (const [el, property, value] of held.reverse()) {
        if (value) el.style.setProperty(property, value)
        else el.style.removeProperty(property)
      }
    }
    const animation = easeSize(a.el, { from: a.px, to, axis, duration: RESET_MS, ease: RESET_EASE })
    if (!animation) return release()
    running.current = animation
    const done = () => {
      if (running.current === animation) running.current = null
      release()
    }
    animation.finished.then(done, done)
  }

  const value: GroupContextValue = {
    direction,
    sizeOf,
    committedOf,
    register,
    revision: panels + measured,
    configOf,
    startDrag,
    keyDown,
    reset,
    drop,
  }

  return (
    <GroupContext.Provider value={value}>
      <div
        ref={(el) => {
          groupRef.current = el
          if (typeof ref === 'function') return ref(el)
          if (ref) ref.current = el
        }}
        data-slot="resizable-panel-group"
        data-direction={direction}
        className={cn('flex size-full overflow-hidden', direction === 'vertical' && 'flex-col', className)}
        {...props}
      />
    </GroupContext.Provider>
  )
}

/* ---------- panel ---------- */

export interface ResizablePanelProps extends Omit<React.ComponentProps<'div'>, 'id'> {
  /** The panel's key in `sizes`, `defaultSizes` and `onSizesChange`. Not the element's DOM id. */
  id: string
  /** Names the panel for the handle after it: "Resize Navigation". Defaults to `id`. */
  label?: string
  /** A share in % (`30`) or a fixed size (`'240px'`). */
  defaultSize: ResizableSize
  /** The least it can be dragged to, in % or px. @default 0 */
  minSize?: ResizableSize
  /** The most it can be dragged to, in % or px. */
  maxSize?: ResizableSize
  /** Dragged under half its `minSize`, it folds to `collapsedSize`; Enter on the handle after it folds and opens it. */
  collapsible?: boolean
  /** Its size folded, such as a `'48px'` icon rail. At 0 it's `inert`. @default 0 */
  collapsedSize?: ResizableSize
  /** Called when it folds or opens. */
  onCollapsedChange?: (collapsed: boolean) => void
}

export function ResizablePanel({
  id,
  label,
  defaultSize,
  minSize,
  maxSize,
  collapsible = false,
  collapsedSize,
  onCollapsedChange,
  className,
  style,
  ...props
}: ResizablePanelProps) {
  const group = useGroup('ResizablePanel')
  const domId = React.useId()
  const config = React.useRef<PanelConfig>({ id, label, defaultSize, minSize, maxSize, collapsible, collapsedSize })
  config.current = { id, label, defaultSize, minSize, maxSize, collapsible, collapsedSize }
  const { register } = group
  React.useLayoutEffect(() => register(config), [register, id])

  const size = group.sizeOf(config.current)
  // As shown (mid-drag too): data-collapsed, inert and useResizablePanel follow it.
  const collapsed = isCollapsed(config.current, size)
  // As committed: onCollapsedChange follows it, so a drag that folds and opens again, or a fold
  // the app's controlled sizes don't take, calls nothing.
  const folded = isCollapsed(config.current, group.committedOf(config.current))
  const css = panelCss(config.current, size)
  const horizontal = group.direction === 'horizontal'

  const changed = React.useRef(onCollapsedChange)
  changed.current = onCollapsedChange
  const was = React.useRef(folded)
  React.useEffect(() => {
    if (was.current === folded) return
    was.current = folded
    changed.current?.(folded)
  }, [folded])
  const shown = React.useMemo(() => ({ collapsed }), [collapsed])

  return (
    <PanelContext.Provider value={shown}>
      <div
        id={domId}
        data-slot="resizable-panel"
        data-panel-id={id}
        data-collapsed={collapsed || undefined}
        inert={collapsed && pxOf(collapsedOf(config.current), 100, 0) === 0}
        className={cn('isolate min-h-0 min-w-0 overflow-hidden', className)}
        style={{
          ...style,
          flex: css.flex,
          ...(horizontal ? { minWidth: css.min, maxWidth: css.max } : { minHeight: css.min, maxHeight: css.max }),
        }}
        {...props}
      />
    </PanelContext.Provider>
  )
}

const PanelContext = React.createContext<{ collapsed: boolean } | null>(null)

/**
 * The panel around this component as it shows: `collapsed` turns true the moment a drag snaps it
 * shut, before the release commits it. For content that swaps to a rail.
 */
export function useResizablePanel(): { collapsed: boolean } {
  const panel = React.useContext(PanelContext)
  if (!panel) throw new Error('useResizablePanel must be inside a ResizablePanel.')
  return panel
}

/* ---------- handle ---------- */

export interface ResizableHandleProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  /** The handle's accessible name. Defaults to "Resize <panel before it>" (`resizePanel` in SatinLabels). */
  label?: string
}

export function ResizableHandle({ label, className, style, onPointerDown, onKeyDown, onDoubleClick, ref, ...props }: ResizableHandleProps) {
  const group = useGroup('ResizableHandle')
  const labels = useLabels()
  const handleRef = React.useRef<HTMLDivElement | null>(null)
  const [state, setState] = React.useState<{ id: string; domId: string; name: string; now?: number; min?: number; max?: number } | null>(null)
  const horizontal = group.direction === 'horizontal'
  const sizeOf = group.sizeOf
  const configOf = group.configOf
  const drop = group.drop

  // Unmounted mid-drag: the page gets its cursor and text selection back.
  React.useEffect(() => {
    const el = handleRef.current
    return () => {
      if (el) drop(el)
    }
  }, [drop])

  // The panel before the handle gives its value, limits and name: read once laid out, and again
  // whenever sizes, panels or the group's size change.
  React.useLayoutEffect(() => {
    const el = handleRef.current
    const panel = el?.previousElementSibling
    const config = panel instanceof HTMLElement ? configOf(panel.dataset.panelId ?? '') : undefined
    if (!el || !panel || !config) return setState(null)
    const axis = horizontal ? 'width' : 'height'
    const groupPx = el.parentElement ? measure(el.parentElement)[axis] : 0
    const pct = (px: number) => (groupPx > 0 ? Math.round((px / groupPx) * 100) : undefined)
    const px = measure(panel)[axis]
    let least = config.collapsible ? pxOf(collapsedOf(config), groupPx, 0) : pxOf(config.minSize, groupPx, 0)
    let most = pxOf(config.maxSize, groupPx, groupPx)
    // The panel after takes the difference, so its limits bound this one's: the value stops
    // where End and Home do.
    const after = el.nextElementSibling
    const afterConfig = after instanceof HTMLElement ? configOf(after.dataset.panelId ?? '') : undefined
    if (after instanceof HTMLElement && afterConfig) {
      const afterPx = measure(after)[axis]
      const pair = px + afterPx
      most = Math.min(most, pair - (isCollapsed(afterConfig, sizeOf(afterConfig)) ? afterPx : pxOf(afterConfig.minSize, groupPx, 0)))
      if (!config.collapsible) least = Math.max(least, pair - pxOf(afterConfig.maxSize, groupPx, Infinity))
    }
    const next = {
      id: config.id,
      domId: panel.id,
      name: config.label ?? config.id,
      now: pct(px),
      min: pct(least),
      max: Math.min(100, pct(most) ?? 100),
    }
    setState((prev) =>
      prev && Object.keys(next).every((k) => prev[k as keyof typeof next] === next[k as keyof typeof next]) ? prev : next,
    )
  }, [horizontal, configOf, sizeOf, group.revision])

  return (
    <div
      ref={(el) => {
        handleRef.current = el
        if (typeof ref === 'function') return ref(el)
        if (ref) ref.current = el
      }}
      role="separator"
      tabIndex={0}
      aria-orientation={horizontal ? 'vertical' : 'horizontal'}
      aria-label={label ?? (state ? labels.resizePanel(state.name) : undefined)}
      aria-controls={state?.domId}
      aria-valuenow={state?.now}
      aria-valuemin={state?.min}
      aria-valuemax={state?.max}
      data-slot="resizable-handle"
      data-direction={group.direction}
      style={{ cursor: horizontal ? 'col-resize' : 'row-resize', ...style }}
      className={cn(
        'satin-resizable-handle relative z-1 shrink-0 touch-none bg-border-default outline-none',
        horizontal ? 'w-(--border-width-default)' : 'h-(--border-width-default)',
        className,
      )}
      onPointerDown={(e) => {
        onPointerDown?.(e)
        if (!e.defaultPrevented) group.startDrag(e.currentTarget, e)
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e)
        if (!e.defaultPrevented) group.keyDown(e.currentTarget, e)
      }}
      onDoubleClick={(e) => {
        onDoubleClick?.(e)
        if (!e.defaultPrevented) group.reset(e.currentTarget)
      }}
      {...props}
    />
  )
}
