/* Type test, never run: Onboarding checklist's props, controlled and uncontrolled, both variants, onStepChange's details, its labels and its ref. */
import * as React from 'react'
import { SatinLabels } from '@uisatin/ui/labels'
import {
  OnboardingChecklist,
  onboardingChecklistLabels,
  type OnboardingChecklistProps,
  type OnboardingStep,
  type OnboardingStepChangeDetails,
} from '../components/onboarding-checklist'

const steps: OnboardingStep[] = [
  { id: 'project', title: 'Create your first project', done: true },
  { id: 'invite', title: 'Invite your team', description: <>Bring in <b>your team</b>.</>, action: { label: 'Invite', onClick: () => Promise.resolve() } },
  { id: 'docs', title: 'Read the guide', action: { label: 'Open the guide', href: '/guide' } },
  { id: 'import', title: 'Import data', optional: true, skipped: true },
]
const ref = React.createRef<HTMLDivElement>()

export function Uncontrolled() {
  return (
    <OnboardingChecklist
      ref={ref}
      title="Set up Acme"
      description="A few steps"
      steps={steps}
      defaultActive="invite"
      defaultCollapsed
      onStepChange={(id: string, done: boolean, details: OnboardingStepChangeDetails) => [id, done, details.skipped]}
      onDismiss={() => {}}
      finishDescription="Acme is ready."
      className="w-full"
    />
  )
}

export function Controlled() {
  const [active, setActive] = React.useState<string | null>(null)
  const [collapsed, setCollapsed] = React.useState(false)
  return (
    <OnboardingChecklist
      title="Set up Acme"
      steps={steps}
      active={active}
      onActiveChange={setActive}
      collapsed={collapsed}
      onCollapsedChange={setCollapsed}
      variant="floating"
      strategy="absolute"
      side="start"
      offset={68}
    />
  )
}

export function Labels() {
  return (
    <SatinLabels labels={{ onboardingChecklistProgress: (done, total) => `${done} z ${total}`, onboardingChecklistSkip: 'Pomiń' }}>
      <OnboardingChecklist title="Start" steps={steps} />
    </SatinLabels>
  )
}

const defaults: string = onboardingChecklistLabels.onboardingChecklistFinished
void defaults

// @ts-expect-error: steps are required
export const NoSteps = <OnboardingChecklist title="Start" />
// @ts-expect-error: no such variant
export const BadVariant: OnboardingChecklistProps = { title: 'Start', steps, variant: 'sheet' }
