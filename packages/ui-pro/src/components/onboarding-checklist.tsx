'use client'

import * as React from 'react'
import { Minus, MoreHoriz, NavArrowDown } from 'iconoir-react'
import { Accordion, AccordionItem } from '@uisatin/ui/accordion'
import { Badge } from '@uisatin/ui/badge'
import { Button } from '@uisatin/ui/button'
import { Card } from '@uisatin/ui/card'
import { DropdownMenu, DropdownMenuItem } from '@uisatin/ui/dropdown'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'

/**
 * Onboarding checklist: the few steps a new user takes in a fresh workspace to reach the point
 * where it is useful, with the progress so far. A calm guide they can fold away or dismiss.
 *
 * - Header: `title`, `description`, "2 of 5 completed" over a bar of one segment per step, a ⋯
 *   menu with "Dismiss checklist" (with `onDismiss`) and a dash that minimises the steps (a
 *   chevron down opens a folded card again). No rules between the steps.
 * - Steps are a single, collapsible Accordion: one open at a time (`active` / `defaultActive` /
 *   `onActiveChange`, by default the first step not done). Each row starts with a circle that only
 *   shows the state (filled with a check when done; the title turns muted and, when done rather
 *   than skipped, struck through, with "done" read to screen readers). Open, a step shows its `description`, its `action` (a primary Button: `onClick`, which
 *   may return a promise and shows a Spinner until it settles, or `href`) and a quiet "Mark as
 *   done", or "Skip" when it is `optional`. A done step offers "Mark as not done" instead.
 * - The app owns the steps: "Mark as done", "Skip" and "Mark as not done" call
 *   `onStepChange(id, done, { skipped })`, and the app passes the new `steps` back. However a step
 *   gets done (that button, or its own action finishing), if it was the open one the next step
 *   not done opens and, when focus was in the checklist, its header takes focus. Progress is read
 *   out from a polite live region ("Invite your team done. 3 of 5 completed.").
 * - With every step done or skipped, the list folds into a finish state: a check that draws in,
 *   "You're all set", one line (`finishDescription`) and Dismiss (with `onDismiss`). Under reduced
 *   motion it is there at once.
 * - `variant="card"` sits in the page (a Card, 405 wide unless `className` says otherwise);
 *   collapsing folds the steps under the header. `variant="floating"` stands in the bottom-end
 *   corner of the viewport (`strategy="fixed"`) or of the nearest positioned ancestor
 *   (`"absolute"`), `offset` px from the bottom (24) and 24 px from the side (`side`). Collapsing
 *   swaps the panel for a pill with the title, a small bar and "2 of 5": the two cross-fade, the
 *   one leaving dropping 8px (no width or height morph), and focus moves to whichever shows.
 *   It sits under ChatWidget (z-40) and the Toaster (z-100), both 16–24px from the same corner:
 *   next to a ChatWidget's launcher, lift it (`offset={68}`) or put it on `side="start"`. It
 *   never rises closer than 24px to the top of the viewport (or its container); past that the
 *   steps scroll inside the panel. Under an app header, pass `style={{ maxHeight: 'calc(100% - 96px)' }}`.
 * - The root is a `region` named by the title, not a dialog: nothing is trapped or modal.
 * - `onDismiss` removes the checklist, and the focus that was in it with it: move focus somewhere
 *   that stays (the page's heading, or the control that brings the checklist back).
 *
 * Every word is in SatinLabels. Other props, `ref` included, go to the root: the Card, or the
 * floating variant's positioned wrapper.
 */

/** The words Onboarding checklist says on its own. They join SatinLabels, so the app translates them there. */
export const onboardingChecklistLabels = {
  /** Above the bar, and the bar's value: "2 of 5 completed". */
  onboardingChecklistProgress: (done: number, total: number): string => `${done} of ${total} completed`,
  /** On the collapsed pill: "2 of 5". */
  onboardingChecklistCount: (done: number, total: number): string => `${done} of ${total}`,
  /** The chevron, while the steps show. */
  onboardingChecklistCollapse: 'Collapse checklist',
  /** The chevron (and the pill's tooltip-free name part), while they are folded. */
  onboardingChecklistExpand: 'Expand checklist',
  /** The ⋯ menu's button. */
  onboardingChecklistMore: 'Checklist options',
  /** The ⋯ menu's item. */
  onboardingChecklistDismiss: 'Dismiss checklist',
  /** The badge on an optional step. */
  onboardingChecklistOptional: 'Optional',
  onboardingChecklistMarkDone: 'Mark as done',
  onboardingChecklistMarkUndone: 'Mark as not done',
  /** An optional step's quiet button. */
  onboardingChecklistSkip: 'Skip',
  /** After a done step's title, for screen readers. */
  onboardingChecklistStepDone: 'done',
  /** After a skipped step's title, shown. */
  onboardingChecklistStepSkipped: 'Skipped',
  /** Read out when a step gets done: "Invite your team done. 3 of 5 completed." */
  onboardingChecklistAnnounceDone: (step: string, done: number, total: number): string => `${step} done. ${done} of ${total} completed.`,
  /** Read out when a step is skipped. */
  onboardingChecklistAnnounceSkipped: (step: string, done: number, total: number): string => `${step} skipped. ${done} of ${total} completed.`,
  /** The finish state's title, also read out. */
  onboardingChecklistFinished: 'You’re all set',
  /** The finish state's line, unless `finishDescription` replaces it. */
  onboardingChecklistFinishedDescription: 'Every step is done.',
  /** The finish state's button. */
  onboardingChecklistFinishedDismiss: 'Dismiss',
}

type OnboardingChecklistLabels = typeof onboardingChecklistLabels
declare module '@uisatin/ui/labels' {
  interface SatinLabelSet extends OnboardingChecklistLabels {}
}

export interface OnboardingStepAction {
  label: string
  /** Runs the step. Return a promise to show a Spinner on the button until it settles. */
  onClick?: () => void | Promise<unknown>
  /** Makes the button a link. */
  href?: string
}

export interface OnboardingStep {
  id: string
  /** "Invite your team". */
  title: string
  /** What the step is for, shown while it is open. */
  description?: React.ReactNode
  /** The step's primary button. */
  action?: OnboardingStepAction
  done?: boolean
  /** Skipped (with `optional`): it counts as finished and says "Skipped". */
  skipped?: boolean
  /** An "Optional" badge, and "Skip" instead of "Mark as done". */
  optional?: boolean
}

export interface OnboardingStepChangeDetails {
  /** The step was skipped rather than done. */
  skipped: boolean
}

export interface OnboardingChecklistProps extends Omit<React.ComponentProps<'div'>, 'title'> {
  title: React.ReactNode
  description?: React.ReactNode
  steps: OnboardingStep[]
  /** "Mark as done" (`true`), "Skip" (`true`, `skipped`) and "Mark as not done" (`false`). The app updates `steps`. */
  onStepChange?: (id: string, done: boolean, details: OnboardingStepChangeDetails) => void
  /** The open step's id; `null` for none. */
  active?: string | null
  /** @default the first step not done */
  defaultActive?: string | null
  onActiveChange?: (id: string | null) => void
  collapsed?: boolean
  /** @default false */
  defaultCollapsed?: boolean
  onCollapsedChange?: (collapsed: boolean) => void
  /** Adds "Dismiss checklist" to the ⋯ menu and Dismiss to the finish state. The app removes the checklist and moves focus somewhere that stays. */
  onDismiss?: () => void
  /** The finish state's line, in place of "Every step is done." */
  finishDescription?: React.ReactNode
  /** `card` sits in the page; `floating` stands in a corner and collapses to a pill. @default 'card' */
  variant?: 'card' | 'floating'
  /** Floating: `fixed` in the viewport, `absolute` in the nearest positioned ancestor. @default 'fixed' */
  strategy?: 'fixed' | 'absolute'
  /** Floating: the corner, at the inline end or start of the bottom edge. @default 'end' */
  side?: 'end' | 'start'
  /** Floating: px from the bottom edge. @default 24 */
  offset?: number
}

const isFinished = (step: OnboardingStep) => !!(step.done || step.skipped)

/** A 16px circle: a ring while to do, filled with a check when done or skipped. Not interactive. */
function StepCircle({ done }: { done: boolean }) {
  return done ? (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      {/* The focus ring's blue: the primary fill is under 3:1 on a Dark card. */}
      <circle cx="8" cy="8" r="8" style={{ fill: 'var(--action-focus-ring)' }} />
      <path d="M4.75 8.25l2.25 2.25 4.25-4.5" style={{ stroke: 'var(--action-primary-fg)', strokeWidth: 1.5 }} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ) : (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <circle cx="8" cy="8" r="7.25" stroke="currentColor" style={{ strokeWidth: 1.25 }} />
    </svg>
  )
}

/** The progress as one segment per step: the first `done` filled in action/primary/bg, the rest bg/muted. */
function Segments({ done, total, className, ...props }: { done: number; total: number } & React.ComponentProps<'div'>) {
  return (
    <div data-slot="onboarding-checklist-progress" className={cn('flex w-full gap-1', className)} {...props}>
      {Array.from({ length: Math.max(total, 1) }, (_, i) => (
        <span
          key={i}
          className={cn(
            'h-1 min-w-0 flex-1 rounded-full transition-colors duration-(--duration-base) ease-(--ease-out)',
            i < done ? 'bg-action-primary-bg' : 'bg-bg-muted',
          )}
        />
      ))}
    </div>
  )
}

export function OnboardingChecklist({
  title,
  description,
  steps,
  onStepChange,
  active,
  defaultActive,
  onActiveChange,
  collapsed,
  defaultCollapsed = false,
  onCollapsedChange,
  onDismiss,
  finishDescription,
  variant = 'card',
  strategy = 'fixed',
  side = 'end',
  offset = 24,
  className,
  style,
  ref,
  ...props
}: OnboardingChecklistProps) {
  const satinLabels = useSatinLabels()
  const labels = React.useMemo(() => ({ ...onboardingChecklistLabels, ...satinLabels }), [satinLabels])
  const floating = variant === 'floating'
  const titleId = React.useId()
  const bodyId = React.useId()

  const doneCount = steps.filter(isFinished).length
  const total = steps.length
  const complete = total > 0 && doneCount === total
  const progressText = labels.onboardingChecklistProgress(doneCount, total)

  // The open step, controlled or not.
  const [activeState, setActiveState] = React.useState<string | null>(() =>
    defaultActive !== undefined ? defaultActive : (steps.find((s) => !isFinished(s))?.id ?? null),
  )
  const activeValue = active !== undefined ? active : activeState
  // Folded, controlled or not.
  const [collapsedState, setCollapsedState] = React.useState(defaultCollapsed)
  const isCollapsed = collapsed ?? collapsedState

  // The latest props for the effect that reacts to steps getting done.
  const latest = React.useRef({ active, onActiveChange, activeValue })
  latest.current = { active, onActiveChange, activeValue }
  const setActive = React.useCallback((id: string | null) => {
    if (latest.current.active === undefined) setActiveState(id)
    latest.current.onActiveChange?.(id)
  }, [])

  const rootRef = React.useRef<HTMLDivElement | null>(null)
  const toggleRef = React.useRef<HTMLButtonElement>(null)
  const pillRef = React.useRef<HTMLButtonElement>(null)
  const dismissRef = React.useRef<HTMLButtonElement>(null)
  const pendingFocus = React.useRef<'pill' | 'toggle' | null>(null)

  const setCollapsed = (next: boolean) => {
    if (floating) pendingFocus.current = next ? 'pill' : 'toggle'
    if (collapsed === undefined) setCollapsedState(next)
    onCollapsedChange?.(next)
  }
  // Floating, focus follows whichever of the panel and the pill is left showing.
  React.useEffect(() => {
    const target = pendingFocus.current
    if (!target) return
    pendingFocus.current = null
    ;(target === 'pill' ? pillRef : toggleRef).current?.focus()
  }, [isCollapsed])

  // One polite region; the counter key makes the same words read out again.
  const [message, setMessageState] = React.useState({ text: '', n: 0 })
  const setMessage = (text: string) => setMessageState((m) => ({ text, n: m.n + 1 }))
  // The check draws in only when the last step gets done here, not on a checklist that loads finished.
  const [celebrate, setCelebrate] = React.useState(false)

  // React to steps getting done (from "Mark as done", or the app finishing a step's action):
  // announce it, and if it was the open step, open the next one and move focus to its header.
  const before = React.useRef<Map<string, boolean> | null>(null)
  React.useEffect(() => {
    const was = before.current
    before.current = new Map(steps.map((s) => [s.id, isFinished(s)]))
    if (!was) return
    const newly = steps.filter((s) => isFinished(s) && was.get(s.id) === false)
    const undone = steps.some((s) => !isFinished(s) && was.get(s.id) === true)
    if (!newly.length && !undone) return
    const root = rootRef.current
    const focused = document.activeElement
    const focusHere = !!root && (!focused || focused === document.body || root.contains(focused))

    if (complete) {
      if (!newly.length) return
      setCelebrate(true)
      setMessage(`${labels.onboardingChecklistFinished}. ${progressText}.`)
      if (focusHere) (dismissRef.current ?? toggleRef.current)?.focus()
      return
    }
    setCelebrate(false)
    if (!newly.length) {
      setMessage(`${progressText}.`)
      return
    }
    const last = newly[newly.length - 1]
    setMessage(
      newly.length === 1
        ? (last.skipped ? labels.onboardingChecklistAnnounceSkipped : labels.onboardingChecklistAnnounceDone)(last.title, doneCount, total)
        : `${progressText}.`,
    )
    const open = latest.current.activeValue
    if (open == null || !newly.some((s) => s.id === open)) return
    const index = steps.findIndex((s) => s.id === open)
    const next = [...steps.slice(index + 1), ...steps.slice(0, index)].find((s) => !isFinished(s))
    if (!next) return
    setActive(next.id)
    if (focusHere && root) {
      const row = [...root.querySelectorAll<HTMLElement>('[data-step-id]')].find((el) => el.dataset.stepId === next.id)
      row?.querySelector<HTMLElement>('button[aria-expanded]')?.focus()
    }
    // Only a change in the steps starts this; the labels and counts are read as they are then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [steps])

  const [busy, setBusy] = React.useState<string | null>(null)
  const mounted = React.useRef(true)
  React.useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const run = (step: OnboardingStep) => {
    const result = step.action?.onClick?.()
    if (result && typeof (result as Promise<unknown>).then === 'function') {
      setBusy(step.id)
      ;(result as Promise<unknown>)
        .catch(() => {})
        .finally(() => {
          if (mounted.current) setBusy((b) => (b === step.id ? null : b))
        })
    }
  }

  const header = (
    <div className="flex items-start gap-2">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div id={titleId} className="text-base leading-5 font-medium text-text-default">
          {title}
        </div>
        {description != null && <p className="text-body text-text-muted">{description}</p>}
      </div>
      <div className="-my-1 -me-1.5 flex shrink-0 items-center">
        {onDismiss && (
          <DropdownMenu
            align="end"
            trigger={
              <Button variant="tertiary" iconOnly aria-label={labels.onboardingChecklistMore}>
                <MoreHoriz aria-hidden />
              </Button>
            }
          >
            <DropdownMenuItem label={labels.onboardingChecklistDismiss} onSelect={onDismiss} />
          </DropdownMenu>
        )}
        <Button
          ref={toggleRef}
          variant="tertiary"
          iconOnly
          aria-label={isCollapsed ? labels.onboardingChecklistExpand : labels.onboardingChecklistCollapse}
          aria-expanded={!isCollapsed}
          aria-controls={bodyId}
          onClick={() => setCollapsed(!isCollapsed)}
        >
          {/* Open: a dash, minimise. A folded card: a chevron down, to open it again. */}
          {isCollapsed ? <NavArrowDown aria-hidden /> : <Minus aria-hidden />}
        </Button>
      </div>
    </div>
  )

  const progressId = React.useId()
  const progress = (
    <div className="flex flex-col gap-2">
      <span id={progressId} className="text-sm leading-5 font-medium text-text-default">
        {progressText}
      </span>
      <Segments
        done={doneCount}
        total={total}
        role="progressbar"
        aria-labelledby={progressId}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={doneCount}
        aria-valuetext={progressText}
      />
    </div>
  )

  const list = (
    <Accordion
      type="single"
      collapsible
      value={activeValue ?? ''}
      onValueChange={(v: string) => setActive(v || null)}
    >
      {steps.map((step, i) => {
        const finished = isFinished(step)
        return (
          <AccordionItem
            key={step.id}
            value={step.id}
            data-step-id={step.id}
            data-done={finished || undefined}
            className="border-b-0"
            icon={<StepCircle done={finished} />}
            title={
              <span className={cn('flex min-w-0 items-center gap-2', finished && 'text-text-muted')}>
                {/* A done step is struck through; a skipped one says so instead. The sr-only "done" says it too. */}
                <span className={cn('truncate', step.done && !step.skipped && 'line-through')}>{step.title}</span>
                {step.skipped ? (
                  <span className="shrink-0 text-sm font-normal">{labels.onboardingChecklistStepSkipped}</span>
                ) : finished ? (
                  <span className="sr-only">, {labels.onboardingChecklistStepDone}</span>
                ) : step.optional ? (
                  <Badge size="sm">{labels.onboardingChecklistOptional}</Badge>
                ) : null}
              </span>
            }
          >
            {step.description != null && <p>{step.description}</p>}
            <div className={cn('flex flex-wrap items-center gap-2', step.description != null && 'mt-3')}>
              {step.action && !finished && (
                step.action.href ? (
                  <Button asChild>
                    <a href={step.action.href} onClick={() => run(step)}>
                      {step.action.label}
                    </a>
                  </Button>
                ) : (
                  <Button loading={busy === step.id} onClick={() => run(step)}>
                    {step.action.label}
                  </Button>
                )
              )}
              {finished ? (
                <Button variant="tertiary" onClick={() => onStepChange?.(step.id, false, { skipped: false })}>
                  {labels.onboardingChecklistMarkUndone}
                </Button>
              ) : (
                <Button
                  variant="tertiary"
                  aria-disabled={busy === step.id || undefined}
                  onClick={() => onStepChange?.(step.id, true, { skipped: !!step.optional })}
                >
                  {step.optional ? labels.onboardingChecklistSkip : labels.onboardingChecklistMarkDone}
                </Button>
              )}
            </div>
          </AccordionItem>
        )
      })}
    </Accordion>
  )

  const finish = (
    <div className="flex items-center gap-3 pt-1">
      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-action-focus-ring">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path
            d="M3.5 8.5l3 3 6-6.5"
            pathLength={1}
            className={cn(celebrate && 'satin-onboarding-checklist-check')}
            style={{ stroke: 'var(--action-primary-fg)', strokeWidth: 1.5 }}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-base leading-5 font-medium text-text-default">{labels.onboardingChecklistFinished}</p>
        <p className="text-body text-text-muted">{finishDescription ?? labels.onboardingChecklistFinishedDescription}</p>
      </div>
      {onDismiss && (
        <Button ref={dismissRef} variant="secondary" onClick={onDismiss}>
          {labels.onboardingChecklistFinishedDismiss}
        </Button>
      )}
    </div>
  )

  // The steps fold into the finish state: two CSS expanders, one closing as the other opens.
  // The steps' expander reaches 8px past the text on each side, so the headers' icons line up
  // with the title above while their hover fill bleeds out; the bleed is on the expander, not the
  // list, so its clip (2px past it) still holds a header's whole 2px focus ring.
  const content = (
    <>
      <div className="satin-expand -mx-2" data-state={complete ? 'closed' : 'open'}>
        <div>
          <div>{list}</div>
        </div>
      </div>
      <div className="satin-expand" data-state={complete ? 'open' : 'closed'}>
        <div>
          <div>{finish}</div>
        </div>
      </div>
    </>
  )

  const status = (
    <span role="status" className="sr-only">
      <span key={message.n}>{message.text}</span>
    </span>
  )

  const setRoot = (node: HTMLDivElement | null) => {
    rootRef.current = node
    if (typeof ref === 'function') ref(node)
    else if (ref) ref.current = node
  }

  if (!floating) {
    return (
      <Card
        ref={setRoot}
        data-slot="onboarding-checklist"
        data-variant="card"
        data-state={isCollapsed ? 'collapsed' : 'open'}
        data-complete={complete || undefined}
        role="region"
        aria-labelledby={titleId}
        className={className}
        style={style}
        {...props}
      >
        {header}
        {/* With the Progress, so the Card's gap doesn't stand under a folded list. */}
        <div>
          {progress}
          {/* Reaches 8px out and pads back, so its clip holds the step headers' bleed and focus ring. */}
          <div id={bodyId} className="satin-expand -mx-2" data-state={isCollapsed ? 'closed' : 'open'}>
            <div>
              <div className="px-2 pt-3">{content}</div>
            </div>
          </div>
        </div>
        {status}
      </Card>
    )
  }

  return (
    <div
      ref={setRoot}
      data-slot="onboarding-checklist"
      data-variant="floating"
      data-state={isCollapsed ? 'collapsed' : 'open'}
      data-complete={complete || undefined}
      role="region"
      aria-labelledby={titleId}
      className={cn('pointer-events-none z-30 flex max-w-[calc(100%-32px)] flex-col', side === 'end' ? 'items-end' : 'items-start', className)}
      style={{
        position: strategy,
        bottom: offset,
        [side === 'end' ? 'insetInlineEnd' : 'insetInlineStart']: 24,
        maxHeight: `calc(100% - ${offset + 24}px)`,
        ...style,
      }}
      {...props}
    >
      <Card
        id={bodyId}
        data-state={isCollapsed ? 'closed' : 'open'}
        aria-hidden={isCollapsed || undefined}
        inert={isCollapsed || undefined}
        className="satin-onboarding-checklist-face pointer-events-auto min-h-0 w-[364px] [box-shadow:0_4px_6px_-4px_var(--effect-shadow-float-contact),0_10px_15px_-3px_var(--effect-shadow-float-contact),0_2px_20px_0_var(--effect-shadow-float)]"
      >
        {header}
        {progress}
        {/* The steps scroll when the panel meets its max height. The box reaches across the card's
            16px side padding and 4px into the space above and below, and pads back by as much, so
            the rows stay where they were and their 2px focus ring keeps clear of its edges. A header
            Tab scrolls into view stops 8px inside the box (scroll padding), so its ring shows whole. */}
        <div className="-mx-4 -my-1 min-h-0 overflow-y-auto px-4 pt-2 pb-1" style={{ scrollPaddingBlock: 8 }}>
          {content}
        </div>
      </Card>
      <Button
        ref={pillRef}
        variant="secondary"
        size="lg"
        shape="rounded"
        data-state={isCollapsed ? 'open' : 'closed'}
        aria-hidden={!isCollapsed || undefined}
        inert={!isCollapsed || undefined}
        aria-expanded={false}
        aria-controls={bodyId}
        onClick={() => setCollapsed(false)}
        className={cn('satin-onboarding-checklist-face pointer-events-auto absolute bottom-0 max-w-full', side === 'end' ? 'end-0' : 'start-0')}
      >
        <span className="min-w-0 truncate">{title}</span>
        <Segments aria-hidden done={doneCount} total={total} className="w-12 gap-0.5" />
        <span className="text-text-muted tabular-nums">{labels.onboardingChecklistCount(doneCount, total)}</span>
      </Button>
      {status}
    </div>
  )
}
