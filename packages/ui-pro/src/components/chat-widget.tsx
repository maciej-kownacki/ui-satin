'use client'

import * as React from 'react'
import { Slot } from 'radix-ui'
import { FocusScope } from 'radix-ui/internal'
import { ArrowRight, Edit, Maximize, Minus, SquareCursor, Xmark } from 'iconoir-react'
import { AgentLoading, TetrisMark, TetrisStill } from '@uisatin/ui/agent-loading'
import { Button } from '@uisatin/ui/button'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'
import { Message } from '@uisatin/ui/message'
import { useHoverGlide } from '@uisatin/ui/hover-glide'
import { MessageActions, type MessageActionsProps } from '@uisatin/ui/message-actions'
import { measure } from '@uisatin/ui/pixel-motion'
import { PromptBar, type PromptBarProps } from '@uisatin/ui/prompt-bar'
import { StreamingText } from '@uisatin/ui/streaming-text'
import type { ThinkingStep } from '@uisatin/ui/thinking'
import { Tooltip, type TooltipProps } from '@uisatin/ui/tooltip'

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
 * - Window (bg/card in every view, 0.75 border/subtle, radius 16): a header with the title (the
 *   first prompt once there is one) and four 28px
 *   tertiary icon buttons (Start a new chat, Minimise, Full screen, Close), then the starters
 *   (no messages yet) or the conversation, then a PromptBar (shape default). 480 wide by default,
 *   between `minWidth` and `maxWidth` and never wider than its box; 600 high or the room above
 *   the launcher.
 * - Starters: "Where should we start?" over a list of `starters`; a click sends the starter's
 *   `prompt` (or label) with its id. A row lights up on hover (bg/hover), its lines go and an
 *   arrow shows at its end. Start a new chat stops a running answer, calls `onNewChat`
 *   (the app clears `messages`) and moves focus to the field.
 * - Messages are the app's (`messages`). An assistant message while `status` is `working` shows
 *   AgentLoading with `workingLabel` and the time since `startedAt`; while `streaming` its text
 *   writes itself out with StreamingText; then Thinking (collapsed, `thinkingLabel`, `steps`) sits
 *   over it and MessageActions under it, whose row is kept from the start so nothing moves when
 *   they fade in. A message that arrives finished shows plain text (or `content`) at once.
 * - `artifact` (a Table, an AgentSuggestion) goes under the answer's text, 12px below it and
 *   above the actions, the turn's full width. It shows when the text is written out, fading in
 *   with the actions; nothing is kept for it before.
 * - Width: drag the inline-start edge, or focus it (a separator) and use the arrows (16px, Shift
 *   64px), Home and End; a click without a drag steps min → default → max. No motion.
 * - Move: drag the title area, or focus its handle and use the arrows (16px, Shift 64px). The
 *   window moves with `translate`, 1:1 with the pointer, and always stays inside its box; with no
 *   room to move in, there is no handle. Kept for the visit.
 * - Minimise: the window folds into a pill (bg/popover, the sm shadow, fully round) at its
 *   bottom-end corner: the agent's mark (live while an answer is working), the title, and Close.
 *   The panel shrinks about the pill's centre to the pill's width and fades out (200 ms) as the
 *   pill fades in; restoring, it grows back from there (250 ms, fading in over 150 ms) as the pill
 *   fades out. Transform and opacity on --ease-out, from wherever it was mid-way; a cut under
 *   reduced motion. The pill restores on a click.
 * - `placement="center"` stands the window in the middle of its box instead of above the
 *   launcher; `trigger={false}` shows no launcher (the app opens the window with `open`).
 * - Full screen fills the box (8px in) in the maximised look (bg/card, radius 20), inset 8 / 16 / 16 / 16 as the window, the
 *   conversation 640 wide and the field 672, centred. The panel grows into it from where it
 *   was (FLIP: translate and scale, 250 ms, --ease-out, the content fading in after the first
 *   40%) and shrinks back the same way (200 ms), wherever the window was moved and however wide;
 *   a cut under reduced motion. It traps focus (Tab wraps) and is modal; Escape or Exit full
 *   screen leaves it.
 * - Escape closes the window in the default view (focus back to the launcher) and leaves full
 *   screen there, unless something inside (a menu) used it first.
 * - Stop stays in the field until the answer is written out, not only until the app marks it done.
 *   Pressed while the app still answers, it calls `onStop` and shows what arrived at once; pressed
 *   while only the writing out is left, it shows the rest at once.
 * - Screen readers: the window is a dialog named by its title, modal only in full screen; the
 *   minimised pill a group. One polite live region says "Replying…" when an answer starts, the
 *   whole answer once it is written, and "Answer stopped" after a Stop that called `onStop`.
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
  /**
   * Assistant only: what the answer made (a table, a draft as an AgentSuggestion), under its text
   * and above the actions, the turn's full width. It shows once the text is written out, fading in
   * with the actions; nothing is kept for it before. A message that arrives finished shows it at
   * once. The live region still says only `text`.
   */
  artifact?: React.ReactNode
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
  /** The window's title. Defaults to the prompt that started the thread, or the `chatTitle` label ("New chat") before one. */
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
  /**
   * Where the window stands: `corner`, above the launcher at the inline-end bottom of its box, or
   * `center`, in the middle of its box (the launcher, if any, stays in the corner). @default 'corner'
   */
  placement?: 'corner' | 'center'
  /**
   * The launcher, rendered asChild (it gets the click, aria-expanded and aria-controls). `false`
   * for none: the app opens the window with `open`.
   */
  trigger?: React.ReactNode
  /** The rest of PromptBar's props (models, model, onModelChange, mentions…). */
  promptBarProps?: Omit<PromptBarProps, 'onSubmit' | 'working' | 'onStop' | 'shape' | 'ref'>
  /** MessageActions' props for an assistant answer (onCopy, onShare, onFeedback…). */
  messageActionsProps?: (message: ChatWidgetMessage) => MessageActionsProps
}

/** Whether the window may move: WAAPI is there and nobody asked for reduced motion. */
const canAnimate = (el: HTMLElement | null) =>
  typeof window !== 'undefined' &&
  typeof el?.animate === 'function' &&
  !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** --ease-out (motion.css), for WAAPI. */
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
/** --duration-base and --duration-slow (motion.css), ms: folding, and opening. */
const FOLD_MS = 200
const OPEN_MS = 250
/** How far the panel shrinks towards the pill while it folds: a hint of the direction, no more. */
const FOLD_SCALE = 0.96
/** --duration-fast (motion.css), ms: the leaving layer's fade on the way back. */
const FADE_MS = 150
/**
 * Something new arriving in the view (a turn, the answer, its artifact and actions, the starters,
 * a title that changed): it is there at once and settles after. Its opacity comes up from 0 with
 * 2px of blur clearing over --duration-fast, while it rises the last 4px over --duration-slow,
 * both on --ease-out. Transform, opacity and filter only, so nothing around it moves. A script,
 * not a CSS animation: the panel hides with display: none while minimised, and a CSS animation
 * would play again on every restore. `blur: false` for a single line of text (a title), which
 * only fades and rises.
 */
const RISE_MS = 250
/** Things arriving together (the starters, a question and its working line) follow each other this far apart, ms. */
const STAGGER_MS = 35
function rise(el: Element | null, delay = 0, { blur = true }: { blur?: boolean } = {}) {
  if (!el || !canAnimate(el as HTMLElement)) return
  const timing = { delay, easing: EASE_OUT, fill: 'backwards' } as const
  el.animate(
    blur
      ? [
          { opacity: 0, filter: 'blur(2px)' },
          { opacity: 1, filter: 'blur(0)' },
        ]
      : [{ opacity: 0 }, { opacity: 1 }],
    { ...timing, duration: FADE_MS },
  )
  el.animate([{ transform: 'translateY(4px)' }, { transform: 'none' }], { ...timing, duration: RISE_MS })
}
/**
 * A div that rises (`rise`): when it mounts with `enter` (read once, at mount, with `delay`), or
 * when `play` turns on.
 */
function Rise({
  enter = false,
  play = false,
  delay = 0,
  ...props
}: React.ComponentProps<'div'> & { enter?: boolean; play?: boolean; delay?: number }) {
  const ref = React.useRef<HTMLDivElement>(null)
  const entering = React.useRef(enter)
  const played = React.useRef(play || enter)
  React.useLayoutEffect(() => {
    if (entering.current) rise(ref.current, delay)
    // Read once, at mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  React.useLayoutEffect(() => {
    if (play && !played.current) rise(ref.current, delay)
    played.current = play
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play])
  return <div ref={ref} {...props} />
}
/**
 * The window's title (the header's heading, the pill's label), keyed on its text by the caller: a
 * new text mounts a new element, which rises in (no blur) when `enter`, read once at mount. Its
 * id stays, so the window keeps its name.
 */
function TitleText({ as: Tag, enter, ...props }: React.HTMLAttributes<HTMLElement> & { as: 'h2' | 'span'; enter: boolean }) {
  const ref = React.useRef<HTMLElement>(null)
  const entering = React.useRef(enter)
  React.useLayoutEffect(() => {
    if (entering.current) rise(ref.current, 0, { blur: false })
  }, [])
  return <Tag ref={ref as React.Ref<HTMLHeadingElement & HTMLSpanElement>} {...props} />
}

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

/** A state update adding `ids` to a set, keeping the same set when they are all in it. */
const addTo = (ids: string[]) => (prev: ReadonlySet<string>) => (ids.every((id) => prev.has(id)) ? prev : new Set([...prev, ...ids]))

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
  placement = 'corner',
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
  // With no title given, the window takes the prompt that started the thread.
  const firstAsk = messages.find((m) => m.role === 'user')
  const heading = title ?? (firstAsk?.text || labels.chatTitle)
  const titleId = `${id}-title`
  // A new title text is a new element, which rises in (TitleText); a title that is not text keeps its element.
  const titleKey = typeof heading === 'string' || typeof heading === 'number' ? `t:${heading}` : 'node'
  const pillTitleId = `${id}-pill-title`
  const hintId = `${id}-move-hint`

  const rootRef = React.useRef<HTMLDivElement>(null)
  const launcherRef = React.useRef<HTMLElement>(null)
  const windowRef = React.useRef<HTMLElement>(null)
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
  const center = placement === 'center'
  // The window's bottom-end corner, as insets from its box's bottom and inline-end edges: above the
  // launcher, or (centre) half the room the default window leaves.
  const height = center
    ? Math.max(0, Math.min(DEFAULT_HEIGHT, g.boxH - 2 * MARGIN))
    : Math.max(0, Math.min(DEFAULT_HEIGHT, g.boxH - g.bottom - g.rootH - GAP - MARGIN))
  const anchorEnd = center ? Math.max(MARGIN, (g.boxW - Math.min(defaultWidth, g.boxW - 2 * MARGIN)) / 2) : g.end
  const anchorBottom = center ? Math.max(MARGIN, (g.boxH - height) / 2) : g.bottom + g.rootH + GAP
  const above = g.boxH - anchorBottom
  const room = Math.max(0, g.boxW - anchorEnd - MARGIN)
  const minW = Math.min(minWidth, room)
  const maxW = Math.max(minW, Math.min(maxWidth, room))
  const width = Math.round(clamp(widthValue, minW, maxW))
  const setWidth = (next: number) => {
    const w = Math.round(clamp(next, minW, maxW))
    if (w !== width) setWidthValue(w)
  }

  // Where the window can move to, as a translate from its place.
  const range = g.rtl
    ? { minX: -anchorEnd, maxX: g.boxW - anchorEnd - width }
    : { minX: width + anchorEnd - g.boxW, maxX: anchorEnd }
  const minY = height - above
  const maxY = anchorBottom
  const canMove = range.maxX - range.minX > 0.5 || maxY - minY > 0.5
  const [offsetRaw, setOffsetRaw] = React.useState({ x: 0, y: 0 })
  const offset = { x: clamp(offsetRaw.x, range.minX, range.maxX), y: clamp(offsetRaw.y, minY, maxY) }
  const moveTo = (x: number, y: number) => setOffsetRaw({ x: clamp(x, range.minX, range.maxX), y: clamp(y, minY, maxY) })

  /* ---------- focus after a change ---------- */

  // Set by the user's own actions with the open and view they ask for; moved in a passive effect,
  // after FocusScope lets go of a trap, and only once the widget shows that: a parent controlling
  // `open` or `view` may refuse the change, and focus must not move on a later, unrelated render.
  const pendingFocus = React.useRef<{ target: 'field' | 'launcher' | 'restore' | 'minimize'; open: boolean; view: ChatWidgetView } | null>(null)
  const focusField = () => panelRef.current?.querySelector('textarea')?.focus({ preventScroll: true })
  React.useEffect(() => {
    const pending = pendingFocus.current
    if (!pending) return
    pendingFocus.current = null
    if (pending.open !== open || pending.view !== view) return
    const { target } = pending
    if (target === 'field') focusField()
    else if (target === 'launcher') launcherRef.current?.focus({ preventScroll: true })
    else if (target === 'restore') restoreRef.current?.focus({ preventScroll: true })
    else if (target === 'minimize') minimizeRef.current?.focus({ preventScroll: true })
  })

  /* ---------- open, close, views ---------- */

  const [entering, setEntering] = React.useState(false)

  // Minimise and restore. The layer that goes (the panel folding, the pill on the way back) stays
  // over the other while it goes, absolutely at the window's bottom-end corner, where the pill
  // sits. Folding (200 ms), the panel eases a little towards the pill's centre (to 0.96, never
  // down to a small window) and is gone by 90 ms, while the pill fades up in its place; opening
  // (250 ms), it grows back from 0.96 and fades in over 150 ms, the pill fading out. Transform and
  // opacity only, on --ease-out; none under reduced motion.
  // Whoever changes the view (a click, a controlled `view`), it moves the same way.
  const [leaving, setLeaving] = React.useState<'panel' | 'pill' | null>(null)
  const pillRef = React.useRef<HTMLDivElement>(null)
  const runs = React.useRef<Animation[]>([])
  const prevMorph = React.useRef(view)
  React.useLayoutEffect(() => {
    const was = prevMorph.current
    prevMorph.current = view
    const folding = was === 'default' && view === 'minimized'
    const opening = was === 'minimized' && view === 'default'
    const still = !canAnimate(windowRef.current)
    setLeaving(!still && folding ? 'panel' : !still && opening ? 'pill' : null)
  }, [view])
  React.useLayoutEffect(() => {
    const panel = panelRef.current
    const pill = pillRef.current
    // The view changed and `leaving` follows in the next render: leave the running ease alone
    // until then, so the next run can start from where it is.
    const stale = (leaving === 'panel' && view !== 'minimized') || (leaving === 'pill' && view !== 'default')
    if (stale) return
    // Mid-way, the next run starts from where the last one is.
    const from = (el: HTMLElement) => {
      const cs = getComputedStyle(el)
      return { transform: cs.transform === 'none' ? 'scale(1)' : cs.transform, opacity: cs.opacity }
    }
    const midway = runs.current.some((a) => a.playState === 'running' || a.playState === 'paused')
    const at = midway && panel && pill ? { panel: from(panel), pill: from(pill) } : null
    runs.current.forEach((a) => a.cancel())
    runs.current = []
    if (!leaving || !panel || !pill) return
    // Rects, unrounded; the runs were cancelled above, so neither carries a transform of ours, and a
    // scaled ancestor scales both alike, which the ratios cancel out.
    const pr = panel.getBoundingClientRect()
    const lr = pill.getBoundingClientRect()
    const pw = pr.width
    const ph = pr.height
    const lw = lr.width
    const lh = lr.height
    // Not laid out (nothing to scale about): a cut.
    if (!pw || !lw) {
      setLeaving(null)
      return
    }
    const origin = `${g.rtl ? lw / 2 : pw - lw / 2}px ${ph - lh / 2}px`
    panel.style.transformOrigin = origin
    pill.style.transformOrigin = 'center'
    const small = `scale(${Math.max(FOLD_SCALE, Math.min(1, lw / pw))})`
    const run = (el: HTMLElement, frames: Keyframe[], duration: number, easing = EASE_OUT) =>
      el.animate(frames, { duration, easing, fill: 'both' })
    // Folding, the panel is gone in the first 45% of the time, before it has shrunk enough to read
    // as a small window; the pill comes up across the same stretch and settles in the rest.
    // Linear overall, --ease-out within the fade itself.
    const early = (a: number | string, b: number, by: number) => [{ opacity: a, easing: EASE_OUT }, { opacity: b, offset: by }, { opacity: b }]
    const folding = leaving === 'panel'
    runs.current = folding
      ? [
          run(panel, [{ transform: at?.panel.transform ?? 'scale(1)' }, { transform: small }], FOLD_MS),
          run(panel, early(at?.panel.opacity ?? 1, 0, 0.45), FOLD_MS, 'linear'),
          run(pill, early(at?.pill.opacity ?? 0, 1, 0.6), FOLD_MS, 'linear'),
        ]
      : [
          run(panel, [{ transform: at?.panel.transform ?? small }, { transform: 'scale(1)' }], OPEN_MS),
          run(panel, [{ opacity: at?.panel.opacity ?? 0 }, { opacity: 1 }], FADE_MS),
          run(pill, [{ opacity: at?.pill.opacity ?? 1 }, { opacity: 0 }], FADE_MS),
        ]
    const these = runs.current
    Promise.all(these.map((a) => a.finished))
      .then(() => {
        if (runs.current !== these) return
        // Left to fill until the render that hides the leaving layer: the effect cancels them in
        // that same commit, before paint. Cancelled here, the panel came back at full opacity for
        // a frame before it went.
        setLeaving(null)
      })
      .catch(() => {})
  }, [leaving, view])
  React.useEffect(() => () => runs.current.forEach((a) => a.cancel()), [])
  const morph = (next: ChatWidgetView) => {
    // The open animation is over once the window changes view; it never plays again on the way back.
    setEntering(false)
    setViewState(next)
  }

  // The window's own open animation, ended or cut short (hidden, minimised): it is over.
  React.useEffect(() => {
    const win = windowRef.current
    if (!win) return
    const over = (e: AnimationEvent) => {
      if (e.target === win) setEntering(false)
    }
    win.addEventListener('animationcancel', over)
    return () => win.removeEventListener('animationcancel', over)
  }, [mounted])

  // One hover highlight for the starters, sliding from row to row.
  const startersRef = React.useRef<HTMLDivElement>(null)
  const starterGlide = useHoverGlide(startersRef, '[data-slot="chat-widget-starter"]')
  const threadRef = React.useRef<HTMLDivElement>(null)
  const turnsRef = React.useRef<HTMLDivElement>(null)
  // The reader is at the bottom of the thread, following the newest words.
  const stick = React.useRef(true)
  // The thread's scroll position while it is hidden (display: none resets it), and whether the
  // reader was following the newest words.
  const savedScroll = React.useRef<{ top: number; stick: boolean } | null>(null)
  const keepScroll = () => {
    const thread = threadRef.current
    if (thread && open && !minimized) savedScroll.current = { top: thread.scrollTop, stick: stick.current }
  }

  // Opened by anyone, the launcher or an app's controlled `open`: it arrives the same way, before
  // the first paint.
  const wasOpen = React.useRef(open)
  React.useLayoutEffect(() => {
    if (open && !wasOpen.current) setEntering(true)
    wasOpen.current = open
  }, [open])

  const openWindow = () => {
    if (!open) {
      setEntering(true)
      setOpenState(true)
      if (view !== 'default') setViewState('default')
    } else if (minimized) morph('default')
    pendingFocus.current = { target: 'field', open: true, view: 'default' }
  }
  const closeWindow = () => {
    keepScroll()
    setEntering(false)
    setOpenState(false)
    pendingFocus.current = { target: 'launcher', open: false, view }
  }
  const minimize = () => {
    keepScroll()
    morph('minimized')
    pendingFocus.current = { target: 'restore', open: true, view: 'minimized' }
  }
  const restore = () => {
    morph('default')
    pendingFocus.current = { target: 'minimize', open: true, view: 'default' }
  }
  // Full screen and back: FLIP. The panel takes its new place at once and is drawn from the old
  // one with translate and scale, about its top-left corner, easing to none: growing in 250 ms,
  // shrinking in 200 ms, on --ease-out, as minimise and restore do. The corners are counter-scaled
  // so they stay round, and the content, laid out for the new size, waits out the first 40% and
  // then fades in: text is never stretched. From wherever it was mid-way; a cut under reduced motion.
  const flipFrom = React.useRef<{ rect: DOMRect; radius: number } | null>(null)
  const flips = React.useRef<Animation[]>([])
  const setFullscreen = (on: boolean) => {
    const panel = panelRef.current
    flipFrom.current =
      panel && canAnimate(panel)
        ? { rect: panel.getBoundingClientRect(), radius: parseFloat(getComputedStyle(panel).borderTopLeftRadius) || 0 }
        : null
    setEntering(false)
    setViewState(on ? 'fullscreen' : 'default')
  }
  React.useLayoutEffect(() => {
    const from = flipFrom.current
    flipFrom.current = null
    const panel = panelRef.current
    if (!from || !panel || minimized) return
    flips.current.forEach((a) => a.cancel())
    flips.current = []
    const last = panel.getBoundingClientRect()
    // A scaled ancestor (the docs' card previews) scales rects but not the translate.
    // Its laid-out width, unrounded (offsetWidth rounds); where none is computed, no ancestor scale.
    const layoutWidth = parseFloat(getComputedStyle(panel).width) || last.width
    const k = layoutWidth ? last.width / layoutWidth : 0
    if (!last.width || !last.height || !k) return
    const sx = from.rect.width / last.width
    const sy = from.rect.height / last.height
    const dx = (from.rect.left - last.left) / k
    const dy = (from.rect.top - last.top) / k
    const radius = parseFloat(getComputedStyle(panel).borderTopLeftRadius) || 0
    const duration = fullscreen ? OPEN_MS : FOLD_MS
    panel.style.transformOrigin = '0 0'
    flips.current = [
      panel.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, borderRadius: `${from.radius / sx}px / ${from.radius / sy}px` },
          { transform: 'none', borderRadius: `${radius}px` },
        ],
        { duration, easing: EASE_OUT },
      ),
      ...[...panel.children].map((child) =>
        child.animate([{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], { duration, easing: 'linear' }),
      ),
    ]
  }, [view])
  React.useEffect(() => () => flips.current.forEach((a) => a.cancel()), [])

  /* ---------- the conversation ---------- */

  // What the live region says. Each announcement is a new node (keyed by `n`), so it is an
  // addition to the region, never an edit of the text already in it.
  const [live, setLive] = React.useState({ text: '', n: 0 })
  const say = React.useCallback((text: string) => setLive((prev) => ({ text, n: prev.n + 1 })), [])
  // Answers seen working or streaming in this mount: these write themselves out; the rest show at once.
  const liveIds = React.useRef(new Set<string>())
  // Answers whose start ("Replying…") and whose end (the whole answer) were announced.
  const saidStart = React.useRef(new Set<string>())
  const saidEnd = React.useRef(new Set<string>())
  // Answers stopped while the app was still on them: "Answer stopped" said instead of the answer.
  const stopped = React.useRef(new Set<string>())
  // Answers written out in full, and those Stop showed at once.
  const [written, setWritten] = React.useState<ReadonlySet<string>>(() => new Set())
  const [flushed, setFlushed] = React.useState<ReadonlySet<string>>(() => new Set())
  for (const m of messages) if (isWorking(m)) liveIds.current.add(m.id)
  const writing = (m: ChatWidgetMessage) => m.role === 'assistant' && liveIds.current.has(m.id) && !written.has(m.id)
  // Stop shows while the app answers and until the answer is written out.
  const answering = messages.some((m) => isWorking(m) || writing(m))

  // "Replying…" once, when an answer starts.
  const replying = messages.filter(isWorking).map((m) => m.id).join(' ')
  React.useEffect(() => {
    if (!replying) return
    const fresh = replying.split(' ').filter((mid) => !saidStart.current.has(mid))
    if (!fresh.length) return
    fresh.forEach((mid) => saidStart.current.add(mid))
    say(labels.chatReplying)
  }, [replying, labels.chatReplying, say])

  // The whole answer once it is written, read from the messages as they are now.
  React.useEffect(() => {
    for (const m of messages) {
      if (m.role !== 'assistant' || !written.has(m.id) || saidEnd.current.has(m.id) || stopped.current.has(m.id)) continue
      saidEnd.current.add(m.id)
      say(m.text)
    }
  }, [written, messages, say])

  const markWritten = React.useCallback((message: ChatWidgetMessage) => setWritten(addTo([message.id])), [])

  const stop = () => {
    // The app still on it: stop it and say so. Either way what has arrived shows at once.
    const running = messages.filter(isWorking)
    const ids = messages.filter((m) => isWorking(m) || writing(m)).map((m) => m.id)
    running.forEach((m) => stopped.current.add(m.id))
    if (ids.length) {
      setFlushed(addTo(ids))
      setWritten(addTo(ids))
    }
    if (running.length) {
      say(labels.chatStopped)
      onStop?.()
    }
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
  // Back from minimised or closed: the reader's place, or the newest words if they were following.
  const shown = open && !minimized
  // The window was on screen at the last commit: what mounts now is new to the reader and rises.
  // What is there when the window opens arrives with the window.
  const seen = React.useRef(false)
  // The same for the pill: a title that changes while it is on screen rises in.
  const pillSeen = React.useRef(false)
  React.useEffect(() => {
    seen.current = shown
    pillSeen.current = open && minimized
  })
  // The turns rendered at the last commit: the rest mount now, and arriving together they follow
  // each other in order.
  const renderedTurns = React.useRef<ReadonlySet<string>>(new Set())
  React.useLayoutEffect(() => {
    renderedTurns.current = new Set(messages.map((m) => m.id))
  })
  const freshTurns = messages.filter((m) => !renderedTurns.current.has(m.id)).map((m) => m.id)
  // The starters rise, the welcome first and each row a beat after the one above: when they come
  // back to a window on screen (New chat), and when the window opens on them from the launcher.
  // Not on a restore from the pill, and not while they are already there.
  const startersViewRef = React.useRef<HTMLDivElement>(null)
  const wasEmpty = React.useRef(empty)
  const wasEntering = React.useRef(entering)
  React.useLayoutEffect(() => {
    const arrived = empty && !wasEmpty.current && seen.current
    const opened = empty && entering && !wasEntering.current
    wasEmpty.current = empty
    wasEntering.current = entering
    const starters = startersViewRef.current
    if (!starters || !(arrived || opened)) return
    rise(starters.querySelector('[data-slot="chat-widget-welcome"]'))
    starters.querySelectorAll('[data-slot="chat-widget-starter-list"] > li').forEach((li, i) => rise(li, (i + 1) * STAGGER_MS))
  }, [empty, entering])
  React.useLayoutEffect(() => {
    const saved = savedScroll.current
    if (!shown || !saved) return
    savedScroll.current = null
    const thread = threadRef.current
    if (!thread) return
    stick.current = saved.stick
    if (saved.stick) return
    thread.scrollTop = saved.top
    stick.current = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 4
  }, [shown])
  const toBottom = React.useCallback(() => {
    const thread = threadRef.current
    if (thread && stick.current) thread.scrollTop = thread.scrollHeight
  }, [])
  // Opening or folding something in the thread (the thinking steps, a disclosure) is the reader's
  // own move: what is above it stays put and only what is below moves. So the thread stops
  // following the newest words, and the turns keep their height as slack, or a fold at the
  // bottom would pull everything down as the scroll range shrank. The slack goes as the reader
  // scrolls up past it, and when they send something.
  const holdStill = (e: React.MouseEvent) => {
    const turns = turnsRef.current
    const toggle = (e.target as Element).closest('[aria-expanded]')
    if (!turns || !toggle || !turns.contains(toggle)) return
    stick.current = false
    turns.style.minHeight = getComputedStyle(turns).height
  }
  const trimSlack = (thread: HTMLElement) => {
    const turns = turnsRef.current
    if (!turns?.style.minHeight) return
    const top = turns.getBoundingClientRect().top - thread.getBoundingClientRect().top + thread.scrollTop
    const seen = thread.scrollTop + thread.clientHeight - top - parseFloat(getComputedStyle(thread).paddingBottom || '0')
    if (seen < parseFloat(turns.style.minHeight)) turns.style.minHeight = `${Math.max(0, seen)}px`
  }
  const asked = messages.filter((m) => m.role === 'user').length
  const askedBefore = React.useRef(asked)
  React.useLayoutEffect(() => {
    if (asked === askedBefore.current) return
    askedBefore.current = asked
    // A new question: follow the answer again, from the bottom.
    if (turnsRef.current) turnsRef.current.style.minHeight = ''
    stick.current = true
  }, [asked])
  React.useLayoutEffect(toBottom, [messages, open, view, width, toBottom])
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
    if (answering) stop()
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

  // The window changed (view, width, place): any tooltip of its own shuts rather than float where
  // its button was.
  const hush = `${view}|${width}|${offset.x},${offset.y}`

  const header = (
    <div
      data-slot="chat-widget-header"
      className={cn('flex w-full shrink-0 items-center justify-between gap-2 py-1 ps-4 pe-5')}
    >
      <div data-slot="chat-widget-heading" className="relative flex min-w-0 flex-1 items-center self-stretch">
        <TitleText
          key={titleKey}
          as="h2"
          enter={seen.current}
          id={titleId}
          className="truncate text-base leading-[14px] font-medium tracking-normal text-text-default"
        >
          {heading}
        </TitleText>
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
        <HeaderTooltip hush={hush} still={leaving == null} label={labels.chatNew}>
          <Button variant="tertiary" size="md" iconOnly aria-label={labels.chatNew} disabled={empty} onClick={newChat}>
            <Edit />
          </Button>
        </HeaderTooltip>
        {!fullscreen && (
          <HeaderTooltip hush={hush} still={leaving == null} label={labels.chatMinimize}>
            <Button ref={minimizeRef} variant="tertiary" size="md" iconOnly aria-label={labels.chatMinimize} onClick={minimize}>
              <Minus />
            </Button>
          </HeaderTooltip>
        )}
        <HeaderTooltip hush={hush} still={leaving == null} label={fullscreen ? labels.chatRestore : labels.chatMaximize}>
          <Button
            variant="tertiary"
            size="md"
            iconOnly
            aria-label={fullscreen ? labels.chatRestore : labels.chatMaximize}
            onClick={() => setFullscreen(!fullscreen)}
          >
            {fullscreen ? <RestoreIcon /> : <Maximize />}
          </Button>
        </HeaderTooltip>
        <HeaderTooltip hush={hush} still={leaving == null} label={labels.chatClose}>
          <Button variant="tertiary" size="md" iconOnly aria-label={labels.chatClose} onClick={closeWindow}>
            <Xmark />
          </Button>
        </HeaderTooltip>
      </div>
    </div>
  )

  const centred = fullscreen && 'mx-auto w-full max-w-[640px]'

  const startersView = (
    <div ref={startersViewRef} data-slot="chat-widget-starters" className={cn('flex min-h-0 flex-1 flex-col justify-end gap-6 overflow-y-auto px-4')}>
      <div data-slot="chat-widget-welcome" className={cn('flex flex-col gap-1', centred)}>
        <p className="text-lg font-semibold text-text-default">{labels.chatWelcomeTitle}</p>
        <p className="text-base text-text-muted">{labels.chatWelcomeDescription}</p>
      </div>
      {starters.length > 0 && (
        // The glide's box reaches 4px past the rows on each side (they hang 8px into the 16px
        // padding), so the highlight has room to lean towards the pointer.
        <div ref={startersRef} data-slot="chat-widget-starter-glide-area" className="relative isolate -mx-3 px-3">
          <span
            ref={starterGlide.ref}
            aria-hidden="true"
            data-slot="chat-widget-starter-glide"
            className="pointer-events-none absolute top-0 left-0 rounded-lg bg-bg-hover"
          />
          <ul data-slot="chat-widget-starter-list" aria-label={labels.chatStarters} className={cn('flex flex-col', centred)}>
            {starters.map((starter) => (
              <li
                key={starter.id}
                // The highlighted row and the one above it drop their line, so the highlight stands
                // alone: the row the glide is on (data-glide-current) once it runs, the hovered one
                // until then.
                className={cn(
                  'relative border-b border-border-subtle transition-colors duration-(--duration-fast) last:border-b-transparent',
                  starterGlide.ready
                    ? 'has-[[data-glide-current]]:border-b-transparent has-[+li_[data-glide-current]]:border-b-transparent'
                    : 'has-[+li:hover]:border-b-transparent hover:border-b-transparent',
                )}
              >
                <button
                  type="button"
                  data-slot="chat-widget-starter"
                  onClick={() => {
                    // The list goes once the question is sent; focus would drop to <body> with it.
                    focusField()
                    onSend?.(starter.prompt ?? starter.label, { starterId: starter.id })
                  }}
                  className={cn(
                    'group/starter -mx-2 flex w-[calc(100%+16px)] cursor-pointer items-center gap-3 rounded-lg px-2 py-3 text-start text-sm font-medium text-text-default outline-none',
                    'transition-colors duration-(--duration-fast)',
                    // The row's own fill until the glide runs (the server render, before it mounts).
                    !starterGlide.ready && 'hover:bg-bg-hover',
                    'focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-action-focus-ring',
                    '[&_svg]:size-icon-size [&_svg]:shrink-0 [&_svg]:text-text-muted [&_svg]:[stroke-width:1.875] [&_svg]:transition-colors [&_svg]:duration-(--duration-fast)',
                    'hover:[&_svg]:text-text-default',
                  )}
                >
                  {starter.icon}
                  <span className="min-w-0 flex-1 truncate">{starter.label}</span>
                  <ArrowRight
                    aria-hidden
                    data-slot="chat-widget-starter-arrow"
                    className="opacity-0 transition-opacity duration-(--duration-fast) group-hover/starter:opacity-100 group-focus-visible/starter:opacity-100 rtl:-scale-x-100"
                  />
                </button>
              </li>
            ))}
          </ul>
        </div>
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
      onClickCapture={holdStill}
      onScroll={(e) => {
        const t = e.currentTarget
        trimSlack(t)
        stick.current = t.scrollHeight - t.scrollTop - t.clientHeight < 4
      }}
      className={cn(
        // Full width so the scrollbar sits on the window's edge; the 16px inset is padding inside it.
        'min-h-0 flex-1 overflow-y-auto rounded-lg px-4 outline-none [scrollbar-gutter:stable]',
        'focus-visible:[box-shadow:inset_0_0_0_2px_var(--action-focus-ring)]',
      )}
    >
      <div ref={turnsRef} data-slot="chat-widget-turns" className="flex flex-col gap-6 py-2">
        {messages.map((m) => (
          <Rise
            key={m.id}
            enter={seen.current}
            delay={Math.max(0, freshTurns.indexOf(m.id)) * STAGGER_MS}
            data-slot="chat-widget-turn" data-role={m.role} className={cn('w-full', centred)}>
            {m.role === 'user' ? (
              <Message role="user">{m.content ?? m.text}</Message>
            ) : (
              <AssistantTurn
                message={m}
                live={liveIds.current.has(m.id)}
                flush={flushed.has(m.id)}
                written={!liveIds.current.has(m.id) || written.has(m.id)}
                onWritten={markWritten}
                elapsed={m.startedAt != null ? labels.chatElapsed(Math.max(0, Math.floor((now - m.startedAt) / 1000))) : undefined}
                actionsProps={messageActionsProps?.(m)}
              />
            )}
          </Rise>
        ))}
      </div>
    </div>
  )

  // While it folds, the panel stays on top of the pill, out of reach.
  // Both stay mounted while either moves, also in the render between a view change and `leaving`
  // following it, so an ease turned round mid-way goes on from the same elements.
  const panelLeaving = minimized && leaving != null
  const pillLeaving = !minimized && leaving != null

  const panel = (
    <div
      ref={panelRef}
      data-slot="chat-widget-panel"
      hidden={minimized && !panelLeaving}
      inert={minimized}
      aria-hidden={panelLeaving || undefined}
      style={fullscreen ? undefined : { width, height }}
      className={cn(
        'shrink-0 flex-col',
        minimized && !panelLeaving ? 'hidden' : 'flex',
        panelLeaving ? 'pointer-events-none absolute end-0 bottom-0' : 'relative',
        // The same 8 / 16 / 16 / 16 inset in every view: 16 at the sides lives in the parts.
        'gap-3 pt-2 pb-4',
        fullscreen && 'min-h-0 w-full flex-1',
      )}
    >
      {header}
      {empty ? startersView : threadView}
      <div data-slot="chat-widget-composer" className={cn('w-full shrink-0 px-4', fullscreen && 'mx-auto max-w-[704px]')}>
        <PromptBar
          {...promptBarProps}
          shape="default"
          placeholder={promptBarProps?.placeholder ?? (empty ? labels.chatPlaceholder : labels.chatFollowUpPlaceholder)}
          working={answering}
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
            // The lit edge stays on all through the drag, wherever the pointer goes.
            e.currentTarget.dataset.resizing = ''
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
            delete e.currentTarget.dataset.resizing
            const d = resizeDrag.current
            resizeDrag.current = null
            if (d && d.id === e.pointerId && !d.moved) stepWidth()
          }}
          onPointerCancel={(e) => {
            delete e.currentTarget.dataset.resizing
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

  const pill = (minimized || pillLeaving) && (
    <div
      ref={pillRef}
      data-slot="chat-widget-pill"
      inert={pillLeaving}
      aria-hidden={pillLeaving || undefined}
      className={cn(
        'flex h-[37.5px] shrink-0 items-center gap-2 pe-1.5',
        pillLeaving ? 'pointer-events-none absolute end-0 bottom-0' : 'relative',
      )}
    >
      <button
        ref={restoreRef}
        type="button"
        data-slot="chat-widget-restore"
        aria-expanded={false}
        aria-controls={`${windowId}-panel`}
        onClick={restore}
        className="flex h-full cursor-pointer items-center gap-2 rounded-s-full ps-3 outline-none focus-visible:[box-shadow:inset_0_0_0_2px_var(--action-focus-ring)]"
      >
        {answering ? <TetrisMark /> : <TetrisStill />}
        <TitleText
          key={titleKey}
          as="span"
          enter={pillSeen.current}
          id={pillTitleId}
          className="text-sm leading-[18px] font-medium whitespace-nowrap text-text-default"
        >
          {heading}
        </TitleText>
      </button>
      <HeaderTooltip hush={hush} still={leaving == null} label={labels.chatClose}>
        <Button variant="tertiary" size="xs" iconOnly aria-label={labels.chatClose} onClick={closeWindow}>
          <Xmark />
        </Button>
      </HeaderTooltip>
    </div>
  )

  const launcher = trigger === false ? null : trigger ?? (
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
    : {
        ...(center && { insetInlineEnd: anchorEnd, insetBlockEnd: anchorBottom }),
        ...((offset.x || offset.y) && { translate: `${offset.x}px ${offset.y}px` }),
      }

  return (
    <div
      ref={setRootRef}
      data-slot="chat-widget"
      data-state={open ? 'open' : 'closed'}
      data-placement={placement}
      className={cn(
        strategy === 'fixed' ? 'fixed' : 'absolute',
        'z-40',
        center ? 'pointer-events-none inset-0' : 'end-6 bottom-6 flex flex-col items-end',
        className,
      )}
      {...props}
    >
      {launcher && (
        <Slot.Root
          ref={launcherRef}
          data-slot="chat-widget-trigger"
          aria-haspopup="dialog"
          aria-expanded={open && !minimized}
          aria-controls={mounted ? windowId : undefined}
          onClick={() => (open && !minimized ? closeWindow() : openWindow())}
          className={cn(center && 'pointer-events-auto absolute end-6 bottom-6')}
        >
          {launcher}
        </Slot.Root>
      )}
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
              // The open is over with its transform; the fade beside it ends sooner.
              if (e.target === e.currentTarget && e.animationName === 'satin-chat-widget-in') setEntering(false)
            }}
            onKeyDown={(e) => {
              if (e.key !== 'Escape' || e.defaultPrevented) return
              if (fullscreen) {
                e.preventDefault()
                setFullscreen(false)
              } else if (view === 'default') {
                e.preventDefault()
                closeWindow()
              }
            }}
            className={cn(
              'pointer-events-auto absolute justify-end',
              open ? 'flex' : 'hidden',
              fullscreen ? 'items-stretch' : cn('items-end', !center && 'end-0 bottom-[calc(100%+16px)]'),
            )}
          >
            <div
              id={`${windowId}-panel`}
              data-slot="chat-widget-frame"
              className={cn('relative flex shrink-0 flex-col justify-end', fullscreen && 'min-w-0 flex-1')}
            >
              {panel}
              {pill}
            </div>
            <div data-slot="chat-widget-live" role="status" aria-live="polite" className="sr-only">
              <span key={live.n}>{live.text}</span>
            </div>
          </section>
        </FocusScope.Root>
      )}
    </div>
  )
}

/**
 * A Tooltip on the window's own buttons: it shuts whenever `hush` changes (the window was
 * minimised, restored, put full screen, resized or moved) and opens only while `still`.
 */
function HeaderTooltip({ hush, still, ...props }: TooltipProps & { hush: string; still: boolean }) {
  const [open, setOpen] = React.useState(false)
  React.useLayoutEffect(() => setOpen(false), [hush])
  return <Tooltip {...props} open={open} onOpenChange={(next) => setOpen(next && still)} />
}

interface AssistantTurnProps {
  message: ChatWidgetMessage
  /** Seen working or streaming in this mount: it writes itself out. */
  live: boolean
  /** Stop pressed before it was written out: everything received shows at once. */
  flush: boolean
  /** Its words are all written: the actions show. */
  written: boolean
  onWritten: (message: ChatWidgetMessage) => void
  elapsed?: string
  actionsProps?: MessageActionsProps
}

function AssistantTurn({ message, live, flush, written, onWritten, elapsed, actionsProps }: AssistantTurnProps) {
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
    ) : live && !flush ? (
      <StreamingText text={message.text} streaming={status === 'streaming'} onDone={() => done.current(message)} />
    ) : (
      <div className="whitespace-pre-wrap">{message.text}</div>
    )

  return (
    // Taking the working line's place, a live answer rises in.
    <Rise enter={live} data-slot="chat-widget-answer" className="flex flex-col gap-3">
      <Message role="assistant" thinking={message.steps} thinkingLabel={message.thinkingLabel} actions={false}>
        {body}
      </Message>
      {/* Once the words are written, as the actions: it reads after them, and is not kept before. */}
      {written && message.artifact != null && (
        <Rise enter={live} data-slot="chat-widget-artifact" className="w-full min-w-0">
          {message.artifact}
        </Rise>
      )}
      {/* The row is there from the start, so nothing moves when the actions fade in. */}
      <Rise
        play={written && live}
        // A beat (STAGGER_MS) after the artifact above it, so the two don't land as one block.
        delay={message.artifact != null ? STAGGER_MS : 0}
        data-slot="chat-widget-message-actions"
        aria-hidden={!written || undefined}
        inert={!written}
        className={cn(!written && 'invisible')}
      >
        <MessageActions timestamp={message.timestamp} {...actionsProps} />
      </Rise>
    </Rise>
  )
}
