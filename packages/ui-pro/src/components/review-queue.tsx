'use client'

import * as React from 'react'
import { Badge } from '@uisatin/ui/badge'
import { Button } from '@uisatin/ui/button'
import { Dialog, DialogClose, type DialogProps } from '@uisatin/ui/dialog'
import { Form, type FormValues } from '@uisatin/ui/form'
import { Kbd, KbdArrowLeft, KbdArrowRight, KbdReturn } from '@uisatin/ui/kbd'
import { useSatinLabels } from '@uisatin/ui/labels'
import { Separator } from '@uisatin/ui/separator'
import { cn } from '@uisatin/ui/lib/utils'
import { Item, List } from '@uisatin/ui/list'
import { SegmentedControl, SegmentedControlSegment } from '@uisatin/ui/segmented-control'
import { useStepSlide } from '@uisatin/ui/step-slide'
import { Tooltip } from '@uisatin/ui/tooltip'
import { EditPencil } from 'iconoir-react'

/**
 * ReviewQueue: a stack of agent drafts gone through one at a time, Approve, Edit or Skip, with
 * the keyboard. Over the item, its title with ‹ "4 of 12" › at the end of that row; under it, Skip
 * on the start side and Edit and Approve on the end side. When every item has a decision, a summary lists them one under
 * another, filtered by a SegmentedControl between Approved and Skipped (each with its count),
 * with Review skipped to take the skipped ones round again.
 *
 * - `renderItem` draws the item, usually an AgentSuggestion. The next one slides in as
 *   DecisionCard's questions do (useStepSlide): the old and the new side by side, moving a frame's
 *   width plus 24px to the side (the new one from the end side going forward, from the start side
 *   going back), 360 ms on cubic-bezier(0.22, 1, 0.36, 1), while the box eases to the new height.
 *   The summary arrives the same way, and Review skipped brings the item back from the start side.
 *   Under reduced motion nothing moves.
 * - Approve calls `onApprove`, Skip calls `onSkip`, and both move on to the next undecided item.
 *   An `onApprove` that returns a promise shows a Spinner on Approve until it settles; a rejected
 *   one leaves the item where it is. An approved item is done: going back to it shows its Badge
 *   and its actions stay off. A skipped one can still be approved.
 * - Edit with `renderEditor` opens a Dialog (520px wide) with those fields in a Satin Form; Save calls
 *   `onEdit(item, values)` and closes it, Cancel closes it. Either way you are back on the same
 *   item with focus where it was. Without `renderEditor`, Edit calls `onEdit(item)` for an editor
 *   of your own, and the queue stays put.
 * - Keys, while focus is in the queue: ← and → for the previous and next item (mirrored right to
 *   left), Enter on the item or the queue itself to approve, but not while typing in a field;
 *   Enter on a button presses that button. Controls that take the arrows themselves (radios,
 *   tabs, a slider, a menu) keep them. Skip and Edit have no key. While the editor is open the
 *   queue stays on its item, keys and clicks alike. `shortcuts={false}` turns the keys off. ‹ and
 *   › show theirs in their tooltips, and Approve's Enter shows as a Kbd, except on touch screens.
 * - The item is a group named after it and its place ("Anna Kowalska, 4 of 12"), read out from a
 *   polite live region as it changes, with the decision before it ("Approved. Jonas Weber, 5 of 12").
 *
 * Keep decided items in `items`: the summary lists them, by `itemLabel`, with `itemMedia` (an
 * Avatar) beside each. The place (`index`), the decisions and
 * the editor (`editing`) can each be controlled.
 *
 * Parts, for a queue laid out your own way: `ReviewQueueRoot` › `ReviewQueueHeader`,
 * `ReviewQueueItem`, `ReviewQueueActions`, `ReviewQueueSummary`, and `useReviewQueue()` inside it.
 * Other props on ReviewQueue and ReviewQueueRoot, `ref` included, go to the `section`.
 */

/** The words the Review queue says on its own. They join SatinLabels, so the app translates them there. */
export const reviewQueueLabels = {
  /** The queue's name when it has no `title`. */
  reviewQueue: 'Review queue',
  /** "4 of 12": the item on show. Both numbers come formatted. */
  reviewPosition: (position: string, count: string) => `${position} of ${count}`,
  /** The item's name with its place, read out as it comes up: "Anna Kowalska, 4 of 12". */
  reviewItemAt: (item: string, position: string, count: string) => `${item}, ${position} of ${count}`,
  reviewPrevious: 'Previous item',
  reviewNext: 'Next item',
  reviewApprove: 'Approve',
  reviewEdit: 'Edit',
  reviewSave: 'Save',
  /** On an approved item's Badge, on the summary's filter and its list, and read out after Approve. */
  reviewApproved: 'Approved',
  /** On a skipped item's Badge, on the summary's filter and its list, and read out after Skip. */
  reviewSkipped: 'Skipped',
  /** The summary's heading. */
  reviewAllDone: 'All reviewed',
  /** Under the heading, and read out with it: "9 approved, 3 skipped". */
  reviewTally: (approved: number, skipped: number) => `${approved} approved, ${skipped} skipped`,
  /** The summary's list when the filter has nothing in it. */
  reviewNone: 'None',
  /** The summary's button that takes the skipped items round again. */
  reviewSkippedAgain: 'Review skipped',
}

type ReviewQueueLabels = typeof reviewQueueLabels
declare module '@uisatin/ui/labels' {
  interface SatinLabelSet extends ReviewQueueLabels {}
}

const useLabels = () => {
  const labels = useSatinLabels()
  return React.useMemo(() => ({ ...reviewQueueLabels, ...labels }), [labels])
}

/* ---------- types ---------- */

export type ReviewQueueDecision = 'approved' | 'skipped'

/** Each decided item's decision, by its key. */
export type ReviewQueueDecisions = Record<string, ReviewQueueDecision>

/** What `renderItem` knows about the item it draws. */
export interface ReviewQueueItemState {
  /** From 0. */
  index: number
  /** From 1, as shown: the 4 in "4 of 12". */
  position: number
  count: number
  /** Its decision so far, after going back to it. */
  decision?: ReviewQueueDecision
  /** Its editor is open. */
  editing: boolean
}

const isPromise = (value: unknown): value is PromiseLike<unknown> =>
  !!value && typeof (value as PromiseLike<unknown>).then === 'function'

const isEditable = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))

/**
 * Focus on one of these, or inside one (a toolbar, a tab list, a grid): the arrows are its own (a
 * caret, radios, a menu), not the queue's.
 */
const OWN_ARROWS =
  'input, select, textarea, [role="radio"], [role="tab"], [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="option"], [role="combobox"], [role="slider"], [role="spinbutton"], [role="textbox"], [role="gridcell"], [role="treeitem"], [role="toolbar"], [role="tablist"], [role="radiogroup"], [role="menubar"], [role="listbox"], [role="grid"], [role="tree"]'

/** The step the summary is; an item's step is its key after `item:`, so no key can name it. */
const SUMMARY_STEP = 'summary'

const defaultKey = (item: unknown, index: number) => {
  const id = (item as { id?: unknown } | null)?.id
  return typeof id === 'string' || typeof id === 'number' ? String(id) : String(index)
}

function setRef<E>(ref: React.Ref<E> | undefined, node: E | null) {
  if (typeof ref === 'function') ref(node)
  else if (ref) (ref as React.RefObject<E | null>).current = node
}

/* ---------- the queue's state ---------- */

type Pending = 'item' | 'summary' | null

interface QueueContextValue {
  items: readonly unknown[]
  keyOf: (item: unknown, index: number) => string
  itemLabel: (item: unknown) => string
  itemMedia?: (item: unknown) => React.ReactNode
  title?: string
  index: number
  count: number
  item: unknown
  itemKey: string | undefined
  decision?: ReviewQueueDecision
  decisions: ReviewQueueDecisions
  done: boolean
  busy: boolean
  editing: boolean
  canEdit: boolean
  /** The arrow keys and Enter are on. */
  keys: boolean
  /** The queue is laid out right to left, so ← is next. */
  rtl: boolean
  approveLabel: string
  labels: ReturnType<typeof useLabels>
  format: (n: number) => string
  next: () => void
  previous: () => void
  /** Shows item `i` (from 0), unless the queue can't move now. */
  goTo: (i: number) => void
  approve: () => void
  skip: () => void
  edit: () => void
  reviewSkipped: () => void
  itemRef: React.RefObject<HTMLDivElement | null>
  summaryRef: React.RefObject<HTMLDivElement | null>
  /** The part that slides: the item, or the summary. */
  stageRef: (node: HTMLElement | null) => void
}

const QueueContext = React.createContext<QueueContextValue | null>(null)

function useQueue(part: string) {
  const queue = React.useContext(QueueContext)
  if (!queue) throw new Error(`${part} must be inside ReviewQueueRoot`)
  return queue
}

/** The queue around a part of your own: where it is, and the actions. Inside ReviewQueueRoot. */
export function useReviewQueue<T = unknown>() {
  const q = useQueue('useReviewQueue')
  return {
    index: q.index,
    count: q.count,
    item: q.item as T | undefined,
    decision: q.decision,
    decisions: q.decisions,
    done: q.done,
    busy: q.busy,
    editing: q.editing,
    next: q.next,
    previous: q.previous,
    goTo: q.goTo,
    approve: q.approve,
    skip: q.skip,
    edit: q.edit,
    reviewSkipped: q.reviewSkipped,
  }
}

export interface ReviewQueueRootProps<T> extends Omit<React.ComponentProps<'section'>, 'title' | 'children'> {
  /** Everything to review, decided or not, in order. */
  items: readonly T[]
  /** The item in a few words ("Anna Kowalska"): names it to screen readers and in the summary. */
  itemLabel: (item: T) => string
  /** A stable key per item, for `decisions`. Defaults to the item's `id`, else its index. */
  itemKey?: (item: T, index: number) => string
  /** Beside the item's name in the summary: an Avatar, an icon. Hidden from screen readers, which read the name. */
  itemMedia?: (item: T) => React.ReactNode
  /** Over the item, and the queue's name ("Trade fair follow-ups"). Without it the queue is named "Review queue". */
  title?: string
  /** The item on show, from 0. */
  index?: number
  defaultIndex?: number
  onIndexChange?: (index: number) => void
  /** What was decided, by key. */
  decisions?: ReviewQueueDecisions
  defaultDecisions?: ReviewQueueDecisions
  onDecisionsChange?: (decisions: ReviewQueueDecisions) => void
  /** The editor Dialog is open. */
  editing?: boolean
  onEditingChange?: (editing: boolean) => void
  /** Carries the item out (sends the email). Return a promise and Approve shows a Spinner until it settles. */
  onApprove?: (item: T) => unknown
  onSkip?: (item: T) => void
  /**
   * With `renderEditor`, Save calls it with the form's values, then the Dialog closes (after the
   * promise, if it returns one). Without, Edit calls it with the item alone.
   */
  onEdit?: (item: T, values?: FormValues) => unknown
  /** The editor's fields for one item, in a Dialog that Edit opens. Give each field a `name`. */
  renderEditor?: (item: T) => React.ReactNode
  /** The editor Dialog's title. Defaults to "Edit", with the item's label under it. */
  editTitle?: (item: T) => React.ReactNode
  /** More for the editor Dialog's content: `container`, `modal`, `onOpenAutoFocus`, `className`. */
  dialogProps?: Omit<DialogProps, 'open' | 'defaultOpen' | 'onOpenChange' | 'title' | 'description' | 'footer' | 'footerStart' | 'children' | 'trigger' | 'variant' | 'alert'>
  /** The arrow keys and Enter, and their Kbd; `false` turns them off. */
  shortcuts?: boolean
  /** Approve's word, when the action is better named ("Send"). Defaults to `reviewApprove`. */
  approveLabel?: string
  children?: React.ReactNode
}

/** The queue's state, keys and editor; the parts go inside. */
export function ReviewQueueRoot<T>({
  items,
  itemLabel,
  itemKey,
  itemMedia,
  title,
  index: indexProp,
  defaultIndex = 0,
  onIndexChange,
  decisions: decisionsProp,
  defaultDecisions,
  onDecisionsChange,
  editing: editingProp,
  onEditingChange,
  onApprove,
  onSkip,
  onEdit,
  renderEditor,
  editTitle,
  dialogProps,
  shortcuts = true,
  approveLabel,
  className,
  children,
  onKeyDown,
  ref,
  ...props
}: ReviewQueueRootProps<T>) {
  const labels = useLabels()
  const format = React.useMemo(() => {
    const nf = new Intl.NumberFormat(labels.dateLocale)
    return (n: number) => nf.format(n)
  }, [labels.dateLocale])

  const keyOf = React.useCallback((item: unknown, i: number) => (itemKey ? itemKey(item as T, i) : defaultKey(item, i)), [itemKey])
  const count = items.length

  const [indexState, setIndexState] = React.useState(defaultIndex)
  const index = Math.min(Math.max(indexProp ?? indexState, 0), Math.max(count - 1, 0))
  const [decisionsState, setDecisionsState] = React.useState<ReviewQueueDecisions>(defaultDecisions ?? {})
  const decisions = decisionsProp ?? decisionsState
  const [editingState, setEditingState] = React.useState(false)
  const editing = editingProp ?? editingState
  const [busy, setBusy] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [message, setMessage] = React.useState('')

  const item = count > 0 ? items[index] : undefined
  const key = item === undefined ? undefined : keyOf(item, index)
  const decision = key === undefined ? undefined : decisions[key]
  const decided = items.reduce<number>((n, it, i) => (decisions[keyOf(it, i)] ? n + 1 : n), 0)
  const done = decided === count
  const keys = shortcuts
  const canEdit = !!(renderEditor || onEdit)

  // Async work (an Approve that sends) finishes after renders: it reads the latest from here.
  const latest = React.useRef({ items, decisions, index, keyOf })
  latest.current = { items, decisions, index, keyOf }

  const rootRef = React.useRef<HTMLElement | null>(null)
  const itemRef = React.useRef<HTMLDivElement | null>(null)
  const summaryRef = React.useRef<HTMLDivElement | null>(null)
  const stageRef = React.useRef<HTMLElement | null>(null)
  const setStage = React.useCallback((node: HTMLElement | null) => {
    stageRef.current = node
  }, [])
  const pending = React.useRef<Pending>(null)
  const returnFocus = React.useRef<HTMLElement | null>(null)

  // Which arrow is next: → in left-to-right, ← in right-to-left. Read once the queue is laid out.
  const [rtl, setRtl] = React.useState(false)
  React.useLayoutEffect(() => {
    if (rootRef.current) setRtl(getComputedStyle(rootRef.current).direction === 'rtl')
  }, [])

  const setIndex = (i: number) => {
    if (indexProp === undefined) setIndexState(i)
    onIndexChange?.(i)
  }
  const setDecisions = (next: ReviewQueueDecisions) => {
    if (decisionsProp === undefined) setDecisionsState(next)
    onDecisionsChange?.(next)
  }
  const setEditing = (open: boolean) => {
    if (editingProp === undefined) setEditingState(open)
    onEditingChange?.(open)
  }

  const focusIn = (el: { current: HTMLElement | null }) => !!el.current?.contains(document.activeElement)
  const where = (i: number) => labels.reviewItemAt(itemLabel(latest.current.items[i] as T), format(i + 1), format(latest.current.items.length))

  /** Shows item `i`, says so, and keeps focus that was on the old item on the new one. */
  const show = (i: number, said?: string) => {
    // The leaving copy and the box start from how the item looks now, even if it reflowed
    // without a render (a resized window, an image that came late).
    capture()
    const focusOnItem = focusIn(itemRef)
    if (focusOnItem) pending.current = 'item'
    setIndex(i)
    // Focus landing on the item reads its name and place; the live region would say it twice.
    setMessage(focusOnItem ? (said ?? '') : said ? `${said}. ${where(i)}` : where(i))
  }

  // While the editor is open nothing moves on (stepTo, canApprove, skip, edit): with a non-modal
  // Dialog a key or a click on the queue would leave the Dialog open on the next item.
  /** The item one step away (1 next, -1 previous), or null when there is no moving now. */
  const stepTo = (dir: 1 | -1) => {
    const i = index + dir
    return busy || done || editing || i < 0 || i >= count ? null : i
  }
  const go = (dir: 1 | -1) => {
    const i = stepTo(dir)
    if (i !== null) show(i)
  }
  const goTo = (i: number) => {
    if (!busy && !done && !editing && i !== index && i >= 0 && i < count) show(i)
  }
  const canApprove = item !== undefined && !busy && !done && !editing && decision !== 'approved'

  /** Records the decision and moves on to the next undecided item, or to the summary. */
  const decide = (at: number, atKey: string, verdict: ReviewQueueDecision) => {
    // As in show(), and for the summary's slide too.
    capture()
    const { items: list, keyOf: keyFor } = latest.current
    const next = { ...latest.current.decisions, [atKey]: verdict }
    setDecisions(next)
    const said = verdict === 'approved' ? labels.reviewApproved : labels.reviewSkipped
    for (let step = 1; step <= list.length; step++) {
      const j = (at + step) % list.length
      if (!next[keyFor(list[j], j)]) return show(j, said)
    }
    // Nothing left: the summary. Focus that was in the queue goes to its heading.
    if (focusIn(rootRef)) pending.current = 'summary'
    const approved = list.filter((it, i) => next[keyFor(it, i)] === 'approved').length
    setMessage(`${labels.reviewAllDone}. ${labels.reviewTally(approved, list.length - approved)}`)
  }

  const approve = async () => {
    if (!canApprove || key === undefined) return
    const at = index
    const result = onApprove?.(item as T)
    if (isPromise(result)) {
      setBusy(true)
      try {
        await result
      } catch {
        // The app says what went wrong; the item stays where it is.
        return
      } finally {
        setBusy(false)
      }
    }
    decide(at, key, 'approved')
  }

  const skip = () => {
    if (item === undefined || key === undefined || busy || done || editing || decision === 'approved') return
    onSkip?.(item as T)
    decide(index, key, 'skipped')
  }

  const edit = () => {
    if (item === undefined || busy || done || editing || decision === 'approved' || !canEdit) return
    if (!renderEditor) {
      onEdit?.(item as T)
      return
    }
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setEditing(true)
  }

  const save = async (values: FormValues) => {
    if (item === undefined) return
    const result = onEdit?.(item as T, values)
    if (isPromise(result)) {
      setSaving(true)
      try {
        await result
      } catch {
        return
      } finally {
        setSaving(false)
      }
    }
    setEditing(false)
  }

  const reviewSkipped = () => {
    const first = items.findIndex((it, i) => decisions[keyOf(it, i)] === 'skipped')
    if (first < 0) return
    capture()
    setDecisions(Object.fromEntries(Object.entries(decisions).filter(([, d]) => d !== 'skipped')))
    pending.current = 'item'
    setIndex(first)
    setMessage('')
  }

  // Focus follows the item or the summary when the element it was on goes away.
  React.useLayoutEffect(() => {
    const target = pending.current
    if (!target) return
    pending.current = null
    const el = target === 'summary' ? summaryRef.current : itemRef.current
    ;(el ?? rootRef.current)?.focus()
  })

  // The next item, or the summary, slides in as DecisionCard's questions do. After the focus
  // effect above, so the new item takes focus where it comes to rest, not where it starts.
  // show(), decide() and reviewSkipped() call capture(); they run after render, once it is set.
  const capture = useStepSlide(done ? SUMMARY_STEP : 'item:' + (key ?? ''), done ? count : index, rootRef, () => [stageRef.current])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    onKeyDown?.(e)
    if (!keys || e.defaultPrevented || e.nativeEvent.isComposing) return
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
    const root = e.currentTarget
    const target = e.target
    // Not from a portal opened inside renderItem (a Dropdown, a Popover, a Select): React sends
    // its keys up through the queue, but it sits outside it in the page. And not while typing.
    if (!(target instanceof Element) || !root.contains(target) || isEditable(target)) return
    // Held down on Approve or Skip, Enter would press it for one item after another. Fields have
    // returned above, so a textarea keeps its repeat.
    if (e.key === 'Enter' && e.repeat) {
      e.preventDefault()
      return
    }
    if (e.key === 'Enter') {
      // Only from the item or the queue itself: anywhere else Enter is the focused control's own.
      if ((target !== root && target !== itemRef.current) || !canApprove) return
      e.preventDefault()
      void approve()
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const owner = target.closest(OWN_ARROWS)
      if (owner && owner !== root && root.contains(owner)) return
      // A focused element that scrolls sideways (a wide table, a code block) takes the arrows.
      if (target.scrollWidth > target.clientWidth) return
      // The same direction as the tooltips' glyphs and aria-keyshortcuts.
      const forward = (e.key === 'ArrowRight') !== rtl
      const i = stepTo(forward ? 1 : -1)
      if (i === null) return
      e.preventDefault()
      show(i)
    }
    // ↑ and ↓ are left to scroll the page.
  }

  const value: QueueContextValue = {
    items,
    keyOf,
    itemLabel: itemLabel as (item: unknown) => string,
    itemMedia: itemMedia as ((item: unknown) => React.ReactNode) | undefined,
    title,
    index,
    count,
    item,
    itemKey: key,
    decision,
    decisions,
    done,
    busy,
    editing,
    canEdit,
    keys,
    rtl,
    approveLabel: approveLabel ?? labels.reviewApprove,
    labels,
    format,
    next: () => go(1),
    previous: () => go(-1),
    goTo,
    approve: () => void approve(),
    skip,
    edit,
    reviewSkipped,
    itemRef,
    summaryRef,
    stageRef: setStage,
  }

  const formId = React.useId()

  return (
    <QueueContext.Provider value={value}>
      <section
        ref={(node: HTMLElement | null) => {
          rootRef.current = node
          setRef(ref, node)
        }}
        data-slot="review-queue"
        data-state={done ? 'done' : editing ? 'editing' : 'reviewing'}
        aria-label={title ?? labels.reviewQueue}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className={cn(
          // Its own frame: a bg/card fill with no border, radius 12 with 12px in.
          'flex w-full max-w-[480px] flex-col gap-3 rounded-xl bg-bg-card p-3 text-text-default outline-none',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action-focus-ring',
          className,
        )}
        {...props}
      >
        {children}
        <span role="status" className="sr-only">
          {message}
        </span>
      </section>
      {renderEditor && item !== undefined && (
        <Dialog
          {...dialogProps}
          // Medium: room for a subject field and a 7-row message. Dialog caps it at 560px and the screen.
          className={cn('w-[520px]', dialogProps?.className)}
          open={editing}
          onOpenChange={setEditing}
          title={editTitle ? editTitle(item as T) : labels.reviewEdit}
          description={editTitle ? undefined : itemLabel(item as T)}
          onCloseAutoFocus={(e: Event) => {
            dialogProps?.onCloseAutoFocus?.(e)
            // Back where Edit was pressed: the queue keeps its place, and focus with it.
            e.preventDefault()
            const back = returnFocus.current
            returnFocus.current = null
            ;(back?.isConnected ? back : (itemRef.current ?? rootRef.current))?.focus()
          }}
          footer={
            <>
              <DialogClose asChild>
                <Button variant="secondary">{labels.cancel}</Button>
              </DialogClose>
              <Button type="submit" form={formId} loading={saving}>
                {labels.reviewSave}
              </Button>
            </>
          }
        >
          <Form id={formId} onSubmitValues={(values) => void save(values)}>
            {renderEditor(item as T)}
          </Form>
        </Dialog>
      )}
    </QueueContext.Provider>
  )
}

/* ---------- parts ---------- */

/** ‹ and › on either side of "4 of 12". */
function Chevron({ dir }: { dir: 'prev' | 'next' }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden className="rtl:-scale-x-100">
      <path d={dir === 'prev' ? 'M15 6L9 12L15 18' : 'M9 6L15 12L9 18'} stroke="currentColor" strokeWidth="1.875" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export interface ReviewQueueHeaderProps extends React.ComponentProps<'div'> {}

/**
 * The title, the decision of an item gone back to, and ‹ "4 of 12" › at the end of the row. Other
 * props, `ref` included, go to its `div`.
 */
export function ReviewQueueHeader({ className, ...props }: ReviewQueueHeaderProps) {
  const q = useQueue('ReviewQueueHeader')
  const { labels } = q
  return (
    <div data-slot="review-queue-header" className={cn('flex min-h-6 items-center gap-2', className)} {...props}>
      <div className="min-w-0 flex-1 truncate text-base leading-5 font-medium text-text-default">{q.title}</div>
      {q.decision && !q.done && (
        <Badge size="sm" tone={q.decision === 'approved' ? 'green' : 'neutral'}>
          {q.decision === 'approved' ? labels.reviewApproved : labels.reviewSkipped}
        </Badge>
      )}
      <QueueNav className="-me-1" />
    </div>
  )
}

export interface ReviewQueueItemProps<T> extends Omit<React.ComponentProps<'div'>, 'children'> {
  /** Draws the item on show. */
  children: (item: T, state: ReviewQueueItemState) => React.ReactNode
}

/**
 * The item on show in a card that stays put: bg/card, border/subtle, radius-xl, shadow-sm, 12px in
 * (AgentSuggestion's card). Only what `children` draws slides when the item changes; under it, a
 * full-width Separator and Skip, Edit and Approve stay still. `children` should draw no card of
 * its own (an AgentSuggestion with `bare`). The item is a group named after it and its place.
 * Hidden once all are decided. Other props, `ref` included, go to the item's `div`.
 */
export function ReviewQueueItem<T>({ children, className, ref, ...props }: ReviewQueueItemProps<T>) {
  const q = useQueue('ReviewQueueItem')
  if (q.done || q.item === undefined) return null
  return (
    <div
      data-slot="review-queue-card"
      className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-bg-card p-3 [box-shadow:0_1px_3px_0_var(--effect-shadow-sm),0_1px_2px_-1px_var(--effect-shadow-sm)]"
    >
      {/* The box has no key, so it stays from item to item and a slide cut short carries on; the
          item inside has one, so each draft's own state starts afresh. It reaches the card's
          edges, so the slide is clipped there and not 12px in. */}
      <div data-slot="review-queue-stage" className="relative -mx-3 px-3">
        <div
          key={q.itemKey}
          ref={(node: HTMLDivElement | null) => {
            q.itemRef.current = node
            q.stageRef(node)
            setRef(ref, node)
          }}
          role="group"
          aria-label={q.labels.reviewItemAt(q.itemLabel(q.item), q.format(q.index + 1), q.format(q.count))}
          tabIndex={-1}
          data-slot="review-queue-item"
          data-decision={q.decision}
          className={cn(
            'flex flex-col rounded-md outline-none',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action-focus-ring',
            className,
          )}
          {...props}
        >
          {children(q.item as T, { index: q.index, position: q.index + 1, count: q.count, decision: q.decision, editing: q.editing })}
        </div>
      </div>
      <Separator className="-mx-3 w-auto self-stretch" />
      <ReviewQueueActions />
    </div>
  )
}

/** ‹ "4 of 12" ›, their keys in their tooltips, at the end of the title row. */
function QueueNav({ className }: { className?: string }) {
  const q = useQueue('ReviewQueue')
  if (q.done || q.item === undefined) return null
  const { labels, keys, format } = q
  const dim = 'data-off:pointer-events-none data-off:opacity-50'
  const atStart = q.busy || q.index === 0
  const atEnd = q.busy || q.index >= q.count - 1
  // ‹ goes to the start side and › to the end side, so right to left their arrows swap.
  const prevKey = q.rtl ? 'ArrowRight' : 'ArrowLeft'
  const nextKey = q.rtl ? 'ArrowLeft' : 'ArrowRight'
  const glyph = (k: string) => (k === 'ArrowLeft' ? <KbdArrowLeft /> : <KbdArrowRight />)
  return (
      <div data-slot="review-queue-nav" className={cn('flex shrink-0 items-center gap-0.5', className)}>
        <Tooltip label={labels.reviewPrevious} shortcut={keys ? [glyph(prevKey)] : undefined}>
          <Button
            variant="tertiary"
            size="xs"
            iconOnly
            aria-label={labels.reviewPrevious}
            aria-keyshortcuts={keys ? prevKey : undefined}
            aria-disabled={atStart || undefined}
            data-off={atStart || undefined}
            onClick={q.previous}
            className={cn('text-text-muted', dim)}
          >
            <Chevron dir="prev" />
          </Button>
        </Tooltip>
        <span
          data-slot="review-queue-position"
          className="min-w-12 text-center text-sm leading-5 text-text-muted tabular-nums"
        >
          {labels.reviewPosition(format(q.index + 1), format(q.count))}
        </span>
        <Tooltip label={labels.reviewNext} shortcut={keys ? [glyph(nextKey)] : undefined}>
          <Button
            variant="tertiary"
            size="xs"
            iconOnly
            aria-label={labels.reviewNext}
            aria-keyshortcuts={keys ? nextKey : undefined}
            aria-disabled={atEnd || undefined}
            data-off={atEnd || undefined}
            onClick={q.next}
            className={cn('text-text-muted', dim)}
          >
            <Chevron dir="next" />
          </Button>
        </Tooltip>
      </div>
  )
}

export interface ReviewQueueActionsProps extends React.ComponentProps<'div'> {}

/**
 * Skip on the start side; Edit (a pencil) and Approve on the end side, with Enter's key on
 * Approve. Hidden once all are decided. Other props, `ref` included, go to its `div`.
 */
export function ReviewQueueActions({ className, ...props }: ReviewQueueActionsProps) {
  const q = useQueue('ReviewQueueActions')
  if (q.done || q.item === undefined) return null
  const { labels, keys } = q
  // An approved item is done; while Approve runs, the others wait. Both keep focus where it is.
  const off = q.decision === 'approved' || q.busy
  const dim = 'data-off:pointer-events-none data-off:opacity-50'
  return (
    <div data-slot="review-queue-actions" className={cn('flex flex-wrap items-center justify-end gap-2', className)} {...props}>
      <Button
        variant="tertiary"
        aria-disabled={off || undefined}
        data-off={off || undefined}
        onClick={q.skip}
        // The button's own edge on the card's edge (its label sits 10px in).
        className={cn('me-auto', dim)}
      >
        {labels.skip}
      </Button>
      {q.canEdit && (
        <Tooltip label={labels.reviewEdit}>
          <Button
            variant="secondary"
            iconOnly
            aria-label={labels.reviewEdit}
            aria-disabled={off || undefined}
            data-off={off || undefined}
            onClick={q.edit}
            // Its ring and no drop shadow: a quiet tool beside Approve.
            className={cn(
              '[box-shadow:0_0_0_var(--border-width-strong)_var(--border-default)]',
              'satin-hover:[box-shadow:0_0_0_var(--border-width-strong)_var(--border-strong)]',
              'satin-focus:[box-shadow:0_0_0_var(--border-width-strong)_var(--border-strong)]',
              dim,
            )}
          >
            <EditPencil aria-hidden />
          </Button>
        </Tooltip>
      )}
      <Button
        variant="secondary"
        aria-keyshortcuts={keys ? 'Enter' : undefined}
        aria-disabled={q.decision === 'approved' || undefined}
        data-off={q.decision === 'approved' || undefined}
        loading={q.busy}
        onClick={q.approve}
        className={dim}
      >
        {q.approveLabel}
        {keys && (
          <Kbd aria-hidden className="pointer-coarse:hidden">
            <KbdReturn />
          </Kbd>
        )}
      </Button>
    </div>
  )
}

export interface ReviewQueueSummaryProps extends React.ComponentProps<'section'> {
  /** Buttons after Review skipped: what to do with the approved ones ("Back to inbox"). */
  actions?: React.ReactNode
}

type SummaryEntry = { key: string; label: string; media: React.ReactNode }

/**
 * The decided items one under another, Approved or Skipped at a time. Mounted with the summary,
 * so each round opens on Approved (on Skipped when nothing was approved).
 */
function SummaryList({ approved, skipped }: { approved: SummaryEntry[]; skipped: SummaryEntry[] }) {
  const { labels, format } = useQueue('ReviewQueueSummary')
  const [show, setShow] = React.useState<ReviewQueueDecision>(approved.length > 0 || skipped.length === 0 ? 'approved' : 'skipped')
  const entries = show === 'approved' ? approved : skipped
  const segment = (value: ReviewQueueDecision, label: string, n: number) => (
    <SegmentedControlSegment value={value}>
      {/* The space keeps the name "Approved 9", not "Approved9", for screen readers. */}
      {label}{' '}
      <span className="tabular-nums">{format(n)}</span>
    </SegmentedControlSegment>
  )
  return (
    <div className="flex flex-col gap-2">
      <SegmentedControl value={show} onValueChange={(v) => setShow(v as ReviewQueueDecision)} size="xs" className="self-start">
        {segment('approved', labels.reviewApproved, approved.length)}
        {segment('skipped', labels.reviewSkipped, skipped.length)}
      </SegmentedControl>
      {entries.length > 0 ? (
        // The rows' own padding pulled back, so the avatars line up with the filter.
        <List size="sm" aria-label={show === 'approved' ? labels.reviewApproved : labels.reviewSkipped} className="-mx-2 w-auto">
          {entries.map((entry) => (
            <Item
              key={entry.key}
              title={entry.label}
              media={entry.media != null ? <span aria-hidden className="flex">{entry.media}</span> : undefined}
            />
          ))}
        </List>
      ) : (
        <p className="m-0 py-1.5 text-sm leading-5 text-text-muted">{labels.reviewNone}</p>
      )}
    </div>
  )
}

/**
 * Once every item is decided: the tally, then the items one under another (`itemMedia` beside
 * each name), Approved or Skipped as the SegmentedControl above them picks, and Review skipped.
 * Hidden until then; it slides in as the next item would, in a box that clips it meanwhile.
 * Other props, `ref` included, go to its `section`.
 */
export function ReviewQueueSummary({ actions, className, ref, ...props }: ReviewQueueSummaryProps) {
  const q = useQueue('ReviewQueueSummary')
  const headingId = React.useId()
  if (!q.done) return null
  const { labels } = q
  const approved: SummaryEntry[] = []
  const skipped: SummaryEntry[] = []
  q.items.forEach((it, i) => {
    const key = q.keyOf(it, i)
    const d = q.decisions[key]
    if (!d) return
    ;(d === 'approved' ? approved : skipped).push({ key, label: q.itemLabel(it), media: q.itemMedia?.(it) })
  })
  return (
    <div data-slot="review-queue-stage" className="relative">
      <section
        ref={(node: HTMLElement | null) => {
          q.stageRef(node)
          setRef(ref, node)
        }}
        data-slot="review-queue-summary"
        aria-labelledby={headingId}
        // AgentSuggestion's card (bg/card, border/default, shadow-sm): it takes the items' place, so the fill stays the same.
        className={cn(
          'flex flex-col gap-4 rounded-xl border border-border-default bg-bg-card p-3 text-text-default',
          '[box-shadow:0_1px_3px_0_var(--effect-shadow-sm),0_1px_2px_-1px_var(--effect-shadow-sm)]',
          className,
        )}
        {...props}
      >
        <div className="flex items-start gap-2.5">
          <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-status-green-bg text-status-green-fg">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
              <path d="M3.33333 8.66667L6 11.3333L12.6667 4.66667" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <div className="flex min-w-0 flex-col gap-1 pt-0.5">
            <div
              id={headingId}
              ref={q.summaryRef}
              tabIndex={-1}
              className="rounded-sm text-base leading-5 font-medium outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action-focus-ring"
            >
              {labels.reviewAllDone}
            </div>
            <div className="text-sm leading-5 text-text-muted">{labels.reviewTally(approved.length, skipped.length)}</div>
          </div>
        </div>
        <SummaryList approved={approved} skipped={skipped} />
        {(skipped.length > 0 || actions) && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {skipped.length > 0 && (
              <Button variant="secondary" onClick={q.reviewSkipped}>
                {labels.reviewSkippedAgain}
              </Button>
            )}
            {actions}
          </div>
        )}
      </section>
    </div>
  )
}

/* ---------- the common case ---------- */

export interface ReviewQueueProps<T> extends Omit<ReviewQueueRootProps<T>, 'children'> {
  /** Draws one item's content, usually an AgentSuggestion with `bare`: the queue draws the card. */
  renderItem: (item: T, state: ReviewQueueItemState) => React.ReactNode
  /** Buttons for the summary, after Review skipped. */
  summaryActions?: React.ReactNode
}

/**
 * The queue from props: the header with ‹ › at the end of its row, the item's card with the
 * actions at its foot, and the summary at the end. Other props, `ref` included, go to the `section`.
 */
export function ReviewQueue<T>({ renderItem, summaryActions, ...props }: ReviewQueueProps<T>) {
  return (
    <ReviewQueueRoot<T> {...props}>
      <ReviewQueueHeader />
      <ReviewQueueItem<T>>{renderItem}</ReviewQueueItem>
      <ReviewQueueSummary actions={summaryActions} />
    </ReviewQueueRoot>
  )
}
