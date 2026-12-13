import * as React from 'react'
import { OnboardingChecklist, type OnboardingStep } from '@uisatin/pro/onboarding-checklist'
import { Button } from '@uisatin/ui/button'
import { cn } from '@uisatin/ui/lib/utils'
import { Refresh } from 'iconoir-react'
import { Showcase, combos, comboId, type ShowcaseControl, type ShowcaseOption } from '../components/Showcase'

// ---- Acme, a workspace made a minute ago: five steps to the point where it is useful, the first
// already done (signing up made a project). Each action "runs" for a moment (a Spinner on its
// button) and then the step is done, so the next one opens. The card sits on the home page; the
// floating one stands in the corner of the pretend app window and folds into a pill. Reset puts
// everything back, a dismissed checklist included.

type StepSpec = Omit<OnboardingStep, 'action'> & { actionLabel: string }

const SPECS: StepSpec[] = [
  {
    id: 'project',
    title: 'Create your first project',
    description: 'Projects hold your boards, docs and files. Start with one for the work in front of you.',
    actionLabel: 'New project',
    done: true,
  },
  {
    id: 'invite',
    title: 'Invite your team',
    description: 'Acme works best with the people you work with. They join as members; you can change roles later.',
    actionLabel: 'Invite people',
  },
  {
    id: 'slack',
    title: 'Connect Slack',
    description: 'Get mentions, approvals and a daily summary in the channels you choose.',
    actionLabel: 'Connect Slack',
  },
  {
    id: 'import',
    title: 'Import data',
    description: 'Bring projects over from Asana, Trello or a CSV file. You can do this any time.',
    actionLabel: 'Import',
    optional: true,
  },
  {
    id: 'notifications',
    title: 'Set up notifications',
    description: 'Pick what reaches you by email and on your phone, so nothing important waits.',
    actionLabel: 'Choose notifications',
  },
]

export const controls: ShowcaseControl[] = [
  {
    id: 'variant',
    label: 'Variant',
    items: [
      { value: 'card', label: 'Card' },
      { value: 'floating', label: 'Floating' },
    ],
  },
]

const code = (variant: string) => `import { OnboardingChecklist, type OnboardingStep } from '@uisatin/pro/onboarding-checklist'

export function GettingStarted({ workspace }: { workspace: Workspace }) {
  // The app owns the steps: done comes from the server, so it survives a reload.
  const steps: OnboardingStep[] = [
    { id: 'project', title: 'Create your first project', description: '…', done: workspace.projects > 0,
      action: { label: 'New project', onClick: () => openNewProject() } },
    // An action may return a promise: its button shows a Spinner until it settles.
    { id: 'invite', title: 'Invite your team', description: '…', done: workspace.members > 1,
      action: { label: 'Invite people', onClick: () => invite.open() } },
    { id: 'slack', title: 'Connect Slack', description: '…', done: workspace.slack,
      action: { label: 'Connect Slack', href: '/settings/integrations/slack' } },
    // Optional: "Skip" instead of "Mark as done".
    { id: 'import', title: 'Import data', optional: true, done: workspace.imported, skipped: workspace.importSkipped },
    { id: 'notifications', title: 'Set up notifications', done: workspace.notificationsSet },
  ]

  return (
    <OnboardingChecklist
      title="Get started with Acme"
      description="A few steps to get your workspace ready."
      steps={steps}
      onStepChange={(id, done, { skipped }) => onboarding.update(id, { done, skipped })}
      onDismiss={() => onboarding.dismiss()}
      finishDescription="Acme is ready for your team."${
        variant === 'floating'
          ? `
      variant="floating"
      // Next to a ChatWidget's launcher, stand above it: offset={68}`
          : ''
      }
    />
  )
}`

export const options: ShowcaseOption[] = combos(controls).map((v) => ({
  id: comboId(controls, v),
  label: v.variant === 'floating' ? 'Floating' : 'Card',
  code: code(v.variant),
}))

const initialSteps = () => SPECS.map(({ actionLabel: _, ...step }) => step)

function Preview({ v }: { v: Record<string, string> }) {
  const [steps, setSteps] = React.useState<OnboardingStep[]>(initialSteps)
  const [dismissed, setDismissed] = React.useState(false)
  // A new key starts the checklist over: its open step and its fold come back too.
  const [run, setRun] = React.useState(0)
  const timers = React.useRef<number[]>([])
  React.useEffect(() => () => timers.current.forEach(clearTimeout), [])
  // Dismissing removes the checklist and the focus in it: Reset, which brings it back, takes it.
  const resetRef = React.useRef<HTMLButtonElement>(null)
  React.useEffect(() => {
    if (dismissed) resetRef.current?.focus()
  }, [dismissed])

  const setStep = (id: string, patch: Partial<OnboardingStep>) => setSteps((all) => all.map((s) => (s.id === id ? { ...s, ...patch } : s)))
  const reset = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    setSteps(initialSteps())
    setDismissed(false)
    setRun((r) => r + 1)
  }

  // Each action "works" for a moment, then the step is done.
  const withActions = steps.map((step) => ({
    ...step,
    action: {
      label: SPECS.find((s) => s.id === step.id)!.actionLabel,
      onClick: () =>
        new Promise<void>((resolve) => {
          timers.current.push(
            window.setTimeout(() => {
              setStep(step.id, { done: true, skipped: false })
              resolve()
            }, 1100),
          )
        }),
    },
  }))

  const floating = v.variant === 'floating'
  const checklist = dismissed ? null : (
    <OnboardingChecklist
      key={run}
      title="Get started with Acme"
      description="A few steps to get your workspace ready."
      steps={withActions}
      onStepChange={(id, done, { skipped }) => setStep(id, { done, skipped })}
      onDismiss={() => setDismissed(true)}
      finishDescription="Acme is ready for your team."
      variant={floating ? 'floating' : 'card'}
      strategy="absolute"
      // Floating, it stays clear of the 48px app bar (24px under it); past that its steps scroll.
      style={floating ? { maxHeight: 'calc(100% - 96px)' } : undefined}
      className={floating ? undefined : 'w-full'}
    />
  )

  return (
    // The card variant sizes the box; the floating one needs room for its panel over the page.
    <div className={cn('relative w-full overflow-clip rounded-xl border border-border-subtle bg-bg-canvas', floating && 'min-h-[560px]')}>
      <div className="flex h-12 items-center gap-1.5 border-b border-border-subtle px-5 text-sm">
        <span className="text-text-muted">Acme</span>
        <span aria-hidden className="text-text-subtle">
          /
        </span>
        <span className="font-medium text-text-default">Home</span>
        <Button ref={resetRef} variant="tertiary" size="xs" className="ms-auto" onClick={reset}>
          <Refresh aria-hidden />
          Reset demo
        </Button>
      </div>
      <div className="flex flex-col gap-5 px-5 pt-5 pb-5">
        <div className="flex flex-col gap-1">
          <p className="text-xl font-semibold text-text-default">Welcome to Acme, Maya</p>
          <p className="text-body text-text-muted">
            {dismissed ? 'The checklist is dismissed. Reset the demo to bring it back.' : 'Your workspace is new. Here is what to do first.'}
          </p>
        </div>
        <div className="flex items-start gap-4">
          {!floating && <div className="w-full max-w-[400px] min-w-0">{checklist}</div>}
          <div className="hidden min-w-0 flex-1 flex-col gap-3 sm:flex">
            <Placeholder title="Recent projects" line="Projects you open will show here." />
            <Placeholder title="Activity" line="When your team joins, what they change shows here." />
            {floating && <Placeholder title="Your tasks" line="Nothing assigned to you yet." />}
          </div>
        </div>
      </div>
      {floating && checklist}
    </div>
  )
}

function Placeholder({ title, line }: { title: string; line: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-border-subtle p-4">
      <p className="text-sm font-medium text-text-default">{title}</p>
      <p className="text-sm text-text-muted">{line}</p>
    </div>
  )
}

export default function OnboardingChecklistDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return (
    <Showcase
      name="Onboarding checklist"
      options={options}
      codeHtml={codeHtml}
      controls={controls}
      align="top"
      render={(id, v) => <Preview key={id} v={v} />}
    />
  )
}
