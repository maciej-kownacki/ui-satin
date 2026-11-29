'use client'

import * as React from 'react'
import { measure } from './pixel-motion'
import { SLIDE_EASING, SLIDE_MS } from './sliding-indicator'

/**
 * One hover highlight per list that slides from row to row instead of each row lighting up on
 * its own. It appears in place when the pointer comes onto a row (150 ms fade on --ease-out),
 * glides to the next row on the sliding pill's motion (300 ms on cubic-bezier(0.32, 0.72, 0, 1),
 * transform with width and height), holds in the gaps between rows and fades out when the
 * pointer leaves. While the pointer moves over a row the highlight leans up to 4px (3px on a row
 * 60px wide or less) across and 2px up or down towards it, on a CSS transition of the CSS
 * `translate` property, kept apart from the glide's `transform`, and never past the container's
 * own box. No spring: the transition carries the lean and the return. Keyboard focus
 * (focus-visible) moves it at once. With reduced motion every move jumps, fades are instant and
 * it doesn't lean.
 *
 * `containerRef` is the positioned list (`relative isolate`), `itemSelector` finds its rows.
 * Render an `aria-hidden` span with the returned `ref` absolutely at top and left 0 of the
 * container, `pointer-events-none`, before the rows, and make the rows `relative` so they paint
 * over it. Until it runs (`ready`), let the rows paint their own hover fill. The row under the
 * highlight carries `data-glide-current`, so the rows around it can follow it (drop a line).
 *
 * Content scrolled under a resting pointer moves the highlight to the row now under it, at once.
 * A pointer leaving while a row has keyboard focus (focus-visible) leaves the highlight on that
 * row; focus leaving while the pointer is over the list leaves it where it is. A row removed from
 * under it hides it.
 * @internal Shared by Satin's own components; not part of the public API and may change in any release.
 */
const FADE_MS = 150
const FADE_EASING = 'cubic-bezier(0.23, 1, 0.32, 1)'
const LEAN_X = 4
const LEAN_X_NARROW = 3
const NARROW_ROW = 60
const LEAN_Y = 2
const LEAN_TRANSITION = `translate ${SLIDE_MS}ms ${SLIDE_EASING}`

type Box = { x: number; y: number; w: number; h: number }

export interface HoverGlideOptions {
  /** Off: the highlight glides but doesn't lean towards the pointer. */
  lean?: boolean
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** A computed `translate` ("none", "4px", "4px 2px") as x and y. */
function translateOf(el: Element) {
  const [x = 0, y = 0] = (getComputedStyle(el).translate || 'none')
    .split(' ')
    .map((v) => parseFloat(v))
    .map((v) => (Number.isFinite(v) ? v : 0))
  return { x, y }
}

export function useHoverGlide<T extends HTMLElement = HTMLSpanElement>(
  containerRef: React.RefObject<HTMLElement | null>,
  itemSelector: string,
  { lean: leanOn = true }: HoverGlideOptions = {},
) {
  // A callback ref, so the hook attaches whenever the span mounts (a list shown later included).
  const [span, setSpan] = React.useState<T | null>(null)
  const [ready, setReady] = React.useState(false)

  React.useEffect(() => {
    const list = containerRef.current
    const el = span
    if (!list || !el) return
    let current: HTMLElement | null = null
    let shown = false
    let move: Animation | null = null
    let fade: Animation | null = null
    // Where the pointer last was over the list (null once it has left), for a scroll under it.
    let pointer: { clientX: number; clientY: number } | null = null
    el.style.opacity = '0'

    // The row under the highlight carries data-glide-current, so its neighbours can follow it.
    const setCurrent = (row: HTMLElement | null) => {
      if (row === current) return
      current?.removeAttribute('data-glide-current')
      current = row
      row?.setAttribute('data-glide-current', '')
    }

    // The container's frame: its rect, its scale (a dialog zooming in, a demo fitted to the
    // window) and the span's top left 0 on screen, its padding edge where it is scrolled to 0.
    const frame = () => {
      const box = list.getBoundingClientRect()
      const layout = measure(list).width
      const k = layout > 0 && box.width > 0 ? box.width / layout : 1
      const cs = getComputedStyle(list)
      const ox = box.left + ((parseFloat(cs.borderLeftWidth) || 0) - list.scrollLeft) * k
      const oy = box.top + ((parseFloat(cs.borderTopWidth) || 0) - list.scrollTop) * k
      return { box, k, ox, oy }
    }

    // A row's box in the span's own pixels. Each edge goes onto the nearest device pixel of the
    // screen, not of the container: the screen coordinate is snapped and the container's origin
    // taken back out (snap(ox + l) - ox), so a container that sits between device pixels doesn't
    // put the highlight off the grid. Only where nothing scales it: under a scale the device grid
    // doesn't fall on the span's pixels, and the box stays unrounded.
    const boxOf = (row: HTMLElement): Box => {
      const { k, ox, oy } = frame()
      const r = row.getBoundingClientRect()
      if (Math.abs(k - 1) > 0.001) return { x: (r.left - ox) / k, y: (r.top - oy) / k, w: r.width / k, h: r.height / k }
      const dpr = window.devicePixelRatio || 1
      const snap = (v: number) => Math.round(v * dpr) / dpr
      const left = snap(r.left)
      const top = snap(r.top)
      return { x: left - ox, y: top - oy, w: snap(r.right) - left, h: snap(r.bottom) - top }
    }

    // Where the span is on screen now, mid-glide included, with its lean taken back out.
    const onScreen = (): Box => {
      const { k, ox, oy } = frame()
      const r = el.getBoundingClientRect()
      const pull = translateOf(el)
      return { x: (r.left - ox) / k - pull.x, y: (r.top - oy) / k - pull.y, w: r.width / k, h: r.height / k }
    }

    const transformOf = (b: Box) => `translate(${b.x}px, ${b.y}px)`
    const put = (b: Box) => {
      el.style.transform = transformOf(b)
      el.style.width = `${b.w}px`
      el.style.height = `${b.h}px`
    }

    const moveTo = (row: HTMLElement, glide: boolean) => {
      const to = boxOf(row)
      setCurrent(row)
      if (!glide || !shown || reducedMotion() || typeof el.animate !== 'function') {
        move?.cancel()
        move = null
        put(to)
        return
      }
      // Read before cancelling: a change mid-glide carries on from where it is.
      const from = onScreen()
      move?.cancel()
      put(to)
      if (Math.abs(from.x - to.x) < 0.5 && Math.abs(from.y - to.y) < 0.5 && Math.abs(from.w - to.w) < 0.5 && Math.abs(from.h - to.h) < 0.5) return
      // motion-allow: the glide's width and height move with its transform, so its corners don't stretch (MOTION.md rule 1)
      move = el.animate(
        [
          { transform: transformOf(from), width: `${from.w}px`, height: `${from.h}px` },
          // motion-allow: as above, the glide's own keyframes
          { transform: transformOf(to), width: `${to.w}px`, height: `${to.h}px` },
        ],
        { duration: SLIDE_MS, easing: SLIDE_EASING },
      )
    }

    const fadeTo = (opacity: number, instant: boolean) => {
      const now = parseFloat(getComputedStyle(el).opacity)
      fade?.cancel()
      fade = null
      el.style.opacity = String(opacity)
      if (instant || reducedMotion() || typeof el.animate !== 'function' || !Number.isFinite(now) || now === opacity) return
      fade = el.animate([{ opacity: now }, { opacity }], { duration: FADE_MS, easing: FADE_EASING })
    }

    // The lean back to 0: on the same transition, or at once (the keyboard, reduced motion).
    const release = (instant: boolean) => {
      const now = instant || reducedMotion()
      el.style.transition = now ? 'none' : LEAN_TRANSITION
      el.style.translate = now ? '' : '0px'
    }

    const lean = (row: HTMLElement, e: { clientX: number; clientY: number }) => {
      if (!leanOn || reducedMotion()) return release(true)
      const { box, k } = frame()
      const r = row.getBoundingClientRect()
      if (r.width <= 0 || r.height <= 0) return
      const nx = clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2), -1, 1)
      const ny = clamp((e.clientY - (r.top + r.height / 2)) / (r.height / 2), -1, 1)
      const max = r.width / k <= NARROW_ROW ? LEAN_X_NARROW : LEAN_X
      // Never past the container's own box.
      const x = clamp(nx * max, -Math.max(0, (r.left - box.left) / k), Math.max(0, (box.right - r.right) / k))
      const y = clamp(ny * LEAN_Y, -Math.max(0, (r.top - box.top) / k), Math.max(0, (box.bottom - r.bottom) / k))
      el.style.transition = LEAN_TRANSITION
      el.style.translate = `${x}px ${y}px`
    }

    const show = (instant: boolean) => {
      if (shown) return
      shown = true
      fadeTo(1, instant)
    }

    const hide = () => {
      setCurrent(null)
      if (!shown) return
      shown = false
      release(false)
      fadeTo(0, false)
    }

    const rowFrom = (target: EventTarget | null) => {
      const row = target instanceof Element ? target.closest<HTMLElement>(itemSelector) : null
      return row && list.contains(row) ? row : null
    }

    const onMove = (e: PointerEvent) => {
      // A touch has no hover; the highlight would stay where the finger lifted.
      if (e.pointerType === 'touch') return
      pointer = { clientX: e.clientX, clientY: e.clientY }
      const row = rowFrom(e.target)
      if (!row) {
        // In the gap between rows the pointer is over their container: hold on the last row so
        // the highlight glides on to the next instead of fading out and back in. Anything else
        // (a heading, a field) ends the hover.
        const t = e.target
        if (t === list || (t instanceof Element && list.contains(t) && t.querySelector(itemSelector))) return
        return hide()
      }
      if (!shown) {
        moveTo(row, false)
        show(false)
      } else if (row !== current) moveTo(row, true)
      lean(row, e)
    }

    const focusVisible = (row: HTMLElement) => {
      try {
        return row.matches(':focus-visible')
      } catch {
        return true
      }
    }
    const hovered = () => {
      try {
        return list.matches(':hover')
      } catch {
        return false
      }
    }

    // The keyboard: no motion (MOTION.md rule 6).
    const onFocusIn = (e: FocusEvent) => {
      if (current && !current.isConnected) hide()
      const row = rowFrom(e.target)
      if (!row || !focusVisible(row)) return
      release(true)
      moveTo(row, false)
      show(true)
    }
    const onFocusOut = (e: FocusEvent) => {
      if (current && !current.isConnected) return hide()
      const to = e.relatedTarget
      if (to instanceof Node && list.contains(to)) return
      // The pointer is still over the list: its next move retargets the highlight.
      if (pointer || hovered()) return
      hide()
    }

    const onLeave = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      pointer = null
      // A row with keyboard focus keeps the highlight: the pointer only borrowed it.
      const focused = rowFrom(document.activeElement)
      if (focused && focusVisible(focused)) {
        release(false)
        if (focused !== current) moveTo(focused, true)
        show(false)
        return
      }
      hide()
    }

    // Content scrolled under a resting pointer: the row under it now, at once, or none.
    const onScroll = (e: Event) => {
      if (!pointer) return
      const t = e.target
      if (t instanceof Node && t !== document && !t.contains(list)) return
      const under = typeof document.elementFromPoint === 'function' ? document.elementFromPoint(pointer.clientX, pointer.clientY) : null
      const row = rowFrom(under)
      if (!row) return hide()
      moveTo(row, false)
      show(false)
      lean(row, pointer)
    }

    list.addEventListener('pointermove', onMove)
    list.addEventListener('pointerover', onMove)
    list.addEventListener('pointerleave', onLeave)
    list.addEventListener('focusin', onFocusIn)
    list.addEventListener('focusout', onFocusOut)
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    // A row removed from under the highlight hides it.
    const mutations =
      typeof MutationObserver === 'undefined'
        ? null
        : new MutationObserver(() => {
            if (current && !current.isConnected) hide()
          })
    mutations?.observe(list, { childList: true, subtree: true })
    // A resize puts it back on its row without a glide.
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            if (!shown || !current) return
            if (current.isConnected && list.contains(current)) moveTo(current, false)
            else hide()
          })
    observer?.observe(list)
    setReady(true)
    return () => {
      list.removeEventListener('pointermove', onMove)
      list.removeEventListener('pointerover', onMove)
      list.removeEventListener('pointerleave', onLeave)
      list.removeEventListener('focusin', onFocusIn)
      list.removeEventListener('focusout', onFocusOut)
      document.removeEventListener('scroll', onScroll, { capture: true })
      observer?.disconnect()
      mutations?.disconnect()
      move?.cancel()
      fade?.cancel()
      setCurrent(null)
      setReady(false)
    }
  }, [containerRef, span, itemSelector, leanOn])

  return { ref: setSpan as React.RefCallback<T>, ready }
}
