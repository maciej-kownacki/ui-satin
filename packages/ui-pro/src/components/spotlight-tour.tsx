'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@uisatin/ui/button'
import { Floating, type FloatingSide, type FloatingVirtualElement } from '@uisatin/ui/floating'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'
import { PopoverPanel } from '@uisatin/ui/popover'

/**
 * Spotlight tour: a new user walked through three or four parts of a screen, once. The screen
 * dims (Dialog's black-a40 scrim) except for a rounded hole around the current step's target,
 * and a coachmark next to it (Popover's panel) says what it is: the title, one sentence, and a
 * footer with Skip, a dot per step in its middle, and Previous and Next (Done on the last step).
 *
 * - The dim is one layer with a `clip-path: path(evenodd, …)` cutout. It takes every click
 *   outside the hole (without taking focus from the coachmark); a transparent blocker covers the
 *   hole too unless the step is `interactive`, which lets the target be clicked and tabbed to.
 *   The hole's edges sit on whole pixels; its corners follow the target's (its radius plus
 *   `padding`), or `radius`. A second layer, clipped the same way, draws a hairline
 *   (`--border-width-strong` in `--text-subtle`) around the hole, so it reads on a dark UI too.
 * - Between steps the hole and its hairline glide to the next target (clip-path,
 *   `--duration-slow` on `--ease-in-out`) and the coachmark fades in where it lands (opacity
 *   only, so it is 8px off the hole on every frame). Scrolling and resizing move them at once,
 *   with no motion. Under reduced motion every change is instant.
 * - The target is scrolled into view (instantly, `block: nearest`) when its step comes up, then
 *   measured. The coachmark is anchored with Floating to the hole's own rect, 8px off its edge:
 *   `placement` side (bottom by default), flipped and shifted to stay 8px inside the viewport and
 *   `container`, and never wider than the container less 16px.
 * - A step whose target isn't on the page, or isn't rendered (`display: none` on a narrow
 *   screen), is skipped, and the dots and `stepOf` count only the steps that show (`skipMissing`). With
 *   `skipMissing={false}`, or when no step has a target, it gets a coachmark centred in the
 *   container (or the viewport) over a full dim, and a warning in the console.
 * - It's modal in effect: Tab stays in the coachmark (and the target, when `interactive`), Escape
 *   skips, and when the tour ends focus goes back to where it was before it opened.
 * - `container` keeps the dim inside one positioned element (a demo box, a panel): the layer is
 *   portaled into it and covers it. Selector targets are looked up inside it. The coachmark still
 *   floats on `body`, above it, but stays inside the container wherever it fits.
 *
 * `open` / `defaultOpen` / `onOpenChange` and `step` / `defaultStep` / `onStepChange` can each be
 * controlled. Done calls `onFinish`, Skip and Escape `onSkip`; both close it. Uncontrolled, the
 * step goes back to `defaultStep` when it closes. Every word is in SatinLabels. Other props, `ref`
 * included, go to the coachmark's panel (the `div` with `role="dialog"`).
 */

const useLabels = useSatinLabels

/** What a step points at: a CSS selector, a ref, or a function that finds the element. */
export type SpotlightTourTarget = string | React.RefObject<Element | null> | (() => Element | null)

export interface SpotlightTourStep {
  id: string
  /** A selector (looked up in `container`, else the document), a ref, or a function. */
  target: SpotlightTourTarget
  title: React.ReactNode
  /** One sentence on what the target is for. */
  body: React.ReactNode
  /** The side of the target the coachmark takes; it flips when there's no room. @default 'bottom' */
  placement?: FloatingSide
  /** Let the target be clicked and reached with Tab while this step shows. @default false */
  interactive?: boolean
  /**
   * An image over the title, the coachmark's full width with no padding, its top corners clipped
   * to the coachmark's. A URL (decorative: the title and body say it all), or `{ src, alt }` when
   * the picture carries something the words don't. Its height follows the picture's own ratio.
   */
  image?: string | { src: string; alt: string }
}

export interface SpotlightTourProps extends Omit<React.ComponentProps<'div'>, 'title' | 'children'> {
  steps: SpotlightTourStep[]
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** The step showing, from 0. */
  step?: number
  defaultStep?: number
  onStepChange?: (step: number) => void
  /** Done on the last step. */
  onFinish?: () => void
  /** Skip, or Escape. */
  onSkip?: () => void
  /** A positioned element to keep the dim inside. @default document.body */
  container?: HTMLElement | null
  /** Room between the target and the edge of the hole, in px. @default 8 */
  padding?: number
  /** The hole's corner radius in px. By default the target's own radius plus `padding`. */
  radius?: number
  /**
   * Skip a step whose target isn't on the page or isn't rendered; the dots and `stepOf` count
   * only the steps that show. Off, such a step gets a centred coachmark. @default true
   */
  skipMissing?: boolean
}

function useControllable<T>(value: T | undefined, initial: T, onChange?: (next: T) => void) {
  const [inner, setInner] = React.useState(initial)
  const current = value !== undefined ? value : inner
  const set = React.useCallback(
    (next: T) => {
      setInner(next)
      onChange?.(next)
    },
    [onChange],
  )
  return [current, set, setInner] as const
}

function resolveTarget(target: SpotlightTourTarget, container: HTMLElement | null | undefined): Element | null {
  if (typeof target === 'string') {
    try {
      return (container ?? document).querySelector(target)
    } catch {
      return null
    }
  }
  if (typeof target === 'function') return target()
  return target.current
}

/** The step's target if it's on the page and rendered (not inside `display: none`). */
function findTarget(target: SpotlightTourTarget, container: HTMLElement | null | undefined): Element | null {
  const el = resolveTarget(target, container)
  if (!el?.isConnected) return null
  const check = (el as { checkVisibility?: () => boolean }).checkVisibility
  return typeof check === 'function' && !check.call(el) ? null : el
}

/**
 * The hole in viewport px, its edges rounded to whole pixels so the hole is crisp. The dim's
 * cutout, the blocker and the coachmark's anchor are all this one rect, so the coachmark, placed
 * `sideOffset` off it, lands exactly that far from the hole on every side.
 */
function holeRect(target: Element, padding: number) {
  const t = target.getBoundingClientRect()
  const left = Math.round(t.left - padding)
  const top = Math.round(t.top - padding)
  const right = Math.round(t.right + padding)
  const bottom = Math.round(t.bottom + padding)
  return { rect: t, left, top, width: right - left, height: bottom - top }
}

/** The gap between the hole and the coachmark, and between the coachmark and the container's edge. */
const GAP = 8

/**
 * The container's inner box shrunk to whole viewport pixels (left and top rounded up, right and
 * bottom down), as an offset from the layer's corner and a size. Floating keeps the coachmark
 * 8px inside it, and rounds its own position to whole pixels, so against a container that sits on
 * a half pixel the margin never comes out under 8.
 */
function boundsRect(box: { left: number; top: number; right: number; bottom: number }) {
  const left = Math.ceil(box.left)
  const top = Math.ceil(box.top)
  return {
    x: left - box.left,
    y: top - box.top,
    width: Math.max(0, Math.floor(box.right) - left),
    height: Math.max(0, Math.floor(box.bottom) - top),
  }
}

/** The target's top-left corner radius in px (a percentage taken of its shorter side). */
function cornerRadius(el: Element, rect: DOMRect): number {
  const value = getComputedStyle(el).borderTopLeftRadius
  const n = parseFloat(value)
  if (!Number.isFinite(n)) return 0
  return value.trim().endsWith('%') ? (n / 100) * Math.min(rect.width, rect.height) : n
}

const round = (n: number) => Math.round(n * 100) / 100

/**
 * A rounded rect drawn with the same commands every time (four lines, four arcs, even at
 * radius 0 or size 0), so the browser can interpolate one path into the next.
 */
function roundedRect(x: number, y: number, w: number, h: number, r: number): string {
  const [X, Y, R] = [x, y, r].map(round)
  const X2 = round(x + w)
  const Y2 = round(y + h)
  return (
    `M${round(X + R)} ${Y}H${round(X2 - R)}A${R} ${R} 0 0 1 ${X2} ${round(Y + R)}` +
    `V${round(Y2 - R)}A${R} ${R} 0 0 1 ${round(X2 - R)} ${Y2}` +
    `H${round(X + R)}A${R} ${R} 0 0 1 ${X} ${round(Y2 - R)}` +
    `V${round(Y + R)}A${R} ${R} 0 0 1 ${round(X + R)} ${Y}Z`
  )
}

/** The whole layer with the hole cut out (evenodd). */
function holePath(width: number, height: number, x: number, y: number, w: number, h: number, r: number): string {
  return `M0 0H${round(width)}V${round(height)}H0Z` + roundedRect(x, y, w, h, r)
}

/** A band `b` px wide around the hole (evenodd): the hairline layer shows only this. */
function ringPath(x: number, y: number, w: number, h: number, r: number, b: number): string {
  return roundedRect(x - b, y - b, w + b * 2, h + b * 2, r + b) + roundedRect(x, y, w, h, r)
}

const stopFocus = (e: React.MouseEvent) => e.preventDefault()

const TABBABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]'

function tabbables(root: Element | null, self = false): HTMLElement[] {
  if (!root) return []
  const inside = Array.from(root.querySelectorAll<HTMLElement>(TABBABLE))
  const list = self && root.matches(TABBABLE) ? [root as HTMLElement, ...inside] : inside
  return list.filter((el) => !el.closest('[inert]') && el.getAttribute('aria-hidden') !== 'true')
}

const warned = new Set<string>()

export function SpotlightTour({
  steps,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  step: stepProp,
  defaultStep = 0,
  onStepChange,
  onFinish,
  onSkip,
  container,
  padding = 8,
  radius,
  skipMissing = true,
  ref,
  ...props
}: SpotlightTourProps) {
  const labels = useLabels()
  const uid = React.useId()
  const [openState, setOpen] = useControllable(openProp, defaultOpen, onOpenChange)
  const [rawIndex, setIndex, setInnerIndex] = useControllable(stepProp, defaultStep, onStepChange)
  const count = steps.length
  const open = openState && count > 0
  const index = Math.min(Math.max(0, rawIndex), Math.max(0, count - 1))
  const current = steps[index] as SpotlightTourStep | undefined

  const [mounted, setMounted] = React.useState(false)
  React.useEffect(() => setMounted(true), [])

  const overlayRef = React.useRef<HTMLDivElement>(null)
  const ringRef = React.useRef<HTMLDivElement>(null)
  const blockerRef = React.useRef<HTMLDivElement>(null)
  const panelRef = React.useRef<HTMLDivElement | null>(null)
  const boundsRef = React.useRef<HTMLDivElement | null>(null)
  const floatUpdate = React.useRef<(() => void) | null>(null)
  const pathRef = React.useRef('')
  const scrolledRef = React.useRef<Element | null>(null)
  const shownRef = React.useRef(false)
  const glideRef = React.useRef(false)
  const [target, setTarget] = React.useState<Element | null>(null)
  const [resolvedIndex, setResolvedIndex] = React.useState(-1)
  // The steps the tour goes through, by index: all of them, or those whose target shows.
  const [shown, setShown] = React.useState<number[]>([])
  const order = shown.length ? shown : steps.map((_, i) => i)
  const at = order.indexOf(index)
  const prevIndex = at > 0 ? order[at - 1] : undefined
  const nextIndex = at >= 0 ? order[at + 1] : undefined
  const last = nextIndex === undefined
  // Each step's panel is a new element (keyed by step), so this changes once a step.
  const [panelEl, setPanelEl] = React.useState<HTMLDivElement | null>(null)
  // The element the coachmark stays inside (a whole-pixel copy of the container's inner box), and
  // the widest it may be there: the container less 8px a side.
  const [bounds, setBounds] = React.useState<HTMLDivElement | null>(null)
  const [room, setRoom] = React.useState<number | null>(null)
  const setBoundsEl = React.useCallback((el: HTMLDivElement | null) => {
    boundsRef.current = el
    setBounds(el)
  }, [])

  // The steps and setIndex as of this render, for the target effect below: an inline `steps`
  // array or `onStepChange` is new every render, and mustn't re-run it (and scroll again).
  const stepsRef = React.useRef(steps)
  const setIndexRef = React.useRef(setIndex)
  React.useLayoutEffect(() => {
    stepsRef.current = steps
    setIndexRef.current = setIndex
  })
  // What the target effect depends on: which steps there are, not the array's identity.
  const stepKey = steps.map((s) => s.id).join('\n')

  const setPanel = React.useCallback(
    (el: HTMLDivElement | null) => {
      panelRef.current = el
      setPanelEl(el)
      if (typeof ref === 'function') ref(el)
      else if (ref) (ref as React.RefObject<HTMLDivElement | null>).current = el
    },
    [ref],
  )

  const close = React.useCallback(() => {
    setOpen(false)
    // Uncontrolled, the next run starts from the beginning.
    setInnerIndex(defaultStep)
  }, [setOpen, setInnerIndex, defaultStep])

  const skip = React.useCallback(() => {
    onSkip?.()
    close()
  }, [onSkip, close])

  const next = () => {
    if (nextIndex === undefined) {
      onFinish?.()
      close()
    } else setIndex(nextIndex)
  }
  const back = () => {
    if (prevIndex !== undefined) setIndex(prevIndex)
  }

  // Find the step's target and bring it into view before anything is measured; a step whose
  // target doesn't show is passed over, forward first. A step change while the hole already
  // shows makes the next measure glide. Runs when the step, the set of steps or the container
  // changes, not on every render; the target is scrolled to once, when it comes up.
  React.useLayoutEffect(() => {
    const steps = stepsRef.current
    const current = steps[index]
    if (!open || !mounted || !current) {
      shownRef.current = false
      pathRef.current = ''
      scrolledRef.current = null
      setTarget(null)
      setResolvedIndex(-1)
      setShown((prev) => (prev.length ? [] : prev))
      return
    }
    const present = steps.map((s) => findTarget(s.target, container))
    const skipping = skipMissing && present.some(Boolean)
    if (skipping && !present[index]) {
      let to = -1
      for (let i = index + 1; i < count && to < 0; i++) if (present[i]) to = i
      for (let i = index - 1; i >= 0 && to < 0; i--) if (present[i]) to = i
      setIndexRef.current(to)
      return
    }
    const list = steps.map((_, i) => i).filter((i) => !skipping || present[i])
    setShown((prev) => (prev.length === list.length && prev.every((v, i) => v === list[i]) ? prev : list))
    const el = present[index]
    if (el && el !== scrolledRef.current) el.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
    scrolledRef.current = el
    if (!el && !warned.has(current.id)) {
      warned.add(current.id)
      console.warn(`SpotlightTour: step "${current.id}" has no target on the page, so its coachmark is centred over a full dim.`)
    }
    glideRef.current = shownRef.current
    setTarget(el)
    setResolvedIndex(index)
  }, [open, mounted, index, stepKey, count, container, skipMissing])

  // Floating places the coachmark off the hole's own rect (the one the cutout and the blocker
  // use), so the gap is exactly GAP on every side.
  const anchor = React.useMemo<FloatingVirtualElement | null>(() => {
    if (!target) return null
    return {
      getBoundingClientRect: () => {
        const { left, top, width, height } = holeRect(target, padding)
        return { x: left, y: top, left, top, width, height, right: left + width, bottom: top + height, toJSON: () => ({}) } as DOMRect
      },
      contextElement: target,
    }
  }, [target, padding])

  /** Draws the hole around the target (or none) and moves the blocker over it. */
  const measure = React.useCallback(
    (glide: boolean) => {
      const overlay = overlayRef.current
      if (!overlay) return
      const box = overlay.getBoundingClientRect()
      // The coachmark's room in the container: a whole-pixel box to stay inside, and a width cap.
      const fit = boundsRef.current
      if (fit) {
        const b = boundsRect(box)
        fit.style.transform = `translate(${round(b.x)}px, ${round(b.y)}px)`
        fit.style.width = `${b.width}px`
        fit.style.height = `${b.height}px`
        setRoom(Math.max(0, b.width - GAP * 2))
        floatUpdate.current?.()
      }
      let [x, y, w, h, r] = [box.width / 2, box.height / 2, 0, 0, 0]
      if (target) {
        const hole = holeRect(target, padding)
        x = hole.left - box.left
        y = hole.top - box.top
        w = hole.width
        h = hole.height
        r = Math.max(0, Math.min(radius ?? cornerRadius(target, hole.rect) + padding, w / 2, h / 2))
      }
      const blocker = blockerRef.current
      if (blocker) {
        blocker.style.transform = `translate(${round(x)}px, ${round(y)}px)`
        blocker.style.width = `${round(w)}px`
        blocker.style.height = `${round(h)}px`
      }
      const d = holePath(box.width, box.height, x, y, w, h, r)
      if (d === pathRef.current) return
      const ring = ringRef.current
      // The hairline's width is Satin's interactive stroke; none while there's no hole.
      const b = target && ring ? parseFloat(getComputedStyle(ring).getPropertyValue('--border-width-strong')) || 1 : 0
      // Only a step change glides; following a scroll or a resize is instant.
      for (const layer of [overlay, ring]) {
        if (!layer) continue
        if (glide) layer.setAttribute('data-glide', '')
        else layer.removeAttribute('data-glide')
      }
      pathRef.current = d
      overlay.style.clipPath = `path(evenodd, "${d}")`
      if (ring) ring.style.clipPath = `path(evenodd, "${ringPath(x, y, w, h, r, b)}")`
    },
    [target, padding, radius],
  )

  React.useLayoutEffect(() => {
    if (!open || resolvedIndex !== index) return
    measure(glideRef.current)
    glideRef.current = false
    shownRef.current = true
  }, [open, resolvedIndex, index, measure])

  // Follow the target and the layer as the page scrolls or anything resizes, once a frame.
  React.useEffect(() => {
    if (!open) return
    let frame = 0
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => measure(false))
    }
    window.addEventListener('resize', schedule)
    document.addEventListener('scroll', schedule, { capture: true, passive: true })
    const observer = new ResizeObserver(schedule)
    if (target) observer.observe(target)
    if (overlayRef.current) observer.observe(overlayRef.current)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', schedule)
      document.removeEventListener('scroll', schedule, { capture: true })
      observer.disconnect()
    }
  }, [open, target, measure])

  // Focus goes back to where it was when the tour ends (if that element is still on the page).
  React.useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    return () => {
      if (previous?.isConnected && previous !== document.body) previous.focus({ preventScroll: true })
    }
  }, [open])

  // Each step takes focus as its panel mounts. Floating keeps its layer hidden until the first
  // position lands, so the first focus may need a frame or two.
  React.useEffect(() => {
    if (!panelEl) return
    let frame = 0
    let tries = 0
    const focus = () => {
      if (!panelEl.contains(document.activeElement)) panelEl.focus({ preventScroll: true })
      if (!panelEl.contains(document.activeElement) && ++tries < 6) frame = requestAnimationFrame(focus)
    }
    focus()
    return () => cancelAnimationFrame(frame)
  }, [panelEl])

  // Tab stays in the coachmark (and the target when it's interactive); Escape skips.
  const interactive = !!current?.interactive
  React.useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      if (e.key === 'Escape') {
        e.preventDefault()
        skip()
        return
      }
      if (e.key !== 'Tab') return
      const list = [...tabbables(panelRef.current), ...(interactive ? tabbables(target, true) : [])]
      e.preventDefault()
      if (!list.length) return panelRef.current?.focus({ preventScroll: true })
      const at = list.indexOf(document.activeElement as HTMLElement)
      const to = at < 0 ? (e.shiftKey ? list.length - 1 : 0) : (at + (e.shiftKey ? -1 : 1) + list.length) % list.length
      list[to].focus({ preventScroll: true })
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, skip, interactive, target])

  if (!open || !mounted || !current) return null

  const ready = resolvedIndex === index
  const missing = ready && !target
  const place = at >= 0 ? at + 1 : index + 1
  const total = order.length
  const position = container ? 'absolute' : 'fixed'
  const bodyId = `${uid}-body`

  const panel = (
    <div
      key={index}
      data-slot="spotlight-tour-coachmark"
      className="pointer-events-auto animate-[satin-fade-in_var(--duration-base)_var(--ease-out)]"
    >
      <PopoverPanel
        {...props}
        ref={setPanel}
        // Inside a container, no wider than it less 8px a side.
        style={container && room !== null ? { maxWidth: `min(100vw - 16px, ${room}px)`, ...props.style } : props.style}
        tabIndex={-1}
        aria-describedby={bodyId}
        data-step={current.id}
        closeButton={false}
        // 352px, not Popover's 320: Skip, four dots exactly in the middle, and Previous and Next fit.
        className={cn('w-[352px] focus-visible:outline-none', props.className)}
        title={
          <>
            {current.title}
            <span className="sr-only">, {labels.stepOf(place, total)}</span>
          </>
        }
        description={<span id={bodyId}>{current.body}</span>}
        media={
          current.image ? (
            <img
              src={typeof current.image === 'string' ? current.image : current.image.src}
              alt={typeof current.image === 'string' ? '' : current.image.alt}
              data-slot="spotlight-tour-image"
              className="block h-auto w-full"
            />
          ) : undefined
        }
        body={
          // Skip, the step dots and the buttons. The dots sit in the footer's middle; when Previous
          // and Next need more than half of what is left, they push the dots that far to the start.
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <Button variant="tertiary" onClick={skip} className="justify-self-start">
              {labels.skip}
            </Button>
            <StepDots place={place} total={total} />
            <div className="flex items-center gap-2 justify-self-end">
              {prevIndex !== undefined && (
                <Button variant="secondary" onClick={back}>
                  {labels.previous}
                </Button>
              )}
              <Button onClick={next}>{last ? labels.done : labels.next}</Button>
            </div>
          </div>
        }
      />
    </div>
  )

  return (
    <>
      {createPortal(
        <>
          <div
            ref={overlayRef}
            data-slot="spotlight-tour"
            aria-hidden
            className={cn(position, 'inset-0 z-50 bg-black-a40 animate-[satin-fade-in_var(--duration-slow)_var(--ease-out)]')}
            onMouseDown={stopFocus}
            onTransitionEnd={(e) => e.currentTarget.removeAttribute('data-glide')}
          />
          <div
            ref={ringRef}
            data-slot="spotlight-tour-ring"
            aria-hidden
            className={cn(position, 'pointer-events-none inset-0 z-50 animate-[satin-fade-in_var(--duration-slow)_var(--ease-out)]')}
            // Nothing shows until the script clips it to the band around the hole.
            style={{ clipPath: 'inset(50%)', background: 'var(--text-subtle)' }}
            onTransitionEnd={(e) => e.currentTarget.removeAttribute('data-glide')}
          />
          {!interactive && (
            <div
              ref={blockerRef}
              data-slot="spotlight-tour-blocker"
              aria-hidden
              className={cn(position, 'top-0 left-0 z-50')}
              onMouseDown={stopFocus}
            />
          )}
          {container && <div ref={setBoundsEl} aria-hidden className="pointer-events-none absolute top-0 left-0" />}
          {missing && (
            <div className={cn(position, 'pointer-events-none inset-0 z-50 grid place-items-center p-4')}>{panel}</div>
          )}
        </>,
        container ?? document.body,
      )}
      {/* Stays mounted from step to step, so the layer doesn't hide and re-measure each time. */}
      {target && (
        <Floating
          anchor={anchor}
          side={current.placement ?? 'bottom'}
          sideOffset={GAP}
          collisionPadding={GAP}
          collisionBoundary={container ? bounds : undefined}
          updateRef={floatUpdate}
        >
          {() => panel}
        </Floating>
      )}
    </>
  )
}

/**
 * One mark per step, for the eye only (the title reads `stepOf`): the current step a 16 × 6 pill
 * in the primary colour, the steps done 6px dots in the muted text colour, the ones to come
 * 6px dots in the strong border colour.
 */
function StepDots({ place, total }: { place: number; total: number }) {
  return (
    <span aria-hidden data-slot="spotlight-tour-steps" className="flex items-center gap-1">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          data-state={i + 1 === place ? 'current' : i + 1 < place ? 'done' : 'upcoming'}
          className={cn(
            'h-1.5 shrink-0 rounded-full',
            i + 1 === place ? 'w-4 bg-action-primary-bg' : i + 1 < place ? 'w-1.5 bg-text-muted' : 'w-1.5 bg-border-strong',
          )}
        />
      ))}
    </span>
  )
}
