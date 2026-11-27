'use client'

import * as React from 'react'
import { Slot } from 'radix-ui'
import { FocusScope } from 'radix-ui/internal'
import { Edit, Maximize, Minus, SquareCursor, Xmark } from 'iconoir-react'
import { AgentLoading, TetrisMark, TetrisStill } from '@uisatin/ui/agent-loading'
import { Button } from '@uisatin/ui/button'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'
import { Message } from '@uisatin/ui/message'
import { MessageActions, type MessageActionsProps } from '@uisatin/ui/message-actions'
import { curve, easeSize, measure } from '@uisatin/ui/pixel-motion'
import { PromptBar, type PromptBarProps } from '@uisatin/ui/prompt-bar'
import { StreamingText } from '@uisatin/ui/streaming-text'
import type { ThinkingStep } from '@uisatin/ui/thinking'
import { Tooltip } from '@uisatin/ui/tooltip'

/**
 * ChatWidget: an agent chat that floats in a corner of the page, opened from a launcher button.
 * From the uiKit `Chat` set (4225:3870; default 480 × 600, maximized 4236:4027, minimized
 * 4236:4141) and the "Chat start" proposal (4371:37023) with its launcher (4371:37056).
 *
 * - The launcher (`trigger`, by default a tertiary md Button with SquareCursor and "New chat")
 *   sits 24px from the bottom and inline-end of its box: the viewport (`strategy="fixed"`) or
 *   the nearest positioned ancestor (`"absolute"`). The window opens 16px above it, at its
 *   inline-end edge. The launcher looks pressed while the window is open and opens and closes it;
 *   while the window is minimised it restores it.
 * - Window (bg/card, 0.75 border/subtle, radius 16): a header with the title and four 28px
 *   tertiary icon buttons (Start a new chat, Minimise, Full screen, Close), then the starters
 *   (no messages yet) or the conversation, then a PromptBar (shape default). 480 wide by default,
 *   between `minWidth` and `maxWidth` and never wider than its box; 600 high or the room above
 *   the launcher.
 * - Starters: "Where should we start?" over a list of `starters`; a click sends the starter's
 *   `prompt` (or label) with its id. Start a new chat stops a running answer, calls `onNewChat`
 *   (the app clears `messages`) and moves focus to the field.
 * - Messages are the app's (`messages`). An assistant message while `status` is `working` shows
 *   AgentLoading with `workingLabel` and the time since `startedAt`; while `streaming` its text
 *   writes itself out with StreamingText; then Thinking (collapsed, `thinkingLabel`, `steps`) sits
 *   over it and MessageActions under it, whose row is kept from the start so nothing moves when
 *   they fade in. A message that arrives finished shows plain text (or `content`) at once.
 * - Width: drag the inline-start edge, or focus it (a separator) and use the arrows (16px, Shift
 *   64px), Home and End; a click without a drag steps min → default → max. No motion.
 * - Move: drag the title area, or focus its handle and use the arrows (16px, Shift 64px). The
 *   window moves with `translate`, 1:1 with the pointer, and always stays inside its box; with no
 *   room to move in, there is no handle. Kept for the visit.
 * - Minimise: the window folds into a pill (bg/popover, the sm shadow, fully round): the agent's
 *   mark (live while an answer is working), the title, and Close. Width and height ease on the
 *   device-pixel grid (pixel-motion), 200 ms folding and 250 ms opening, on ease-out, from the size
 *   reached if it was still moving; the new content fades in. The pill restores on a click.
 * - Full screen fills the box (8px in) in the maximised look (bg/canvas, radius 20), the
 *   conversation 640 wide and the field 672, centred. It rises like a dialog (300 ms), traps focus
 *   (Tab wraps) and is modal; Escape or Exit full screen leaves it, at once.
 * - Escape closes the window in the default view (focus back to the launcher) and leaves full
 *   screen there, unless something inside (a menu) used it first.
 * - Screen readers: the window is a dialog named by its title, modal only in full screen; the
 *   minimised pill a group. One polite live region says "Replying…" when an answer starts, the
 *   whole answer once it is written, and "Answer stopped" after Stop.
 *
 * Other props, `ref` included, go to the root: the element that holds the launcher and places
 * the window.
 */

/** The words the Chat widget says on its own. They join SatinLabels, so the app translates them there. */
export const chatWidgetLabels = {
  /** The default launcher's text. */
  chatLauncher: 'New chat',
  /** The window's title when the app gives none. */
  chatTitle: 'New chat',
  /** The pencil in the header. */
  chatNew: 'Start a new chat',
  chatMinimize: 'Minimise',
  chatMaximize: 'Full screen',
  chatRestore: 'Exit full screen',
  chatClose: 'Close',
  /** The handle over the title. */
  chatMove: 'Move chat',
  chatMoveHint: 'Use the arrow keys to move it',
  /** The separator on the inline-start edge. */
  chatResize: 'Resize chat',
  /** The separator's value, read out as it changes: "480 pixels wide". */
  chatWidth: (px: number) => `${px} pixels wide`,
  chatWelcomeTitle: 'Where should we start?',
  chatWelcomeDescription: 'Explore your pipeline, plan your day, or draft a message.',
  /** The field's placeholder before the first message. */
  chatPlaceholder: 'Ask anything',
  /** The field's placeholder in a conversation. */
  chatFollowUpPlaceholder: 'Ask a follow-up',
  /** Read out when an answer starts. */
  chatReplying: 'Replying…',
  /** Read out after Stop. */
  chatStopped: 'Answer stopped',
  /** The conversation's name. */
  chatConversation: 'Conversation',
  /** The starters list's name. */
  chatStarters: 'Suggestions',
  /** The time an answer has been working, beside AgentLoading's label: "12s", "1m 5s". */
  chatElapsed: (seconds: number) => (seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`),
}

type ChatWidgetLabels = typeof chatWidgetLabels
declare module '@uisatin/ui/labels' {
  interface SatinLabelSet extends ChatWidgetLabels {}
}

const useLabels = () => {
  const labels = useSatinLabels()
  return React.useMemo(() => ({ ...chatWidgetLabels, ...labels }), [labels])
}

export type ChatWidgetView = 'default' | 'minimized' | 'fullscreen'

/** A suggestion on the empty chat. */
export interface ChatWidgetStarter {
  id: string
  label: string
  /** 16px icon before the label. */
  icon?: React.ReactNode
  /** What a click sends. Defaults to `label`. */
  prompt?: string
}

export interface ChatWidgetMessage {
  id: string
  role: 'user' | 'assistant'
  /** The message's words. For an assistant answer, everything received so far while it streams. */
  text: string
  /** Rich content in place of `text` once the answer is done (a list, a table); `text` is still what screen readers hear. */
  content?: React.ReactNode
  /** An assistant answer: `working` (no words yet), `streaming`, `done` (default). */
  status?: 'working' | 'streaming' | 'done'
  /** What the agent did, in the Thinking above the answer. */
  steps?: ThinkingStep[]
  /** AgentLoading's label while it works ("Checking your pipeline…"). */
  workingLabel?: React.ReactNode
  /** Thinking's summary once it is done ("Thought for 12s"). */
  thinkingLabel?: React.ReactNode
  /** When it started working (ms since the epoch), for the elapsed time beside AgentLoading. */
  startedAt?: number
  /** MessageActions' time ("Just now"). */
  timestamp?: string
}

export interface ChatWidgetProps extends Omit<React.ComponentProps<'div'>, 'title'> {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  view?: ChatWidgetView
  defaultView?: ChatWidgetView
  onViewChange?: (view: ChatWidgetView) => void
  /** The window's title. Defaults to the `chatTitle` label ("New chat"). */
  title?: React.ReactNode
  /** Suggestions on the empty chat. */
  starters?: ChatWidgetStarter[]
  /** The conversation, oldest first. Empty shows the starters. */
  messages?: ChatWidgetMessage[]
  /** The field was sent, or a starter clicked (with its id). */
  onSend?: (text: string, detail: { starterId?: string }) => void
  /** Stop pressed while an answer is working or streaming, or Start a new chat pressed then. */
  onStop?: () => void
  /** Start a new chat: clear `messages`. */
  onNewChat?: () => void
  /** The window's width, px. Pass it with onWidthChange to control it. */
  width?: number
  /** @default 480 */
  defaultWidth?: number
  onWidthChange?: (width: number) => void
  /** @default 360 */
  minWidth?: number
  /** @default 720 */
  maxWidth?: number
  /** `fixed` places it in the viewport; `absolute` in the nearest positioned ancestor. @default 'fixed' */
  strategy?: 'fixed' | 'absolute'
  /** The launcher, rendered asChild (it gets the click, aria-expanded and aria-controls). */
  trigger?: React.ReactNode
  /** The rest of PromptBar's props (models, model, onModelChange, mentions…). */
  promptBarProps?: Omit<PromptBarProps, 'onSubmit' | 'working' | 'onStop' | 'shape' | 'ref'>
  /** MessageActions' props for an assistant answer (onCopy, onShare, onFeedback…). */
  messageActionsProps?: (message: ChatWidgetMessage) => MessageActionsProps
}

/** --ease-out (motion.css) as a function of time. */
const easeOut = curve(0.23, 1, 0.32, 1)
/** --duration-base and --duration-slow (motion.css), ms: folding, and opening. */
const FOLD_MS = 200
const OPEN_MS = 250
/** Window to launcher, px. */
const GAP = 16
/** Window to the box's far edges, px; also full screen's inset. */
const MARGIN = 8
const DEFAULT_HEIGHT = 600

/** Controlled when `value` is given, its own state otherwise; `onChange` hears both. */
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

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), Math.max(min, max))

/** The box the widget sits in and where the root is in it, px. */
interface Geometry {
  boxW: number
  boxH: number
  rootW: number
  rootH: number
  bottom: number
  end: number
  rtl: boolean
}

/**
 * Sizes from layout (client sizes, computed style), never a rect: a scaled ancestor (the docs'
 * card previews) would scale a rect.
 */
function readGeometry(root: HTMLElement, strategy: 'fixed' | 'absolute'): Geometry {
  const parent = strategy === 'absolute' ? (root.offsetParent as HTMLElement | null) : null
  const html = document.documentElement
  const boxW = parent?.clientWidth || html.clientWidth || window.innerWidth
  const boxH = parent?.clientHeight || html.clientHeight || window.innerHeight
  const cs = getComputedStyle(root)
  const rtl = cs.direction === 'rtl' || root.closest('[dir]')?.getAttribute('dir') === 'rtl'
  const px = (v: string, fallback: number) => {
    const n = parseFloat(v)
    return Number.isFinite(n) ? n : fallback
  }
  const size = measure(root)
  return { boxW, boxH, rootW: size.width, rootH: size.height, bottom: px(cs.bottom, 24), end: px(rtl ? cs.left : cs.right, 24), rtl }
}

const sameGeometry = (a: Geometry, b: Geometry) =>
  a.boxW === b.boxW && a.boxH === b.boxH && a.rootW === b.rootW && a.rootH === b.rootH && a.bottom === b.bottom && a.end === b.end && a.rtl === b.rtl

/** uiKit 4238:4158, not in Iconoir: four corners turned in. */
function RestoreIcon() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      <path
        d="M2.66667 5.66667H5.66667V2.66667M13.3333 5.66667H10.3333V2.66667M2.66667 10.3333H5.66667V13.3333M13.3333 10.3333H10.3333V13.3333"
        strokeWidth="1.25"
      />
    </svg>
  )
}

const isWorking = (m: ChatWidgetMessage) => m.role === 'assistant' && (m.status === 'working' || m.status === 'streaming')

export function ChatWidget({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  view: viewProp,
  defaultView = 'default',
  onViewChange,
  title,
  starters = [],
  messages = [],
  onSend,
  onStop,
  onNewChat,
  width: widthProp,
  defaultWidth = 480,
  onWidthChange,
  minWidth = 360,
  maxWidth = 720,
  strategy = 'fixed',
  trigger,
  promptBarProps,
  messageActionsProps,
  className,
  ref,
  ...props
}: ChatWidgetProps) {
  const labels = useLabels()
  const [open, setOpenState] = useControllable(openProp, defaultOpen, onOpenChange)
  const [view, setViewState] = useControllable<ChatWidgetView>(viewProp, defaultView, onViewChange)
  const [widthValue, setWidthValue] = useControllable(widthProp, defaultWidth, onWidthChange)
  const [mounted, setMounted] = React.useState(open)
  if (open && !mounted) setMounted(true)

  const id = React.useId()
  const windowId = `${id}-window`
  const titleId = `${id}-title`
  const pillTitleId = `${id}-pill-title`
  const hintId = `${id}-move-hint`

  const rootRef = React.useRef<HTMLDivElement>(null)
  const launcherRef = React.useRef<HTMLElement>(null)
  const windowRef = React.useRef<HTMLElement>(null)
  const frameRef = React.useRef<HTMLDivElement>(null)
  const panelRef = React.useRef<HTMLDivElement>(null)
  const minimizeRef = React.useRef<HTMLButtonElement>(null)
  const restoreRef = React.useRef<HTMLButtonElement>(null)
  const setRootRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node
      if (typeof ref === 'function') ref(node)
      else if (ref) ref.current = node
    },
    [ref],
  )

  const minimized = view === 'minimized'
  const fullscreen = view === 'fullscreen'
  const empty = messages.length === 0
  const working = messages.some(isWorking)

  /* ---------- geometry ---------- */

  const [geo, setGeo] = React.useState<Geometry | null>(null)
  const remeasure = React.useCallback(() => {
    const root = rootRef.current
    if (!root) return
    const next = readGeometry(root, strategy)
    setGeo((prev) => (prev && sameGeometry(prev, next) ? prev : next))
  }, [strategy])
  React.useLayoutEffect(() => {
    remeasure()
  }, [remeasure, open, view])
  React.useEffect(() => {
    const root = rootRef.current
    if (!root) return
    window.addEventListener('resize', remeasure)
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => remeasure())
    observer?.observe(root)
    if (strategy === 'absolute' && root.offsetParent) observer?.observe(root.offsetParent)
    return () => {
      window.removeEventListener('resize', remeasure)
      observer?.disconnect()
    }
  }, [remeasure, strategy])

  const g = geo ?? { boxW: 1024, boxH: 768, rootW: 0, rootH: 0, bottom: 24, end: 24, rtl: false }
  const above = g.boxH - g.bottom - g.rootH - GAP
  const height = Math.max(0, Math.min(DEFAULT_HEIGHT, above - MARGIN))
  const room = Math.max(0, g.boxW - g.end - MARGIN)
  const minW = Math.min(minWidth, room)
  const maxW = Math.max(minW, Math.min(maxWidth, room))
  const width = Math.round(clamp(widthValue, minW, maxW))
  const setWidth = (next: number) => {
    const w = Math.round(clamp(next, minW, maxW))
    if (w !== width) setWidthValue(w)
  }

  // Where the window can move to, as a translate from its place above the launcher.
  const range = g.rtl
    ? { minX: -g.end, maxX: g.boxW - g.end - width }
    : { minX: width + g.end - g.boxW, maxX: g.end }
  const minY = height - above
  const maxY = g.bottom + g.rootH + GAP
  const canMove = range.maxX - range.minX > 0.5 || maxY - minY > 0.5
  const [offsetRaw, setOffsetRaw] = React.useState({ x: 0, y: 0 })
  const offset = { x: clamp(offsetRaw.x, range.minX, range.maxX), y: clamp(offsetRaw.y, minY, maxY) }
  const moveTo = (x: number, y: number) => setOffsetRaw({ x: clamp(x, range.minX, range.maxX), y: clamp(y, minY, maxY) })

  /* ---------- focus after a change ---------- */

  // Set by the user's own actions; moved in a passive effect, after FocusScope lets go of a trap.
  const pendingFocus = React.useRef<'field' | 'launcher' | 'restore' | 'minimize' | null>(null)
  const focusField = () => panelRef.current?.querySelector('textarea')?.focus({ preventScroll: true })
  React.useEffect(() => {
    const target = pendingFocus.current
    pendingFocus.current = null
    if (target === 'field') focusField()
    else if (target === 'launcher') launcherRef.current?.focus({ preventScroll: true })
    else if (target === 'restore') restoreRef.current?.focus({ preventScroll: true })
    else if (target === 'minimize') minimizeRef.current?.focus({ preventScroll: true })
  })

  /* ---------- open, close, views ---------- */

  const [entering, setEntering] = React.useState(false)
  const [swapFade, setSwapFade] = React.useState(false)

  // Minimise and restore: the window keeps its element and eases from the size it has at the
  // click (mid-way included) to the new one; the outer box eases its width, the frame its height,
  // since easeSize keeps one run per box.
  const sizeFrom = React.useRef<{ width: number; height: number } | null>(null)
  const runs = React.useRef<(Animation | null)[]>([])
  const morph = (next: ChatWidgetView) => {
    const win = windowRef.current
    const frame = frameRef.current
    sizeFrom.current = win && frame ? { width: measure(win).width, height: measure(frame).height } : null
    setSwapFade(true)
    setViewState(next)
  }
  React.useLayoutEffect(() => {
    const from = sizeFrom.current
    sizeFrom.current = null
    const win = windowRef.current
    const frame = frameRef.current
    // The new size without the running ease; it starts from the one measured at the click.
    runs.current.forEach((a) => a?.cancel())
    runs.current = []
    if (!from || !win || !frame || view === 'fullscreen') return
    const to = { width: measure(win).width, height: measure(frame).height }
    const duration = view === 'minimized' ? FOLD_MS : OPEN_MS
    runs.current = [
      from.width !== to.width ? easeSize(win, { from: from.width, to: to.width, axis: 'width', duration, ease: easeOut }) : null,
      from.height !== to.height ? easeSize(frame, { from: from.height, to: to.height, duration, ease: easeOut }) : null,
    ]
  }, [view])

  const openWindow = () => {
    if (!open) {
      setEntering(true)
      setSwapFade(false)
      setOpenState(true)
      if (view !== 'default') setViewState('default')
    } else if (minimized) morph('default')
    pendingFocus.current = 'field'
  }
  const closeWindow = () => {
    setEntering(false)
    setOpenState(false)
    pendingFocus.current = 'launcher'
  }
  const minimize = () => {
    morph('minimized')
    pendingFocus.current = 'restore'
  }
  const restore = () => {
    morph('default')
    pendingFocus.current = 'minimize'
  }

  /* ---------- the conversation ---------- */

  const [live, setLive] = React.useState('')
  // Answers seen working or streaming in this mount: these write themselves out; the rest show at once.
  const liveIds = React.useRef(new Set<string>())
  const announced = React.useRef(new Set<string>())
  const stopped = React.useRef(new Set<string>())
  const [written, setWritten] = React.useState<ReadonlySet<string>>(() => new Set())
  for (const m of messages) if (isWorking(m)) liveIds.current.add(m.id)

  // "Replying…" once, when an answer starts.
  const replying = messages.filter(isWorking).map((m) => m.id).join(' ')
  React.useEffect(() => {
    if (!replying) return
    const fresh = replying.split(' ').filter((mid) => !announced.current.has(`start:${mid}`))
    if (!fresh.length) return
    fresh.forEach((mid) => announced.current.add(`start:${mid}`))
    setLive(labels.chatReplying)
  }, [replying, labels.chatReplying])

  const markWritten = React.useCallback((message: ChatWidgetMessage) => {
    setWritten((prev) => {
      if (prev.has(message.id)) return prev
      const next = new Set(prev)
      next.add(message.id)
      return next
    })
    if (!announced.current.has(message.id) && !stopped.current.has(message.id)) {
      announced.current.add(message.id)
      setLive(message.text)
    }
  }, [])

  const stop = () => {
    messages.filter(isWorking).forEach((m) => stopped.current.add(m.id))
    setLive(labels.chatStopped)
    onStop?.()
  }

  // Elapsed time beside AgentLoading, ticking each second while an answer works.
  const ticking = messages.some((m) => m.role === 'assistant' && m.status === 'working' && m.startedAt != null)
  const [now, setNow] = React.useState(() => Date.now())
  React.useEffect(() => {
    if (!ticking) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [ticking])

  // The thread follows the newest words while the reader is at the bottom; scrolled up, it stays.
  const threadRef = React.useRef<HTMLDivElement>(null)
  const turnsRef = React.useRef<HTMLDivElement>(null)
  const stick = React.useRef(true)
  const toBottom = React.useCallback(() => {
    const thread = threadRef.current
    if (thread && stick.current) thread.scrollTop = thread.scrollHeight
  }, [])
  React.useLayoutEffect(toBottom, [messages, view, width, toBottom])
  React.useEffect(() => {
    const turns = turnsRef.current
    if (!turns || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(toBottom)
    observer.observe(turns)
    return () => observer.disconnect()
  }, [empty, toBottom])

  const newChat = () => {
    // Focus first: the pencil disables once the chat is empty.
    focusField()
    if (working) stop()
    onNewChat?.()
  }

  /* ---------- pointer: move and resize ---------- */

  const moveDrag = React.useRef<{ id: number; x: number; y: number; ox: number; oy: number } | null>(null)
  const [moving, setMoving] = React.useState(false)
  const resizeDrag = React.useRef<{ id: number; x: number; w: number; moved: boolean } | null>(null)

  const stepWidth = () => {
    // WCAG 2.5.7: a click without a drag goes min → default → max.
    if (width >= maxW) setWidth(minW)
    else if (width >= defaultWidth) setWidth(maxW)
    else setWidth(defaultWidth)
  }

  const header = (
    <div
      data-slot="chat-widget-header"
      className={cn('flex w-full shrink-0 items-center justify-between gap-2 py-1 pe-1', fullscreen && 'ps-4')}
    >
      <div data-slot="chat-widget-heading" className="relative flex min-w-0 flex-1 items-center self-stretch">
        <h2 id={titleId} className="truncate text-base leading-[14px] font-medium tracking-normal text-text-default">
          {title ?? labels.chatTitle}
        </h2>
        {!fullscreen && canMove && (
          <>
            <button
              type="button"
              data-slot="chat-widget-move"
              data-moving={moving || undefined}
              aria-label={labels.chatMove}
              aria-describedby={hintId}
              className="absolute inset-0 touch-none rounded-md outline-none focus-visible:[box-shadow:inset_0_0_0_2px_var(--action-focus-ring)]"
              onPointerDown={(e) => {
                if (e.button !== 0) return
                e.currentTarget.setPointerCapture(e.pointerId)
                moveDrag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y }
                setMoving(true)
              }}
              onPointerMove={(e) => {
                const d = moveDrag.current
                if (!d || d.id !== e.pointerId) return
                moveTo(d.ox + e.clientX - d.x, d.oy + e.clientY - d.y)
              }}
              onPointerUp={() => {
                moveDrag.current = null
                setMoving(false)
              }}
              onPointerCancel={() => {
                moveDrag.current = null
                setMoving(false)
              }}
              onKeyDown={(e) => {
                const step = e.shiftKey ? 64 : 16
                const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key]
                if (!by) return
                e.preventDefault()
                moveTo(offset.x + by[0], offset.y + by[1])
              }}
            />
            <span id={hintId} className="sr-only">
              {labels.chatMoveHint}
            </span>
          </>
        )}
      </div>
      <div data-slot="chat-widget-actions" className="flex shrink-0 items-center gap-0.5">
        <Tooltip label={labels.chatNew}>
          <Button variant="tertiary" size="md" iconOnly aria-label={labels.chatNew} disabled={empty} onClick={newChat}>
            <Edit />
          </Button>
        </Tooltip>
        {!fullscreen && (
          <Tooltip label={labels.chatMinimize}>
            <Button ref={minimizeRef} variant="tertiary" size="md" iconOnly aria-label={labels.chatMinimize} onClick={minimize}>
              <Minus />
            </Button>
          </Tooltip>
        )}
        <Tooltip label={fullscreen ? labels.chatRestore : labels.chatMaximize}>
          <Button
            variant="tertiary"
            size="md"
            iconOnly
            aria-label={fullscreen ? labels.chatRestore : labels.chatMaximize}
            onClick={() => setViewState(fullscreen ? 'default' : 'fullscreen')}
          >
            {fullscreen ? <RestoreIcon /> : <Maximize />}
          </Button>
        </Tooltip>
        <Tooltip label={labels.chatClose}>
          <Button variant="tertiary" size="md" iconOnly aria-label={labels.chatClose} onClick={closeWindow}>
            <Xmark />
          </Button>
        </Tooltip>
      </div>
    </div>
  )

  const centred = fullscreen && 'mx-auto w-full max-w-[640px]'

  const startersView = (
    <div data-slot="chat-widget-starters" className={cn('flex min-h-0 flex-1 flex-col justify-end gap-6 overflow-y-auto', fullscreen && 'px-4')}>
      <div data-slot="chat-widget-welcome" className={cn('flex flex-col gap-1', centred)}>
        <p className="text-xl font-semibold text-text-default">{labels.chatWelcomeTitle}</p>
        <p className="text-base text-text-muted">{labels.chatWelcomeDescription}</p>
      </div>
      {starters.length > 0 && (
        <ul data-slot="chat-widget-starter-list" aria-label={labels.chatStarters} className={cn('flex flex-col', centred)}>
          {starters.map((starter) => (
            <li key={starter.id} className="border-b border-border-subtle last:border-b-0">
              <button
                type="button"
                data-slot="chat-widget-starter"
                onClick={() => onSend?.(starter.prompt ?? starter.label, { starterId: starter.id })}
                className={cn(
                  'flex w-full cursor-pointer items-center gap-3 rounded-md py-3 text-start text-sm font-medium text-text-default outline-none',
                  'focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-action-focus-ring',
                  '[&_svg]:size-icon-size [&_svg]:shrink-0 [&_svg]:text-text-muted [&_svg]:[stroke-width:1.875] [&_svg]:transition-colors [&_svg]:duration-(--duration-fast)',
                  'hover:[&_svg]:text-text-default',
                )}
              >
                {starter.icon}
                <span className="min-w-0 flex-1 truncate">{starter.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )

  const threadView = (
    <div
      ref={threadRef}
      data-slot="chat-widget-thread"
      role="group"
      aria-label={labels.chatConversation}
      tabIndex={0}
      onScroll={(e) => {
        const t = e.currentTarget
        stick.current = t.scrollHeight - t.scrollTop - t.clientHeight < 4
      }}
      className={cn(
        'min-h-0 flex-1 overflow-y-auto rounded-lg outline-none [scrollbar-gutter:stable]',
        'focus-visible:[box-shadow:inset_0_0_0_2px_var(--action-focus-ring)]',
        fullscreen && 'px-4',
      )}
    >
      <div ref={turnsRef} data-slot="chat-widget-turns" className="flex flex-col gap-6 py-2">
        {messages.map((m) => (
          <div key={m.id} data-slot="chat-widget-turn" data-role={m.role} className={cn('w-full', centred)}>
            {m.role === 'user' ? (
              <Message role="user">{m.content ?? m.text}</Message>
            ) : (
              <AssistantTurn
                message={m}
                live={liveIds.current.has(m.id)}
                written={!liveIds.current.has(m.id) || written.has(m.id)}
                onWritten={markWritten}
                elapsed={m.startedAt != null ? labels.chatElapsed(Math.max(0, Math.floor((now - m.startedAt) / 1000))) : undefined}
                actionsProps={messageActionsProps?.(m)}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  )

  const fade = swapFade && 'animate-[satin-fade-in_var(--duration-base)_var(--ease-out)] motion-reduce:animate-none'

  const panel = (
    <div
      ref={panelRef}
      data-slot="chat-widget-panel"
      hidden={minimized}
      inert={minimized}
      style={fullscreen ? undefined : { width, height }}
      className={cn(
        'relative shrink-0 flex-col',
        minimized ? 'hidden' : 'flex',
        fullscreen ? 'min-h-0 w-full flex-1 gap-2 p-2' : 'gap-3 px-3 pt-2 pb-3',
        fade,
      )}
    >
      {header}
      {empty ? startersView : threadView}
      <div data-slot="chat-widget-composer" className={cn('w-full shrink-0', fullscreen && 'mx-auto max-w-[672px]')}>
        <PromptBar
          {...promptBarProps}
          shape="default"
          placeholder={promptBarProps?.placeholder ?? (empty ? labels.chatPlaceholder : labels.chatFollowUpPlaceholder)}
          working={working}
          onStop={stop}
          onSubmit={(text) => onSend?.(text, {})}
        />
      </div>
      {!fullscreen && (
        <div
          role="separator"
          tabIndex={0}
          data-slot="chat-widget-resize"
          aria-orientation="vertical"
          aria-label={labels.chatResize}
          aria-controls={windowId}
          aria-valuenow={width}
          aria-valuemin={Math.round(minW)}
          aria-valuemax={Math.round(maxW)}
          aria-valuetext={labels.chatWidth(width)}
          className="absolute inset-y-0 start-0 w-2 touch-none outline-none"
          onPointerDown={(e) => {
            if (e.button !== 0) return
            e.currentTarget.setPointerCapture(e.pointerId)
            resizeDrag.current = { id: e.pointerId, x: e.clientX, w: width, moved: false }
          }}
          onPointerMove={(e) => {
            const d = resizeDrag.current
            if (!d || d.id !== e.pointerId) return
            // The edge away from the anchored corner: dragging it outward widens.
            const by = g.rtl ? e.clientX - d.x : d.x - e.clientX
            if (Math.abs(by) >= 3) d.moved = true
            if (d.moved) setWidth(d.w + by)
          }}
          onPointerUp={(e) => {
            const d = resizeDrag.current
            resizeDrag.current = null
            if (d && d.id === e.pointerId && !d.moved) stepWidth()
          }}
          onPointerCancel={() => {
            resizeDrag.current = null
          }}
          onKeyDown={(e) => {
            const step = e.shiftKey ? 64 : 16
            const outward = g.rtl ? 'ArrowRight' : 'ArrowLeft'
            const inward = g.rtl ? 'ArrowLeft' : 'ArrowRight'
            let next: number | null = null
            if (e.key === outward) next = width + step
            else if (e.key === inward) next = width - step
            else if (e.key === 'Home') next = minW
            else if (e.key === 'End') next = maxW
            if (next == null) return
            e.preventDefault()
            setWidth(next)
          }}
        />
      )}
    </div>
  )

  const pill = minimized && (
    <div data-slot="chat-widget-pill" className={cn('flex h-[37.5px] shrink-0 items-center gap-2 pe-1.5', fade)}>
      <button
        ref={restoreRef}
        type="button"
        data-slot="chat-widget-restore"
        aria-expanded={false}
        aria-controls={`${windowId}-panel`}
        onClick={restore}
        className="flex h-full cursor-pointer items-center gap-2 rounded-s-full ps-3 outline-none focus-visible:[box-shadow:inset_0_0_0_2px_var(--action-focus-ring)]"
      >
        {working ? <TetrisMark /> : <TetrisStill />}
        <span id={pillTitleId} className="text-sm leading-[18px] font-medium whitespace-nowrap text-text-default">
          {title ?? labels.chatTitle}
        </span>
      </button>
      <Tooltip label={labels.chatClose}>
        <Button variant="tertiary" size="xs" iconOnly aria-label={labels.chatClose} onClick={closeWindow}>
          <Xmark />
        </Button>
      </Tooltip>
    </div>
  )

  const launcher = trigger ?? (
    <Button variant="tertiary" size="md">
      <SquareCursor />
      {labels.chatLauncher}
    </Button>
  )

  const windowStyle: React.CSSProperties = fullscreen
    ? {
        insetBlockStart: -(g.boxH - g.bottom - g.rootH) + MARGIN,
        insetBlockEnd: -(g.bottom - MARGIN),
        insetInlineStart: -(g.boxW - g.end - g.rootW) + MARGIN,
        insetInlineEnd: -(g.end - MARGIN),
      }
    : offset.x || offset.y
      ? { translate: `${offset.x}px ${offset.y}px` }
      : {}

  return (
    <div
      ref={setRootRef}
      data-slot="chat-widget"
      data-state={open ? 'open' : 'closed'}
      className={cn(strategy === 'fixed' ? 'fixed' : 'absolute', 'end-6 bottom-6 z-40 flex flex-col items-end', className)}
      {...props}
    >
      <Slot.Root
        ref={launcherRef}
        data-slot="chat-widget-trigger"
        aria-haspopup="dialog"
        aria-expanded={open && !minimized}
        aria-controls={mounted ? windowId : undefined}
        onClick={() => (open && !minimized ? closeWindow() : openWindow())}
      >
        {launcher}
      </Slot.Root>
      {mounted && (
        <FocusScope.Root
          asChild
          trapped={open && fullscreen}
          loop={open && fullscreen}
          onMountAutoFocus={(e) => e.preventDefault()}
          onUnmountAutoFocus={(e) => e.preventDefault()}
        >
          <section
            ref={windowRef}
            id={windowId}
            data-slot="chat-widget-window"
            data-view={view}
            data-enter={(entering && view === 'default') || undefined}
            role={minimized ? 'group' : 'dialog'}
            aria-labelledby={minimized ? pillTitleId : titleId}
            aria-modal={(fullscreen && open) || undefined}
            hidden={!open}
            inert={!open}
            style={windowStyle}
            onAnimationEnd={(e) => {
              if (e.target === e.currentTarget) setEntering(false)
            }}
            onKeyDown={(e) => {
              if (e.key !== 'Escape' || e.defaultPrevented) return
              if (fullscreen) {
                e.preventDefault()
                setViewState('default')
              } else if (view === 'default') {
                e.preventDefault()
                closeWindow()
              }
            }}
            className={cn(
              'absolute justify-end',
              open ? 'flex' : 'hidden',
              fullscreen ? 'items-stretch' : 'end-0 bottom-[calc(100%+16px)] items-end',
            )}
          >
            <div
              ref={frameRef}
              id={`${windowId}-panel`}
              data-slot="chat-widget-frame"
              className={cn('flex shrink-0 flex-col justify-end', fullscreen && 'min-w-0 flex-1')}
            >
              {panel}
              {pill}
            </div>
            <div data-slot="chat-widget-live" role="status" aria-live="polite" className="sr-only">
              {live}
            </div>
          </section>
        </FocusScope.Root>
      )}
    </div>
  )
}

interface AssistantTurnProps {
  message: ChatWidgetMessage
  /** Seen working or streaming in this mount: it writes itself out. */
  live: boolean
  /** Its words are all written: the actions show. */
  written: boolean
  onWritten: (message: ChatWidgetMessage) => void
  elapsed?: string
  actionsProps?: MessageActionsProps
}

function AssistantTurn({ message, live, written, onWritten, elapsed, actionsProps }: AssistantTurnProps) {
  const status = message.status ?? 'done'
  const done = React.useRef(onWritten)
  done.current = onWritten
  // A live answer finished with rich content has nothing to write out.
  const rich = live && status === 'done' && message.content != null
  React.useEffect(() => {
    if (rich) done.current(message)
  }, [rich, message])

  if (status === 'working') {
    return <AgentLoading data-slot="chat-widget-working" label={message.workingLabel} time={elapsed} aria-live="off" />
  }

  const body =
    status === 'done' && message.content != null ? (
      message.content
    ) : live ? (
      <StreamingText text={message.text} streaming={status === 'streaming'} onDone={() => done.current(message)} />
    ) : (
      <div className="whitespace-pre-wrap">{message.text}</div>
    )

  return (
    <div data-slot="chat-widget-answer" className="flex flex-col gap-3">
      <Message role="assistant" thinking={message.steps} thinkingLabel={message.thinkingLabel} actions={false}>
        {body}
      </Message>
      {/* The row is there from the start, so nothing moves when the actions fade in. */}
      <div
        data-slot="chat-widget-message-actions"
        aria-hidden={!written || undefined}
        inert={!written}
        className={cn(
          !written && 'invisible',
          written && live && 'animate-[satin-fade-in_var(--duration-base)_var(--ease-out)] motion-reduce:animate-none',
        )}
      >
        <MessageActions timestamp={message.timestamp} {...actionsProps} />
      </div>
    </div>
  )
}
