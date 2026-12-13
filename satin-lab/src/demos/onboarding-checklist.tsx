import * as React from 'react'
import { OnboardingChecklist, type OnboardingStep } from '@uisatin/pro/onboarding-checklist'
import { Button } from '@uisatin/ui/button'
import { Refresh } from 'iconoir-react'
import { Showcase, type ShowcaseOption } from '../components/Showcase'

// ---- Acme, a workspace made a minute ago: five steps to the point where it is useful, the first
// already done (signing up made a project). Each action "runs" for a moment (a Spinner on its
// button) and then the step is done, so the next one opens. Only the checklist, open; a dismissed
// one leaves a Reset in its place, which puts everything back.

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

const code = `import { OnboardingChecklist, type OnboardingStep } from '@uisatin/pro/onboarding-checklist'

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
      finishDescription="Acme is ready for your team."
    />
  )
}`

export const options: ShowcaseOption[] = [{ id: 'card', label: 'Card', code }]

const initialSteps = () => SPECS.map(({ actionLabel: _, ...step }) => step)

function Preview() {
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

  if (dismissed)
    return (
      <div className="flex w-[400px] max-w-full flex-col items-center gap-3 py-8 text-center">
        <p className="text-sm text-text-muted">The checklist is dismissed.</p>
        <Button ref={resetRef} variant="secondary" onClick={reset}>
          <Refresh aria-hidden />
          Reset demo
        </Button>
      </div>
    )
  return (
    <OnboardingChecklist
      key={run}
      title="Get started with Acme"
      description="A few steps to get your workspace ready."
      steps={withActions}
      onStepChange={(id, done, { skipped }) => setStep(id, { done, skipped })}
      onDismiss={() => setDismissed(true)}
      finishDescription="Acme is ready for your team."
      className="w-[400px] max-w-full"
    />
  )
}

export default function OnboardingChecklistDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return (
    <Showcase
      name="Onboarding checklist"
      options={options}
      codeHtml={codeHtml}
      // Top-anchored: opening a step grows the card downward, its header stays put.
      align="top"
      render={() => <Preview />}
    />
  )
}
