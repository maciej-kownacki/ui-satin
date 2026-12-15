'use client'

import * as React from 'react'
import { Button } from '@uisatin/ui/button'
import { DropdownMenu, DropdownMenuItem } from '@uisatin/ui/dropdown'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'

/**
 * Sortable list (Satin Pro): rows the person puts in order, such as a hiring pipeline's stages,
 * a backlog or a sidebar's items.
 *
 * - Every row starts with a handle, a six-dot grip, always shown and muted. Its dots line up
 *   with the list's start edge and the row's last control with its end edge: the row reaches
 *   9px past the list on both sides, room for its lifted surface. Drag it and the row lifts (the popover surface, a soft shadow, 2px up)
 *   while the rows it passes slide out of its way; the gap they open is where it lands. Let go
 *   and it settles into the gap on `--ease-out` over `--duration-base`, with no overshoot, and
 *   focus goes to its handle (unless it was elsewhere on the page). On touch the handle is hit
 *   8px around it, a 40px target.
 *   With `handle={false}` the whole row drags too (mouse: after 4px; touch: hold 250 ms, so a
 *   swipe still scrolls); presses on the row's own controls never start a drag. Near the edge
 *   of the scrolling box (or the window) the list scrolls along.
 * - A tap on the handle with no movement opens a menu: Move up, Move down, Move to top, Move
 *   to bottom, so no move needs a drag (WCAG 2.5.7).
 * - The handle is a button "Reorder Screening". Space or Enter picks the row up, ↑ / ↓ move it
 *   (Home / End: to the first / last place), Space or Enter drops it, Escape puts it back, and
 *   so does focus leaving it. Keyboard moves are instant. One polite status region reads every
 *   step ("Picked up Screening, position 2 of 6").
 * - The order is the app's: `items` in, `onReorder(items, { id, from, to })` out, once per
 *   drop or menu move. While a row is carried the list keeps its own preview, so Escape costs
 *   nothing; a change to the items' ids under it cancels the move.
 *
 * Rows show `getItemLabel(item)` (by default the item's `label`, else its `id`), or what
 * `renderItem(item, { index, dragging })` returns: `SortableListItem` lays out a rich row
 * (media, title, description, meta, actions) in Item's type. Under reduced motion nothing
 * slides or settles. Every word is in SatinLabels. Other props, `ref` included, go to the `ol`.
 */

/** The words Sortable list says on its own. They join SatinLabels, so the app translates them there. */
export const sortableListLabels = {
  /** The handle's name. */
  sortableListReorder: (item: string) => `Reorder ${item}`,
  /** The handle's description: how to move a row from the keyboard. */
  sortableListHint: 'Space or Enter to pick up, arrow keys to move, Space or Enter to drop, Escape to cancel',
  sortableListPickedUp: (item: string, position: number, count: number) => `Picked up ${item}, position ${position} of ${count}`,
  // Every message gets the row's name, its place and the count, for languages that need them.
  sortableListMoved: (_item: string, position: number, count: number) => `Moved to position ${position} of ${count}`,
  sortableListDropped: (item: string, position: number, _count: number) => `Dropped ${item} at position ${position}`,
  sortableListCancelled: (item: string, position: number, _count: number) => `Cancelled; ${item} back at position ${position}`,
  sortableListMoveUp: 'Move up',
  sortableListMoveDown: 'Move down',
  sortableListMoveToTop: 'Move to top',
  sortableListMoveToBottom: 'Move to bottom',
}
type SortableListLabels = typeof sortableListLabels
declare module '@uisatin/ui/labels' {
  interface SatinLabelSet extends SortableListLabels {}
}

/** What a row needs: an id, unique in the list. */
export interface SortableListItemBase {
  id: string
}

/** Which row moved, and from where to where (indexes in the old and the new order). */
export interface SortableListReorderDetails {
  id: string
  from: number
  to: number
}

export interface SortableListRenderState {
  /** The row's place in the order shown, from 0. */
  index: number
  /** Carried by the pointer or the keyboard, or settling after a drop. */
  dragging: boolean
}

export interface SortableListProps<T extends SortableListItemBase> extends Omit<React.ComponentProps<'ol'>, 'children'> {
  items: T[]
  /** Called once per drop or menu move with the new order. Leave `items` as they are to refuse it. */
  onReorder?: (items: T[], details: SortableListReorderDetails) => void
  /** The row's content after its handle. Without it the row shows `getItemLabel(item)`. */
  renderItem?: (item: T, state: SortableListRenderState) => React.ReactNode
  /** The row's name, for the handle and the announcements. Defaults to `item.label`, else `item.id`. */
  getItemLabel?: (item: T) => string
  /** Only the handle starts a pointer drag (default). `false`: the whole row does too. */
  handle?: boolean
  /** Nothing moves: the handles are disabled. */
  disabled?: boolean
}

/** How far a mouse or pen moves before a press is a drag. */
const DRAG_SLOP = 4
/** How far a finger moves during the hold before the press is a scroll instead. */
const TOUCH_SLOP = 8
/** How long a finger holds a row (not its handle) before it lifts, so a swipe still scrolls. */
const LONG_PRESS = 250
/** Past --duration-base: when a settling row lands if no transition ends. */
const MOTION_MS = 300
/** How close to a scrolling box's edge the pointer scrolls it, and the fastest step a frame. */
const EDGE = 48
const MAX_SCROLL = 14
/** How far a lifted row rises. */
const RISE = 2

/** How fast to scroll when the pointer is within EDGE of `start` or `end`. */
const edgeSpeed = (p: number, start: number, end: number) => {
  if (end - start < EDGE * 3) return 0
  if (p < start + EDGE) return -Math.ceil(MAX_SCROLL * Math.min(1, (start + EDGE - p) / EDGE))
  if (p > end - EDGE) return Math.ceil(MAX_SCROLL * Math.min(1, (p - end + EDGE) / EDGE))
  return 0
}

const INTERACTIVE =
  'button, a[href], input, select, textarea, [contenteditable=""], [contenteditable="true"], [role="button"], [role="menuitem"], [role="checkbox"], [role="switch"], [role="slider"]'

const isInteractive = (target: EventTarget | null, row: HTMLElement) => {
  if (!(target instanceof Element) || target === row) return false
  const hit = target.closest(INTERACTIVE)
  return !!hit && hit !== row && row.contains(hit)
}

const prefersReducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** The nearest ancestor that scrolls vertically, or null for the window. */
function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node)
    if (/(auto|scroll|overlay)/.test(overflowY) && node.scrollHeight > node.clientHeight) return node
  }
  return null
}

const moveIn = <T,>(list: T[], from: number, to: number) => {
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

const defaultLabel = (item: SortableListItemBase) => {
  const label = (item as { label?: unknown }).label
  return typeof label === 'string' ? label : item.id
}

/** Where a press started, before it turns into a drag. */
type Press = {
  id: string
  pointerId: number
  type: string
  x: number
  y: number
  onHandle: boolean
  timer?: ReturnType<typeof setTimeout>
}

/**
 * One pointer drag. The rows are measured once, as they stood when it began, in the list's own
 * coordinates, so a scroll under the pointer (autoscroll included) keeps them right.
 */
type Drag = {
  id: string
  from: number
  /** Where it would land if dropped now. */
  to: number
  /** How far it moved, clamped to the list. */
  dy: number
  /** The pointer, and the row's edges, from the list's top when the drag began. */
  startY: number
  top: number
  bottom: number
  /** Every row's middle from the list's top. */
  mids: number[]
  min: number
  max: number
  /** What the other rows slide by: the row's height and the list's gap. */
  slot: number
}

/** A keyboard pick-up: the row and its place in the preview. */
type Lift = { id: string; from: number; to: number }

/** The row under the pointer: its transform follows the pointer, the rest still eases. */
const CARRIED: React.CSSProperties = {
  transitionProperty: 'background-color, border-color, box-shadow',
}

export function SortableList<T extends SortableListItemBase>({
  items,
  onReorder,
  renderItem,
  getItemLabel = defaultLabel,
  handle = true,
  disabled = false,
  className,
  ...props
}: SortableListProps<T>) {
  const labels = { ...sortableListLabels, ...useSatinLabels() }
  const hintId = React.useId()
  const listRef = React.useRef<HTMLOListElement>(null)
  const rowEls = React.useRef(new Map<string, HTMLLIElement>())
  const handleEls = React.useRef(new Map<string, HTMLButtonElement>())

  const [message, setMessage] = React.useState({ text: '', n: 0 })
  const announce = (text: string) => setMessage((m) => ({ text, n: m.n + 1 }))

  const [lift, setLiftState] = React.useState<Lift | null>(null)
  const liftRef = React.useRef(lift)
  const setLift = (next: Lift | null) => {
    liftRef.current = next
    setLiftState(next)
  }
  const [drag, setDragState] = React.useState<Drag | null>(null)
  const dragRef = React.useRef(drag)
  const setDrag = (next: Drag | null) => {
    dragRef.current = next
    setDragState(next)
  }
  // The row let go of: where it was on screen, so it can settle from there (FLIP), once.
  const [drop, setDrop] = React.useState<{ id: string; top: number } | null>(null)
  // The row settling into its place: it stays lifted until it lands.
  const [landing, setLanding] = React.useState<string | null>(null)
  const [menu, setMenu] = React.useState<string | null>(null)
  // The handle focus goes back to once the rows are re-placed after a keyboard move.
  const refocus = React.useRef<string | null>(null)

  // The ids' order when a move began: a change under it cancels the move.
  const ids = items.map((i) => i.id).join('\n')
  const startIds = React.useRef<string | null>(null)

  const latest = React.useRef({
    items,
    ids,
    onReorder,
    getItemLabel,
    labels,
    disabled,
  })
  latest.current = { items, ids, onReorder, getItemLabel, labels, disabled }

  const nameOf = (id: string) => {
    const item = latest.current.items.find((i) => i.id === id)
    return item ? latest.current.getItemLabel(item) : id
  }
  const count = () => latest.current.items.length

  /** Commits a move: the new order to the app, once. */
  const commit = (id: string, from: number, to: number) => {
    const list = latest.current.items
    if (from === to || from < 0 || to < 0 || to >= list.length) return false
    latest.current.onReorder?.(moveIn(list, from, to), { id, from, to })
    return true
  }

  /* ----- keyboard ----- */

  const pickUp = (id: string) => {
    const from = latest.current.items.findIndex((i) => i.id === id)
    if (from < 0 || latest.current.disabled) return
    startIds.current = ids
    setLift({ id, from, to: from })
    announce(labels.sortableListPickedUp(nameOf(id), from + 1, count()))
  }
  const moveLift = (to: number) => {
    const l = liftRef.current
    if (!l) return
    const next = Math.max(0, Math.min(count() - 1, to))
    if (next === l.to) return
    refocus.current = l.id
    setLift({ ...l, to: next })
    announce(labels.sortableListMoved(nameOf(l.id), next + 1, count()))
  }
  const dropLift = () => {
    const l = liftRef.current
    if (!l) return
    startIds.current = null
    setLift(null)
    refocus.current = l.id
    commit(l.id, l.from, l.to)
    announce(labels.sortableListDropped(nameOf(l.id), l.to + 1, count()))
  }
  const cancelLift = (keepFocus: boolean) => {
    const l = liftRef.current
    if (!l) return
    startIds.current = null
    setLift(null)
    if (keepFocus) refocus.current = l.id
    const at = latest.current.items.findIndex((i) => i.id === l.id)
    if (at >= 0) announce(labels.sortableListCancelled(nameOf(l.id), at + 1, count()))
  }

  const onHandleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, id: string) => {
    const l = liftRef.current
    const pick = e.key === ' ' || e.key === 'Enter'
    if (!l) {
      // Space and Enter pick up rather than open the menu (Radix's trigger checks defaultPrevented).
      if (!pick || dragRef.current) return
      e.preventDefault()
      if (!e.repeat) pickUp(id)
      return
    }
    if (l.id !== id) return
    if (pick) {
      e.preventDefault()
      if (!e.repeat) dropLift()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      cancelLift(true)
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      moveLift(e.key === 'Home' ? 0 : e.key === 'End' ? count() - 1 : l.to + (e.key === 'ArrowUp' ? -1 : 1))
    }
  }

  // Focus leaving a lifted row puts it back. A keyboard move re-places the row in the DOM, which
  // can drop focus; the layout effect below returns it first, so this checks a frame later.
  const onHandleBlur = () => {
    if (!liftRef.current) return
    requestAnimationFrame(() => {
      const l = liftRef.current
      if (l && document.activeElement !== handleEls.current.get(l.id)) cancelLift(false)
    })
  }

  React.useLayoutEffect(() => {
    const id = refocus.current
    if (!id) return
    refocus.current = null
    const el = handleEls.current.get(id)
    if (el && document.activeElement !== el) el.focus({ preventScroll: true })
    el?.scrollIntoView?.({ block: 'nearest' })
  })

  /* ----- pointer ----- */

  const press = React.useRef<Press | null>(null)
  const pointerY = React.useRef(0)
  const frame = React.useRef(0)
  const scroller = React.useRef<HTMLElement | null>(null)

  const endPress = () => {
    const p = press.current
    if (p?.timer) clearTimeout(p.timer)
    press.current = null
    cancelAnimationFrame(frame.current)
    window.removeEventListener('pointermove', listeners.move)
    window.removeEventListener('pointerup', listeners.up)
    window.removeEventListener('pointercancel', listeners.cancel)
    window.removeEventListener('keydown', listeners.key, true)
    document.removeEventListener('touchmove', listeners.touch)
    document.body.style.removeProperty('cursor')
    document.body.style.removeProperty('user-select')
    document.body.style.removeProperty('-webkit-user-select')
  }

  /** Follows the pointer: where the row is and where it would land. */
  const follow = () => {
    const d = dragRef.current
    const list = listRef.current
    if (!d || !list) return
    const y = pointerY.current - list.getBoundingClientRect().top
    const dy = Math.min(d.max, Math.max(d.min, y - d.startY))
    // The row takes another's place once its leading edge passes that row's middle: half a row
    // either way, whatever the heights (Agent plan's rule).
    let to = d.from
    for (let i = 0; i < d.from; i++)
      if (d.top + dy < d.mids[i]) {
        to = i
        break
      }
    for (let i = d.mids.length - 1; i > d.from; i--)
      if (d.bottom + dy > d.mids[i]) {
        to = i
        break
      }
    if (dy !== d.dy || to !== d.to) setDrag({ ...d, dy, to })
  }

  const autoScroll = () => {
    if (!dragRef.current) return
    const y = pointerY.current
    let moved = false
    const box = scroller.current
    if (box) {
      const r = box.getBoundingClientRect()
      const v = edgeSpeed(y, r.top, r.bottom)
      if (v) {
        const before = box.scrollTop
        box.scrollTop += v
        moved = box.scrollTop !== before
      }
    } else {
      const v = edgeSpeed(y, 0, window.innerHeight)
      if (v) {
        const before = window.scrollY
        window.scrollBy(0, v)
        moved = window.scrollY !== before
      }
    }
    if (moved) follow()
    frame.current = requestAnimationFrame(autoScroll)
  }

  const startDrag = () => {
    const p = press.current
    const list = listRef.current
    const { items: rows, labels: words } = latest.current
    const from = p ? rows.findIndex((i) => i.id === p.id) : -1
    if (!p || !list || from < 0 || latest.current.disabled) return
    if (p.timer) clearTimeout(p.timer)
    p.timer = undefined
    const rects = rows.map((i) => rowEls.current.get(i.id)?.getBoundingClientRect())
    if (rects.some((r) => !r)) return
    const boxes = rects as DOMRect[]
    const box = boxes[from]
    const listTop = list.getBoundingClientRect().top
    const gap = parseFloat(getComputedStyle(list).rowGap) || 0
    startIds.current = latest.current.ids
    setDrag({
      id: p.id,
      from,
      to: from,
      dy: 0,
      startY: p.y - listTop,
      top: box.top - listTop,
      bottom: box.bottom - listTop,
      mids: boxes.map((b) => b.top - listTop + b.height / 2),
      min: boxes[0].top - box.top,
      max: boxes[boxes.length - 1].bottom - box.bottom,
      slot: box.height + gap,
    })
    setMenu(null)
    announce(words.sortableListPickedUp(nameOf(p.id), from + 1, count()))
    document.body.style.setProperty('cursor', 'grabbing')
    document.body.style.setProperty('user-select', 'none')
    document.body.style.setProperty('-webkit-user-select', 'none')
    scroller.current = scrollParent(list)
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(autoScroll)
  }

  /** Ends a drag: the row settles from where it is into its place, dropped or put back. */
  const letGo = (d: Drag, dropped: boolean) => {
    endPress()
    startIds.current = null
    const el = rowEls.current.get(d.id)
    if (el) {
      setDrop({ id: d.id, top: el.getBoundingClientRect().top })
      setLanding(d.id)
    }
    setDrag(null)
    if (dropped) {
      commit(d.id, d.from, d.to)
      announce(labels.sortableListDropped(nameOf(d.id), d.to + 1, count()))
    } else {
      announce(labels.sortableListCancelled(nameOf(d.id), d.from + 1, count()))
    }
  }

  const handlers = React.useRef({
    move: (_e: PointerEvent) => {},
    up: (_e: PointerEvent) => {},
    cancel: (_e: PointerEvent) => {},
    key: (_e: KeyboardEvent) => {},
  })
  handlers.current = {
    move(e) {
      const p = press.current
      if (!p || e.pointerId !== p.pointerId) return
      pointerY.current = e.clientY
      if (!dragRef.current) {
        const distance = Math.hypot(e.clientX - p.x, e.clientY - p.y)
        // A finger on the row (not the handle): moving before the hold is up is a scroll.
        if (p.type === 'touch' && !p.onHandle) {
          if (distance > TOUCH_SLOP) endPress()
        } else if (distance > DRAG_SLOP) startDrag()
        return
      }
      follow()
    },
    up(e) {
      const p = press.current
      if (!p || e.pointerId !== p.pointerId) return
      const d = dragRef.current
      if (d) return letGo(d, true)
      endPress()
      // A tap on the handle, no drag: its menu, the way to move without dragging.
      if (p.onHandle) setMenu(p.id)
    },
    cancel(e) {
      const p = press.current
      if (!p || e.pointerId !== p.pointerId) return
      const d = dragRef.current
      if (d) letGo(d, false)
      else endPress()
    },
    key(e) {
      const d = dragRef.current
      if (e.key !== 'Escape' || !d) return
      e.preventDefault()
      e.stopPropagation()
      letGo(d, false)
    },
  }
  // Stable functions for add/removeEventListener that call the fresh handlers.
  const listeners = React.useMemo(
    () => ({
      move: (e: PointerEvent) => handlers.current.move(e),
      up: (e: PointerEvent) => handlers.current.up(e),
      cancel: (e: PointerEvent) => handlers.current.cancel(e),
      key: (e: KeyboardEvent) => handlers.current.key(e),
      // Once a drag is on, the finger moves the row, not the page.
      touch: (e: TouchEvent) => {
        if (dragRef.current && e.cancelable) e.preventDefault()
      },
    }),
    [],
  )

  const onPressStart = (e: React.PointerEvent<HTMLElement>, id: string, onHandle: boolean) => {
    if (latest.current.disabled || dragRef.current || press.current || liftRef.current) return
    if (e.isPrimary === false || e.button !== 0) return
    // The handle's menu opens on a tap's release, not on the press (Radix's trigger checks
    // defaultPrevented), so a drag never flashes it open.
    if (onHandle) e.preventDefault()
    press.current = {
      id,
      pointerId: e.pointerId,
      type: e.pointerType,
      x: e.clientX,
      y: e.clientY,
      onHandle,
    }
    pointerY.current = e.clientY
    if (!onHandle && e.pointerType === 'touch') press.current.timer = setTimeout(startDrag, LONG_PRESS)
    window.addEventListener('pointermove', listeners.move)
    window.addEventListener('pointerup', listeners.up)
    window.addEventListener('pointercancel', listeners.cancel)
    window.addEventListener('keydown', listeners.key, true)
    document.addEventListener('touchmove', listeners.touch, { passive: false })
  }

  const onRowPointerDown = (e: React.PointerEvent<HTMLLIElement>, id: string) => {
    if (handle || isInteractive(e.target, e.currentTarget)) return
    onPressStart(e, id, false)
  }

  React.useEffect(() => () => endPress(), [])

  // The ids changed under a move (a row added, removed or re-ordered by someone else): it's off.
  React.useEffect(() => {
    if (startIds.current === null || startIds.current === ids) return
    startIds.current = null
    const d = dragRef.current
    if (d) {
      endPress()
      setDrag(null)
      const at = latest.current.items.findIndex((i) => i.id === d.id)
      if (at >= 0) announce(latest.current.labels.sortableListCancelled(nameOf(d.id), at + 1, count()))
    }
    if (liftRef.current) cancelLift(document.activeElement === handleEls.current.get(liftRef.current.id))
  }, [ids])

  // The release, FLIP: the rows stand in their new order with no transform moving, and the row
  // let go of eases from where it was into its slot (--ease-out, --duration-base: a calm stop,
  // no overshoot), lifted until it lands.
  React.useLayoutEffect(() => {
    if (!drop) return
    setDrop(null)
    // Focus goes to the handle of the row let go of (the press kept it off the handle), unless
    // it's somewhere else on the page that matters.
    const active = document.activeElement
    if (!active || active === document.body || listRef.current?.contains(active)) handleEls.current.get(drop.id)?.focus({ preventScroll: true })
    const rows = Array.from(rowEls.current.values())
    for (const el of rows) el.style.transition = 'none'
    listRef.current?.getBoundingClientRect()
    const row = rowEls.current.get(drop.id)
    const offset = row ? drop.top - row.getBoundingClientRect().top : 0
    if (row && Math.abs(offset) >= 0.5 && !prefersReducedMotion()) row.style.transform = `translateY(${offset}px)`
    row?.getBoundingClientRect()
    for (const el of rows) el.style.removeProperty('transition')
    if (!row || !row.style.transform) {
      setLanding(null)
      return
    }
    row.style.removeProperty('transform')
    let timer: ReturnType<typeof setTimeout> | undefined
    const land = (e?: TransitionEvent) => {
      if (e && (e.target !== row || e.propertyName !== 'transform')) return
      clearTimeout(timer)
      row.removeEventListener('transitionend', land)
      setLanding((id) => (id === drop.id ? null : id))
    }
    row.addEventListener('transitionend', land)
    timer = setTimeout(land, MOTION_MS)
  }, [drop])

  // What's shown: the app's order, or the keyboard's preview while a row is lifted.
  const shown = lift ? moveIn(items, lift.from, lift.to) : items

  // Each row's place while a pointer drag is on.
  const motionOf = (id: string, i: number): React.CSSProperties | undefined => {
    if (lift?.id === id) return { transform: `translateY(${-RISE}px)` }
    if (!drag) return undefined
    if (id === drag.id) return { ...CARRIED, transform: `translateY(${drag.dy - RISE}px)` }
    const { from, to, slot } = drag
    const by = from < to && i > from && i <= to ? -slot : to < from && i >= to && i < from ? slot : 0
    return by ? { transform: `translateY(${by}px)` } : undefined
  }

  const menuItems = (id: string, index: number) => {
    const last = shown.length - 1
    const go = (to: number) => {
      if (commit(id, index, to)) announce(labels.sortableListMoved(nameOf(id), to + 1, count()))
    }
    return [
      index > 0 && <DropdownMenuItem key="up" label={labels.sortableListMoveUp} layout="inline" onSelect={() => go(index - 1)} />,
      index < last && <DropdownMenuItem key="down" label={labels.sortableListMoveDown} layout="inline" onSelect={() => go(index + 1)} />,
      index > 1 && <DropdownMenuItem key="top" label={labels.sortableListMoveToTop} layout="inline" onSelect={() => go(0)} />,
      index < last - 1 && <DropdownMenuItem key="bottom" label={labels.sortableListMoveToBottom} layout="inline" onSelect={() => go(last)} />,
    ]
  }

  return (
    <>
      <ol
        ref={listRef}
        data-slot="sortable-list"
        data-dragging={drag ? 'pointer' : lift ? 'keyboard' : undefined}
        className={cn('relative m-0 flex w-full list-none flex-col gap-0.5 p-0', className)}
        {...props}
      >
        {shown.map((item, i) => {
          const name = getItemLabel(item)
          const dragging = drag?.id === item.id || lift?.id === item.id || landing === item.id
          const moving = !!drag && drag.id !== item.id
          const grip = (
            <Button
              ref={(el: HTMLButtonElement | null) => {
                if (el) handleEls.current.set(item.id, el)
                else handleEls.current.delete(item.id)
              }}
              variant="tertiary"
              size="xs"
              iconOnly
              disabled={disabled}
              data-slot="sortable-list-handle"
              aria-label={labels.sortableListReorder(name)}
              aria-describedby={hintId}
              onPointerDown={(e: React.PointerEvent<HTMLButtonElement>) => onPressStart(e, item.id, true)}
              onKeyDown={(e: React.KeyboardEvent<HTMLButtonElement>) => onHandleKeyDown(e, item.id)}
              onBlur={onHandleBlur}
              className={cn(
                'cursor-grab touch-none select-none [-webkit-touch-callout:none]',
                // On touch the 24px grip is hit 8px around it too: a 40px target, the row's height.
                'relative [@media(hover:none)]:overflow-visible [@media(hover:none)]:before:absolute [@media(hover:none)]:before:-inset-2',
              )}
            >
              <Grip />
            </Button>
          )
          return (
            <li
              key={item.id}
              ref={(el) => {
                if (el) rowEls.current.set(item.id, el)
                else rowEls.current.delete(item.id)
              }}
              data-slot="sortable-list-item"
              data-dragging={dragging || undefined}
              onPointerDown={handle ? undefined : (e) => onRowPointerDown(e, item.id)}
              style={motionOf(item.id, i)}
              className={cn(
                // The row bleeds 9px past the list on both sides (its 1px border and 8px of room), so the
                // grip's dots start on the list's start edge and the last control ends on its end edge.
                'group/sortable relative -mx-[9px] flex min-h-10 items-center gap-1 rounded-lg border border-strong border-transparent py-1.5 ps-0 pe-2',
                'transition-[background-color,border-color,box-shadow,transform,rotate] duration-(--duration-fast) ease-(--ease-out)',
                // Making room for a carried row, and landing one, take the calmer base duration.
                moving && 'duration-(--duration-base)',
                'data-dragging:duration-(--duration-base)',
                !handle && !disabled && 'cursor-grab touch-manipulation select-none [-webkit-touch-callout:none]',
                // Lifted while carried and until it lands: above the others, on the popover's surface, a soft shadow.
                'data-dragging:relative data-dragging:z-10 data-dragging:border-border-strong data-dragging:bg-bg-popover',
                'data-dragging:[box-shadow:0_4px_6px_-1px_var(--effect-shadow-sm),0_2px_4px_-2px_var(--effect-shadow-sm)]',
              )}
            >
              {/* Disabled, the handle opens nothing: Radix's trigger would still open on a press. */}
              {disabled ? (
                grip
              ) : (
                <DropdownMenu
                  trigger={grip}
                  open={menu === item.id}
                  onOpenChange={(open) => setMenu(open ? item.id : null)}
                  aria-label={labels.sortableListReorder(name)}
                >
                  {menuItems(item.id, i)}
                </DropdownMenu>
              )}
              {renderItem ? (
                renderItem(item, { index: i, dragging })
              ) : (
                <span className="min-w-0 flex-1 truncate text-sm leading-5 text-text-default">{name}</span>
              )}
            </li>
          )
        })}
      </ol>
      <span id={hintId} hidden>
        {labels.sortableListHint}
      </span>
      <div role="status" data-slot="sortable-list-status" className="sr-only">
        <span key={message.n}>{message.text}</span>
      </div>
    </>
  )
}

export interface SortableListItemProps extends Omit<React.ComponentProps<'div'>, 'title'> {
  title: React.ReactNode
  description?: React.ReactNode
  /** Before the title, shown as is: a Dot, an Avatar, an icon. */
  media?: React.ReactNode
  /** On the right in muted 13px: a count, a time, a Badge. Under the title where the row is too narrow for both. */
  meta?: React.ReactNode
  /** At the far right: a Switch, a Button, a DropdownMenu `⋯`. */
  actions?: React.ReactNode
}

/**
 * A rich row's content, after the handle, in Item's type: `media`, `title` (13px medium) over
 * `description` (13px muted, cut with an ellipsis), `meta` and `actions` on the right. The title
 * wraps rather than cuts, so a phone keeps the names whole, and where the row is too narrow for
 * the title (at least 128px) and `meta` side by side, `meta` goes under the title. Return it from
 * `renderItem`. Other props, `ref` included, go to its `div`.
 */
export function SortableListItem({ title, description, media, meta, actions, className, ...props }: SortableListItemProps) {
  return (
    <div data-slot="sortable-list-item-content" className={cn('flex min-w-0 flex-1 items-center gap-2.5', className)} {...props}>
      {media && <span className="flex shrink-0 items-center">{media}</span>}
      {/* Title and meta share a wrapping row: the title takes at least 128px, so where the two
          don't fit side by side meta wraps under it, the same on every row. */}
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2">
        <div className="min-w-0 grow basis-32">
          <div className="text-sm leading-5 font-medium text-text-default">{title}</div>
          {description && <p className="truncate text-sm leading-5 text-text-muted">{description}</p>}
        </div>
        {meta && <div className="max-w-full truncate text-sm leading-5 text-text-muted tabular-nums">{meta}</div>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
    </div>
  )
}

/** Satin's reorder grip (DecisionCard's ranking, from Figma): six dots, 8 × 14, in the handle's muted colour. */
function Grip() {
  return (
    <svg viewBox="0 0 8 14" aria-hidden className="shrink-0 fill-current">
      {[1.25, 6.75, 12.25].map((cy) => (
        <React.Fragment key={cy}>
          <circle cx="1.25" cy={cy} r="1.25" />
          <circle cx="6.25" cy={cy} r="1.25" />
        </React.Fragment>
      ))}
    </svg>
  )
}
