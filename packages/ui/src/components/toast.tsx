'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'
import { Toast as ToastPrimitive } from 'radix-ui'
import { cn } from '../lib/utils'
import { Button } from './button'
import { useSatinLabels, type SatinLabelSet } from './labels'
import { Spinner } from './spinner'

/**
 * Toast, 1:1 with the uiKit `Toast` set (3650:17696): intent neutral, info, success, warning or
 * error. A 397px popover surface, radius-xl, border/subtle (as on menus), the shadcn `lg` shadow, padding
 * 10 left / 8 right and 10 top and bottom (12 at the bottom on the four status intents, as in
 * Figma). A 36px radius-md icon tile in the intent's status bg, a 13px medium title (20px line)
 * over a 13px muted description (18px line, 2px under the title), then an optional secondary action and a 24px close.
 *
 * Built on the Radix Toast. Render one `<Toaster />` near the root and call `toast()` anywhere:
 *   toast.success('Booking confirmed', { description: 'Table for 4…', action: { label: 'Undo' } })
 *
 * The Toaster stacks them bottom-right, newest in front. Behind it, the next ones peek 16px above,
 * each 5% smaller, cut to the front one's height with their content faded out, so the stack is
 * even; three show at most and the rest wait, parked in the last place. Hovering or focusing the
 * stack unfolds it, one under another 8px apart at their own heights, every toast readable, and
 * pauses their timers.
 *
 * Toasts move as whole cards and never fade on the way: a new one slides up from below the
 * stack (150% of its height), a closed one slides back down the same way, and the rest move to
 * their new places at the same time. Every move is one transform on one element, 500 ms on the
 * kit's ease-out, so a toast added or closed mid-move just carries on from where it is. The
 * cut to the front one's height eases over 150 ms, the content fade over 250 ms.
 *
 * `details` goes under the row, aligned with the text and running to the card's end: a list of
 * what a batch changed, a progress bar. The icon tile and the buttons stay beside the title.
 *
 * `countdown` shows how long the action stays: a 2px bar along the card's bottom edge drains,
 * linear, over `duration`, towards the reading start. It stops and goes on with the timer, and
 * it's absolutely placed, so the card keeps its size. Hidden under reduced motion; the toast says
 * the same without it:
 *   toast('Candidate rejected', { action: { label: 'Undo', altText: 'Undo with Ctrl+Z' }, countdown: true })
 *
 * `toast.promise` follows a promise on one toast: a Spinner in the tile while it runs, then the
 * success or error look, changed in place (the card stays where it is, `onClose` waits for it
 * to leave). Given a function instead of a promise, the error toast offers Retry, which runs it
 * again on the same toast:
 *   toast.promise(() => upload(file), { loading: 'Uploading…', success: 'Uploaded', error: 'Upload failed' })
 */
export type ToastIntent = 'neutral' | 'info' | 'success' | 'warning' | 'error'

/** A word for a toast, or a function that picks it from the labels in effect where the toast shows. */
export type ToastText = string | ((labels: SatinLabelSet) => string)

export interface ToastAction {
  /**
   * The button's word. A function gets the SatinLabels in effect under the Toaster, so code that
   * calls toast() outside React can still use the app's words: `(labels) => labels.undo`.
   */
  label: ToastText
  onClick?: () => void
  /**
   * How to do the same without the toast, read to screen readers in place of the button, which
   * they may never reach before it's gone: "Undo with Ctrl+Z", "Restore it from Trash".
   * Defaults to the label. Takes a function of the labels too.
   */
  altText?: ToastText
}

export interface ToastOptions {
  description?: React.ReactNode
  /** Under the toast's row, aligned with its text: a list, a progress bar. The stack follows its height. */
  details?: React.ReactNode
  intent?: ToastIntent
  action?: ToastAction
  /** The small close button on the right. */
  closeButton?: boolean
  /** The status icon tile on the left. */
  icon?: boolean
  /**
   * Milliseconds before it closes by itself. `Infinity` keeps it until dismissed. Updating a toast
   * (same `id`) with a new duration starts the time over; with `Infinity` it stops.
   */
  duration?: number
  /**
   * A thin bar along the bottom that drains over `duration`, so people see how long the action
   * (an Undo) stays. It pauses with the timer while the toasts are hovered or focused, and is
   * hidden from screen readers and under reduced motion. Not shown with `duration: Infinity`.
   */
  countdown?: boolean
  id?: string
  /**
   * Called once, when the toast starts to leave, with why: `'action'` (its action button),
   * `'close'` (the close button, Escape, a swipe, `toast.dismiss`, or a new toast under the same
   * `id`) or `'expire'` (its time ran out). The way to commit something when an Undo window ends:
   * hide the item at once, then delete it for real unless the reason is `'action'`. With no
   * Toaster mounted it warns and calls back with `'expire'` on the next microtask.
   */
  onClose?: (reason: ToastCloseReason) => void
}

/** Why a toast left: its action, its close button or Escape or a swipe or a dismiss, or its time ran out. */
export type ToastCloseReason = 'action' | 'close' | 'expire'
type ExitReason = ToastCloseReason
/** Where a toast from toast.promise is: its work runs, or it settled one way or the other. */
type ToastPhase = 'loading' | 'success' | 'error'
/** What only toast.promise sets on a record: its phase, which run it shows, and how to run it again. */
interface PromiseFields {
  phase?: ToastPhase
  run?: object
  retry?: () => void
}
type ToastRecord = ToastOptions & PromiseFields & { id: string; title: React.ReactNode; open: boolean; exit?: ExitReason }

/** Enter, exit and re-stack, ms. A closed toast stays this long to play out. */
const MOTION_MS = 500

/* ---------- the store behind toast() ---------- */

let records: ToastRecord[] = []
const listeners = new Set<() => void>()
let counter = 0

function emit() {
  for (const listener of listeners) listener()
}
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
function snapshot() {
  return records
}

function show(title: React.ReactNode, options: ToastOptions = {}, extra: PromiseFields = {}) {
  const id = options.id ?? `toast-${++counter}`
  const alone = listeners.size === 0
  // With no Toaster it's answered below, once; a Toaster mounted later shows it without calling back.
  const next: ToastRecord = { ...options, ...extra, id, title, open: true, onClose: alone ? undefined : options.onClose }
  const replaced = records.find((r) => r.id === id)
  records = replaced ? records.map((r) => (r.id === id ? next : r)) : [...records, next]
  emit()
  // The toast it replaces never closes on its own, so it's told here.
  if (replaced?.open) replaced.onClose?.('close')
  if (options.onClose && alone) {
    console.warn('toast(): no <Toaster /> is mounted, so the toast is not shown and onClose gets "expire".')
    const { onClose } = options
    // After toast() returns, so the caller's state is set first.
    queueMicrotask(() => onClose('expire'))
  }
  return id
}

/**
 * Changes a toast from toast.promise in place: same id, same place in the stack, same onClose,
 * and nothing is told it closed. Only while it's open and still shows the run `expect`: a toast
 * dismissed, or replaced under its id, stays that way.
 */
function update(id: string, expect: object, title: React.ReactNode, options: ToastOptions, extra: PromiseFields) {
  const current = records.find((r) => r.id === id)
  if (!current || !current.open || current.run !== expect) return
  const next: ToastRecord = { ...options, ...extra, id, title, open: true, onClose: current.onClose }
  records = records.map((r) => (r.id === id ? next : r))
  emit()
}

/** Drops a toast that played out; one shown again under its id meanwhile stays. */
function remove(id: string, closed?: ToastRecord) {
  records = records.filter((r) => r.id !== id || (closed !== undefined && r !== closed))
  emit()
}

/** Marks a toast as leaving, so the stack can play it out, and drops it one motion later. */
function close(id: string, reason: ExitReason = 'close') {
  const r = records.find((r) => r.id === id)
  if (!r || !r.open) return
  const closed: ToastRecord = { ...r, open: false, exit: reason }
  records = records.map((r) => (r.id === id ? closed : r))
  emit()
  setTimeout(() => remove(id, closed), MOTION_MS)
  r.onClose?.(reason)
}

type Shortcut = (title: React.ReactNode, options?: Omit<ToastOptions, 'intent'>) => string

/** One state of a toast.promise toast as a whole: its title and the options it shows with. */
export type ToastPromiseState = Omit<ToastOptions, 'id' | 'onClose'> & { title: React.ReactNode }

/** A state's title, or the whole state; success and error may work it out from the value or the reason. */
type ToastPromiseMessage<A> = React.ReactNode | ToastPromiseState | ((value: A) => React.ReactNode | ToastPromiseState)

export interface ToastPromiseMessages<T> {
  /** While it runs. Intent neutral (or yours), no timer; `details` can hold a Progress. */
  loading: React.ReactNode | ToastPromiseState
  /** Gets the resolved value. The `toast.success` look and its time, 5 s by default. */
  success: ToastPromiseMessage<T>
  /** Gets the rejection. The `toast.error` look; stays until dismissed unless it sets a `duration`. */
  error: ToastPromiseMessage<unknown>
}

const isState = (m: unknown): m is ToastPromiseState =>
  typeof m === 'object' && m !== null && !React.isValidElement(m) && !Array.isArray(m) && 'title' in m

function stateOf<A>(message: ToastPromiseMessage<A>, value: A): ToastPromiseState {
  const m = typeof message === 'function' ? message(value) : message
  return isState(m) ? m : { title: m }
}

/** A state from the caller's function, or `fallback` when the function throws (it's reported, not lost). */
function safeStateOf<A>(message: ToastPromiseMessage<A>, value: A, fallback: () => ToastPromiseState): ToastPromiseState {
  try {
    return stateOf(message, value)
  } catch (error) {
    console.error('toast.promise(): a message function threw.', error)
    return fallback()
  }
}

function promise<T>(work: Promise<T> | (() => Promise<T>), messages: ToastPromiseMessages<T>, options: ToastOptions = {}): Promise<T> {
  const { id: given, onClose, ...shared } = options
  const id = given ?? `toast-${++counter}`
  let shown: object | undefined

  const start = (): Promise<T> => {
    const before = shown
    const run = {}
    shown = run
    let pending: Promise<T>
    try {
      pending = Promise.resolve(typeof work === 'function' ? work() : work)
    } catch (error) {
      pending = Promise.reject(error)
    }
    // The error state, or the loading title marked as failed when the error function throws.
    const failed = (reason: unknown): ToastPromiseState =>
      safeStateOf(messages.error, reason, () => ({ ...stateOf(messages.loading, undefined), intent: 'error' }))
    const { title, ...loading } = stateOf(messages.loading, undefined)
    // No timer and no countdown while it runs; the intent stays neutral unless it's given one.
    const state: ToastOptions = { ...shared, ...loading, duration: Infinity, countdown: false }
    if (before) update(id, before, title, state, { phase: 'loading', run })
    else show(title, { ...state, id, onClose }, { phase: 'loading', run })

    const fail = (reason: unknown) => {
      const { title, ...failure } = failed(reason)
      // Work it can start again gets Retry, on this same toast, unless the error brings its own action.
      // Only while this run is the one shown, so a second click can't start it twice.
      const retry =
        typeof work === 'function' && !failure.action ? () => void (shown === run && start().catch(() => {})) : undefined
      update(id, run, title, { ...shared, intent: 'error', duration: Infinity, ...failure }, { phase: 'error', run, retry })
    }
    pending.then((value) => {
      let settled: ToastPromiseState
      try {
        settled = stateOf(messages.success, value)
      } catch (error) {
        // A success function that throws shows the error state instead of spinning on.
        console.error('toast.promise(): the success function threw.', error)
        return fail(error)
      }
      const { title, ...success } = settled
      update(id, run, title, { ...shared, intent: 'success', ...success }, { phase: 'success', run })
    }, fail)
    return pending
  }
  return start()
}

/** Show a toast. Returns its id, which `toast.dismiss(id)` takes. */
export const toast = Object.assign((title: React.ReactNode, options?: ToastOptions) => show(title, options), {
  info: ((title, options) => show(title, { ...options, intent: 'info' })) as Shortcut,
  success: ((title, options) => show(title, { ...options, intent: 'success' })) as Shortcut,
  warning: ((title, options) => show(title, { ...options, intent: 'warning' })) as Shortcut,
  error: ((title, options) => show(title, { ...options, intent: 'error' })) as Shortcut,
  /**
   * One toast that follows a promise (or a function that returns one): loading, then success or
   * error, changed in place. `options` go to every state (id, description, details, closeButton,
   * icon, onClose); a state's own options win. Returns the promise, which settles as the work
   * does. Dismissed while it runs, the toast stays closed when the work settles.
   */
  promise,
  /** Close one toast, or all of them. */
  dismiss: (id?: string) => {
    for (const r of id === undefined ? records : records.filter((r) => r.id === id)) close(r.id)
  },
})

/* ---------- glyphs, from Figma ---------- */

const tile: Record<ToastIntent, string> = {
  // The same tile as an Attachment's file icon: zinc-100 in Light, a lighter grey than the toast in Dark.
  neutral: 'bg-component-file-icon-bg text-text-default',
  info: 'bg-status-sky-bg text-status-sky-fg',
  success: 'bg-status-green-bg text-status-green-fg',
  warning: 'bg-status-amber-bg text-status-amber-fg',
  // Figma draws the error glyph in action/destructive (#DC2626), not status-red-fg.
  error: 'bg-status-red-bg text-text-destructive',
}

function IntentIcon({ intent }: { intent: ToastIntent }) {
  if (intent === 'neutral') {
    // Notification glyph, 14px inside a 16px box.
    return (
      <svg width="16" height="16" viewBox="-1 -1 16 16" fill="none" aria-hidden>
        <g stroke="currentColor" style={{ strokeWidth: 1.25 }} strokeLinecap="round" strokeLinejoin="round">
          <path d="M11.2738 4.61052C12.3146 4.61052 13.1582 3.76684 13.1582 2.72612C13.1582 1.6854 12.3146 0.841726 11.2738 0.841726C10.2331 0.841726 9.38944 1.6854 9.38944 2.72612C9.38944 3.76684 10.2331 4.61052 11.2738 4.61052Z" />
          <path d="M12.9121 7.12311V9.13483C12.9121 11.3569 11.1107 13.1583 8.88866 13.1583H4.86521C2.64313 13.1583 0.84177 11.3569 0.84177 9.13483V5.11139C0.84177 2.8893 2.64313 1.08794 4.86521 1.08794H6.87694" />
        </g>
      </svg>
    )
  }
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <g stroke="currentColor" style={{ strokeWidth: 1.25 }} strokeLinecap="round" strokeLinejoin="round">
        {intent === 'success' ? (
          <path d="M3.33333 8.66667L6 11.3333L12.6667 4.66667" />
        ) : (
          <>
            {intent === 'info' ? (
              <>
                <path d="M8 7.70494V10.6557" />
                <path d="M8 5.35022L8.0059 5.34366" />
              </>
            ) : (
              <>
                <path d="M8 5.34428V8.29506" />
                <path d="M8 10.6563L8.0059 10.6498" />
              </>
            )}
            <path d="M8 13.9015C11.2593 13.9015 13.9015 11.2593 13.9015 8C13.9015 4.74066 11.2593 2.09845 8 2.09845C4.74066 2.09845 2.09845 4.74066 2.09845 8C2.09845 11.2593 4.74066 13.9015 8 13.9015Z" />
          </>
        )}
      </g>
    </svg>
  )
}

/* ---------- one toast ---------- */

export interface ToastProps extends Omit<React.ComponentProps<typeof ToastPrimitive.Root>, 'title'> {
  title: React.ReactNode
  description?: React.ReactNode
  /** Under the toast's row, aligned with its text: a list, a progress bar. */
  details?: React.ReactNode
  intent?: ToastIntent
  action?: ToastAction
  closeButton?: boolean
  icon?: boolean
}

/** The card surface: popover bg, border/subtle, radius-xl, the shadcn `lg` shadow. */
const card = (intent: ToastIntent) =>
  cn(
    'relative flex w-full items-center gap-2.5 overflow-clip ps-2.5 pe-2',
    intent === 'neutral' ? 'py-2.5' : 'pt-2.5 pb-3',
    'rounded-xl border border-border-subtle bg-bg-popover',
    '[box-shadow:0_4px_6px_-4px_var(--effect-shadow-float-contact),0_10px_15px_-3px_var(--effect-shadow-float-contact),0_2px_20px_0_var(--effect-shadow-float)]',
  )

/** `details` under the row: in from the start by the icon tile and its gap, so it lines up with the title. */
function ToastDetails({ icon, children }: { icon?: boolean; children: React.ReactNode }) {
  return (
    <div data-slot="toast-details" className={cn('mt-1.5 w-full min-w-0 text-sm', icon && 'ps-[46px]')}>
      {children}
    </div>
  )
}

/** What sits on the card: the icon tile, title and description, the action and the close. */
/**
 * The tile of a toast.promise toast: the Spinner and the intent's glyph on one cell, crossfading
 * (200 ms, opacity only) as the phase changes, while the tile's colours follow the intent. Going
 * back to loading (Retry), the error glyph fades out as it was and the spinner fades in; the
 * spinner is only mounted while it shows or fades.
 */
function PhaseTile({ intent, phase }: { intent: ToastIntent; phase: ToastPhase }) {
  const loading = phase === 'loading'
  const [glyph, setGlyph] = React.useState<ToastIntent>(intent)
  if (!loading && glyph !== intent) setGlyph(intent)
  const [spinning, setSpinning] = React.useState(loading)
  if (loading && !spinning) setSpinning(true)
  // Unmounted once its fade is over. A timer, not transitionend: work that settles before the
  // first style pass never runs the transition, and the spinner would turn unseen for good.
  React.useEffect(() => {
    if (loading || !spinning) return
    const timer = setTimeout(() => setSpinning(false), 250)
    return () => clearTimeout(timer)
  }, [loading, spinning])
  const layer = 'grid place-items-center transition-opacity duration-(--duration-base) ease-(--ease-out)'
  return (
    <div
      data-slot="toast-icon"
      data-phase={phase}
      className={cn(
        'grid size-9 shrink-0 place-items-center rounded-md *:col-start-1 *:row-start-1',
        'transition-colors duration-(--duration-base) ease-(--ease-out)',
        tile[intent],
      )}
    >
      {spinning && (
        <span
          // Fades in as it mounts too (@starting-style): on Retry it crosses the error glyph going out.
          className={cn(layer, 'starting:opacity-0', !loading && 'opacity-0')}
        >
          <Spinner label={null} />
        </span>
      )}
      <span aria-hidden className={cn(layer, loading && 'opacity-0')}>
        <IntentIcon intent={glyph} />
      </span>
    </div>
  )
}

/** What sits on the card: the icon tile, title and description, the action and the close. */
function ToastContent({
  title,
  description,
  intent,
  action,
  closeButton,
  icon,
  phase,
  onAction,
  onRetry,
}: Pick<ToastProps, 'title' | 'description' | 'action' | 'closeButton' | 'icon'> & {
  intent: ToastIntent
  phase?: ToastPhase
  onAction?: () => void
  /** toast.promise's error: Retry in the action's place, which runs the work again and keeps the toast. */
  onRetry?: () => void
}) {
  const labels = useSatinLabels()
  const text = (t: ToastText) => (typeof t === 'function' ? t(labels) : t)
  return (
    <>
      {icon &&
        (phase ? (
          <PhaseTile intent={intent} phase={phase} />
        ) : (
          <div className={cn('grid size-9 shrink-0 place-items-center rounded-md', tile[intent])}>
            <IntentIcon intent={intent} />
          </div>
        ))}
      <div className="flex min-w-0 flex-1 flex-col text-sm">
        <ToastPrimitive.Title data-slot="toast-title" className="leading-5 font-medium text-text-default">
          {title}
        </ToastPrimitive.Title>
        {description ? (
          <ToastPrimitive.Description data-slot="toast-description" className="mt-0.5 leading-[18px] text-text-muted">
            {description}
          </ToastPrimitive.Description>
        ) : null}
      </div>
      {(action || onRetry || closeButton) && (
        <div className="flex shrink-0 items-center gap-1">
          {/* Not a Radix action: that one closes the toast, and Retry keeps it. The toast stays, so it can be reached. */}
          {onRetry && !action && (
            <Button variant="secondary" onClick={onRetry}>
              {labels.retry}
            </Button>
          )}
          {action && (
            <ToastPrimitive.Action asChild altText={text(action.altText ?? action.label)}>
              <Button
                variant="secondary"
                onClick={() => {
                  onAction?.()
                  action.onClick?.()
                }}
              >
                {text(action.label)}
              </Button>
            </ToastPrimitive.Action>
          )}
          {closeButton && (
            <ToastPrimitive.Close asChild>
              <Button variant="tertiary" size="xs" iconOnly aria-label={labels.close} className="rounded-md text-text-muted">
                {/* 14px X at 1.09, from Figma. */}
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
                  <path
                    d="M3.94232 10.0582L7.00053 7M7.00053 7L10.0587 3.94179M7.00053 7L3.94232 3.94179M7.00053 7L10.0587 10.0582"
                    stroke="currentColor"
                    strokeWidth="1.09375"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </Button>
            </ToastPrimitive.Close>
          )}
        </div>
      )}
    </>
  )
}

const radixType = (intent: ToastIntent) => (intent === 'error' || intent === 'warning' ? 'foreground' : 'background')

/** A single toast on its own. Lives inside `<Toaster>` (it needs the Radix toast provider). */
export function Toast({
  title,
  description,
  details,
  intent = 'neutral',
  action,
  closeButton = true,
  icon = true,
  duration = 5000,
  className,
  ...props
}: ToastProps) {
  return (
    <ToastPrimitive.Root
      data-slot="toast"
      data-intent={intent}
      duration={duration}
      type={radixType(intent)}
      className={cn(
        'pointer-events-auto',
        card(intent),
        'focus-visible:[box-shadow:0_0_0_2px_var(--action-focus-ring)] focus-visible:outline-none',
        'data-[state=open]:animate-[satin-enter_var(--duration-base)_var(--ease-out)]',
        className,
      )}
      {...props}
    >
      {/* The row, and the details under it. Always this shape, so details coming or going never remount (and blur) the row. */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex w-full min-w-0 items-center gap-2.5">
          <ToastContent title={title} description={description} intent={intent} action={action} closeButton={closeButton} icon={icon} />
        </div>
        {details ? <ToastDetails icon={icon}>{details}</ToastDetails> : null}
      </div>
    </ToastPrimitive.Root>
  )
}

/* ---------- the stack ---------- */

/** Peek of each toast behind the front one, px; the scale each step back loses; gap unfolded, px. */
const PEEK = 16
const SCALE_STEP = 0.05
const GAP = 8
const FALLBACK_HEIGHT = 58

/** Where a toast comes in from and goes to: this much of its own height below its place. */
const OFFSCREEN = '150%'
const ease = 'var(--ease-out)'
const cardMotion = `transform ${MOTION_MS}ms ${ease}, height 150ms ${ease}`
const contentMotion = `opacity 250ms ${ease}`

/** How long a toast stays when it doesn't say: Radix's default, which a `duration` of 0 also meant. */
const DEFAULT_DURATION = 5000

/**
 * The time a toast from toast() has left. The stack keeps it, not Radix: Radix can't stop a
 * timer it has started (a `duration` turned to Infinity keeps running), and with one clock the
 * countdown bar and the close stop and go on together. A new `duration`, or the toast shown
 * again, starts the time over, as Radix did.
 */
function useToastClock(duration: number, running: boolean, cycle: number, onExpire: () => void) {
  const clock = React.useRef({ left: duration })
  const expire = React.useRef(onExpire)
  expire.current = onExpire
  // Effects run in order: this reset lands before the timer below starts again.
  React.useEffect(() => {
    clock.current = { left: duration }
  }, [duration, cycle])
  React.useEffect(() => {
    if (!running || duration === Infinity) return
    const time = clock.current
    const start = Date.now()
    const timer = setTimeout(() => expire.current(), time.left)
    return () => {
      clearTimeout(timer)
      time.left = Math.max(0, time.left - (Date.now() - start))
    }
  }, [running, duration, cycle])
}

/**
 * The countdown bar, 2px along the card's bottom edge (the card clips it to its corners). It
 * runs one CSS animation and stops it in place (`animation-play-state`), so it shows the
 * clock's time to the frame. Only transform moves, so the card never changes size.
 */
function ToastCountdown({ duration, running, expired }: { duration: number; running: boolean; expired: boolean }) {
  return (
    <span
      aria-hidden
      data-slot="toast-countdown"
      data-state={expired ? 'expired' : running ? 'running' : 'paused'}
      className={cn(
        'pointer-events-none absolute inset-x-0 bottom-0 h-0.5 origin-left bg-action-primary-bg rtl:origin-right',
        'animate-[satin-toast-countdown_linear_forwards] motion-reduce:hidden',
      )}
      style={{ animationDuration: `${duration}ms`, animationPlayState: running ? 'running' : 'paused' }}
    />
  )
}

interface StackedToastProps {
  record: ToastRecord
  index: number
  /** The toasts are hovered or focused, or the window is in the background: every clock waits. */
  paused: boolean
  /** Its place in the stack, px up from the bottom, and its scale. */
  y: number
  scale: number
  /** Cut to this height (the front toast's) while it waits behind; undefined shows its own. */
  height?: number
  beyond: boolean
  contentVisible: boolean
  onMeasure: (id: string, height: number) => void
  onForget: (id: string) => void
}

/**
 * One toast in the stack, on two elements so the two movements never fight over one transform:
 * the `li` (the Radix root) takes its place in the stack, the card inside slides in and out.
 */
function StackedToast({ record, index, paused, y, scale, height, beyond, contentVisible, onMeasure, onForget }: StackedToastProps) {
  const {
    id,
    title,
    open,
    duration: given,
    exit,
    intent = 'neutral',
    icon = true,
    closeButton = true,
    details,
    countdown,
    phase,
    retry,
    run: _run,
    onClose: _onClose,
    ...options
  } = record
  const duration = given || DEFAULT_DURATION
  const running = open && !paused

  // Each time it's shown (again, under the same id while it was leaving) its time starts over.
  const [cycle, setCycle] = React.useState(0)
  const [wasOpen, setWasOpen] = React.useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setCycle((c) => c + 1)
  }
  const rootRef = React.useRef<HTMLLIElement>(null)
  useToastClock(duration, running, cycle, () => {
    // As Radix does: focus in a toast that closes by itself goes to the region, not the page.
    const root = rootRef.current
    if (root?.contains(document.activeElement)) (root.parentElement as HTMLElement | null)?.focus()
    close(id, 'expire')
  })

  const [entered, setEntered] = React.useState(false)
  const cardRef = React.useRef<HTMLDivElement>(null)
  React.useLayoutEffect(() => {
    // Read the start (below the stack) so the browser has it, then move to the place: the
    // transition runs from there without waiting on animation frames.
    cardRef.current?.getBoundingClientRect()
    setEntered(true)
  }, [])

  // Its own height, whatever the stack cuts it to: the content plus the card's padding and border.
  const measured = React.useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return
      const card = node.parentElement as HTMLElement
      const report = () => {
        const cs = getComputedStyle(card)
        const chrome = ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'].reduce((t, k) => t + parseFloat(cs[k as 'paddingTop']), 0)
        // Unrounded (offsetHeight rounds) and from layout, not a rect: the cards behind are scaled.
        // motion-allow: offsetHeight only where computed style has no height (jsdom)
        onMeasure(id, (parseFloat(getComputedStyle(node).height) || node.offsetHeight) + chrome)
      }
      report()
      const observer = new ResizeObserver(report)
      observer.observe(node)
      return () => {
        observer.disconnect()
        onForget(id)
      }
    },
    [id, onMeasure, onForget],
  )

  const inPlace = entered && open

  // Retry takes its button away while the work runs again, so focus it had goes to the toast.
  const onRetry = retry
    ? () => {
        const root = rootRef.current
        const inside = !!root?.contains(document.activeElement)
        retry()
        if (inside) root?.focus()
      }
    : undefined

  return (
    <ToastPrimitive.Root
      ref={rootRef}
      data-slot="toast"
      data-intent={intent}
      // Kept mounted while it plays out; the store drops it one motion later.
      forceMount
      open={open}
      onOpenChange={(next) => !next && close(id)}
      // The stack keeps the time (useToastClock), so Radix never closes it on its own.
      duration={Infinity}
      type={radixType(intent)}
      className={cn(
        'absolute inset-x-0 bottom-0 origin-bottom outline-none',
        'focus-visible:[&>div]:[box-shadow:0_0_0_2px_var(--action-focus-ring)]',
        'data-[swipe=move]:translate-x-(--radix-toast-swipe-move-x) data-[swipe=cancel]:translate-x-0 data-[swipe=end]:translate-x-(--radix-toast-swipe-end-x)',
        'data-[swipe=cancel]:transition-[translate] data-[swipe=cancel]:duration-(--duration-base) data-[swipe=cancel]:ease-(--ease-out)',
      )}
      style={{
        transform: `translate3d(0, ${y}px, 0) scale(${scale})`,
        opacity: beyond ? 0 : 1,
        zIndex: 1000 - index,
        pointerEvents: beyond || !open ? 'none' : undefined,
        transition: `transform ${MOTION_MS}ms ${ease}, opacity ${MOTION_MS}ms ${ease}`,
      }}
    >
      <div
        ref={cardRef}
        className={cn('pointer-events-auto', card(intent), 'items-start')}
        style={{
          transform: inPlace ? 'translate3d(0, 0, 0)' : `translate3d(0, ${OFFSCREEN}, 0)`,
          height,
          // motion-allow: the stack's cut to the front card's height (MOTION.md rule 1)
          transition: cardMotion,
          willChange: 'transform',
        }}
      >
        <div
          ref={measured}
          className="flex w-full min-w-0 flex-col"
          style={{ opacity: contentVisible ? 1 : 0, transition: contentMotion }}
          // The cards behind the front one show no content, so nothing in them can be reached.
          aria-hidden={!contentVisible || undefined}
          inert={!contentVisible || undefined}
        >
          {/* Always this shape, so details coming or going never remount (and blur) the row. */}
          <div className="flex w-full min-w-0 items-center gap-2.5">
            <ToastContent
              title={title}
              intent={intent}
              icon={icon}
              closeButton={closeButton}
              phase={phase}
              onAction={() => close(id, 'action')}
              onRetry={onRetry}
              {...options}
            />
          </div>
          {details ? <ToastDetails icon={icon}>{details}</ToastDetails> : null}
          {/* Placed against the card, so it sits on its bottom edge; it fades with the content behind the front toast. */}
          {countdown && duration !== Infinity ? (
            <ToastCountdown key={`${duration}-${cycle}`} duration={duration} running={running} expired={exit === 'expire'} />
          ) : null}
        </div>
      </div>
      {phase ? <PhaseAnnounce phase={phase} root={rootRef} /> : null}
    </ToastPrimitive.Root>
  )
}

/**
 * Radix reads a toast out once, when it appears; a toast.promise toast changes after that. So
 * each change of phase after the first is read from a live region of its own (outside the toast,
 * so it isn't read again from inside it): the new title and description, at once for an error,
 * politely otherwise. Placed in the body, as Radix places its own.
 */
function PhaseAnnounce({ phase, root }: { phase: ToastPhase; root: React.RefObject<HTMLLIElement | null> }) {
  const [text, setText] = React.useState('')
  const [first] = React.useState(phase)
  const [changed, setChanged] = React.useState(false)
  if (phase !== first && !changed) setChanged(true)
  // The region exists, empty, from the toast's first phase on (on the client only), so screen
  // readers already watch it when the words come.
  const [mounted, setMounted] = React.useState(false)
  React.useEffect(() => setMounted(true), [])
  React.useEffect(() => {
    if (!changed) return
    const card = root.current
    const read = (slot: string) => card?.querySelector(`[data-slot="${slot}"]`)?.textContent ?? ''
    // Emptied, then a frame later the words: the same words twice (two failures) are read again.
    setText('')
    const frame = requestAnimationFrame(() => setText([read('toast-title'), read('toast-description')].filter(Boolean).join(' ')))
    return () => cancelAnimationFrame(frame)
  }, [phase, changed, root])
  if (!mounted) return null
  return createPortal(
    <div data-slot="toast-announce" role="status" aria-live={phase === 'error' ? 'assertive' : 'polite'} aria-atomic className="sr-only">
      {text}
    </div>,
    document.body,
  )
}

/* ---------- the region ---------- */

export interface ToasterProps {
  /** Classes for the viewport; `absolute` instead of `fixed` keeps it inside a positioned parent. */
  className?: string
  /** Most toasts on screen at once; the rest wait behind. */
  limit?: number
  /** Your own controlled `<Toast>`s, rendered alongside the ones from `toast()`. */
  children?: React.ReactNode
}

export function Toaster({ className, limit = 3, children }: ToasterProps) {
  const labels = useSatinLabels()
  const all = React.useSyncExternalStore(subscribe, snapshot, snapshot)
  // Newest first: index 0 is the front of the stack.
  const stack = React.useMemo(() => [...all].reverse(), [all])

  const [hovered, setHovered] = React.useState(false)
  const [focused, setFocused] = React.useState(false)
  const [away, setAway] = React.useState(false)
  // Native listeners: the toasts are portalled into the viewport, so React's own events from
  // them never reach it. pointermove (as Radix's pause uses) also catches a pointer at rest there.
  const viewportRef = React.useRef<HTMLOListElement>(null)
  React.useEffect(() => {
    const el = viewportRef.current
    if (!el) return
    const enter = () => setHovered(true)
    const leave = () => setHovered(false)
    const focusIn = () => setFocused(true)
    const focusOut = (e: FocusEvent) => {
      if (!el.contains(e.relatedTarget as Node | null)) setFocused(false)
    }
    // Another window or tab in front stops the clocks too, as Radix's timer did.
    const blur = () => setAway(true)
    const back = () => setAway(false)
    el.addEventListener('pointermove', enter)
    el.addEventListener('pointerleave', leave)
    el.addEventListener('focusin', focusIn)
    el.addEventListener('focusout', focusOut)
    window.addEventListener('blur', blur)
    window.addEventListener('focus', back)
    return () => {
      el.removeEventListener('pointermove', enter)
      el.removeEventListener('pointerleave', leave)
      el.removeEventListener('focusin', focusIn)
      el.removeEventListener('focusout', focusOut)
      window.removeEventListener('blur', blur)
      window.removeEventListener('focus', back)
    }
  }, [])
  const expanded = (hovered || focused) && stack.some((r) => r.open)
  // While someone reads or works in the toasts, none of them closes and every countdown stops.
  const paused = hovered || focused || away

  // The stack sits at the end of the row, so it swipes away towards it: to the left in
  // right-to-left. Read from the page, so `dir` alone is enough.
  const [rtl, setRtl] = React.useState(false)
  React.useLayoutEffect(() => {
    const el = viewportRef.current
    if (el) setRtl(getComputedStyle(el).direction === 'rtl')
  })

  const [heights, setHeights] = React.useState<Record<string, number>>({})
  const measure = React.useCallback((id: string, h: number) => setHeights((c) => (c[id] === h ? c : { ...c, [id]: h })), [])
  const forget = React.useCallback(
    (id: string) =>
      setHeights((c) => {
        if (!(id in c)) return c
        const { [id]: _, ...rest } = c
        return rest
      }),
    [],
  )

  // A toast on its way out keeps its index but frees its place, so the ones behind move up.
  const placed: { record: ToastRecord; index: number }[] = []
  let cursor = 0
  for (const record of stack) {
    placed.push({ record, index: cursor })
    if (record.open) cursor += 1
  }
  const slots = stack.filter((r) => r.open).map((r) => heights[r.id] ?? FALLBACK_HEIGHT)
  const depth = Math.max(limit, 1)
  const frontHeight = slots[0] ?? FALLBACK_HEIGHT
  const scaleOf = (slot: number) => (expanded ? 1 : Math.max(1 - slot * SCALE_STEP, 0))

  // Px up from the bottom. Folded, every card is the front one's height, scaled from its bottom
  // edge, so lifting it by the height it lost puts its top exactly PEEK above the one in front.
  const offset = (slot: number) => {
    if (!expanded) return slot * PEEK + (1 - scaleOf(slot)) * frontHeight
    let y = 0
    for (let i = 0; i < slot; i++) y += (slots[i] ?? FALLBACK_HEIGHT) + GAP
    return y
  }

  // The viewport covers the whole stack, gaps included, so moving between toasts never refolds it.
  const count = Math.min(slots.length, depth)
  const height = expanded
    ? slots.slice(0, count).reduce((t, h, i) => t + h + (i ? GAP : 0), 0)
    : count
      ? frontHeight + (count - 1) * PEEK
      : 0

  return (
    <ToastPrimitive.Provider swipeDirection={rtl ? 'left' : 'right'} label={labels.notifications}>
      {children}
      {placed.map(({ record, index }) => {
        const slot = Math.min(index, depth - 1)
        return (
          <StackedToast
            key={record.id}
            record={record}
            index={index}
            paused={paused}
            y={-offset(slot)}
            scale={scaleOf(slot)}
            height={!expanded && slot > 0 && record.open ? frontHeight : heights[record.id]}
            beyond={index >= depth}
            contentVisible={expanded || index === 0}
            onMeasure={measure}
            onForget={forget}
          />
        )
      })}
      <ToastPrimitive.Viewport
        ref={viewportRef}
        // A slot like every Satin part, so reduced motion (motion.css) also stops its height transition.
        data-slot="toast-viewport"
        // The region screen readers land on with F8, in the app's words; Radix puts the key in {hotkey}.
        label={`${labels.notifications} ({hotkey})`}
        // motion-allow: the viewport follows the stack's height (MOTION.md rule 1)
        style={{ height, transition: `height ${MOTION_MS}ms var(--ease-out)` }}
        className={cn(
          'fixed end-4 bottom-4 z-[100] m-0 w-[397px] max-w-[calc(100%-32px)] list-none p-0 outline-none',
          className,
        )}
      />
    </ToastPrimitive.Provider>
  )
}
