/* Type test, never run: Spotlight tour's steps (selector, ref and function targets), controlled and uncontrolled open and step, its callbacks, labels and ref. */
import * as React from 'react'
import { SatinLabels } from '@uisatin/ui/labels'
import {
  SpotlightTour,
  type SpotlightTourProps,
  type SpotlightTourStep,
  type SpotlightTourTarget,
} from '../components/spotlight-tour'

const button = React.createRef<HTMLButtonElement>()
const panel = React.createRef<HTMLDivElement>()
const steps: SpotlightTourStep[] = [
  { id: 'nav', target: '#nav', title: 'Projects', body: 'Every project.', placement: 'right' },
  { id: 'new', target: button, title: 'New project', body: 'Start one.', interactive: true },
  { id: 'help', target: () => document.querySelector('[data-help]'), title: <b>Help</b>, body: 'Ask anything.' },
]

export function Uncontrolled() {
  return (
    <SpotlightTour
      ref={panel}
      steps={steps}
      defaultOpen
      defaultStep={1}
      padding={6}
      radius={12}
      container={document.getElementById('box')}
      onFinish={() => {}}
      onSkip={() => {}}
      className="w-[360px]"
    />
  )
}

export function Controlled() {
  const [open, setOpen] = React.useState(false)
  const [step, setStep] = React.useState(0)
  return <SpotlightTour steps={steps} open={open} onOpenChange={setOpen} step={step} onStepChange={setStep} />
}

export function Translated() {
  return (
    <SatinLabels labels={{ stepOf: (step: number, count: number) => `Krok ${step} z ${count}`, skip: 'Pomiń' }}>
      <SpotlightTour steps={steps} />
    </SatinLabels>
  )
}

export const target: SpotlightTourTarget = '#nav'

// @ts-expect-error steps are required
export const missingSteps = <SpotlightTour />

// @ts-expect-error a step needs a target
export const noTarget: SpotlightTourStep = { id: 'x', title: 'X', body: 'Y' }

// @ts-expect-error placement is a side
export const badPlacement: SpotlightTourStep = { id: 'x', target: '#x', title: 'X', body: 'Y', placement: 'center' }

// @ts-expect-error step is a number
export const badStep: SpotlightTourProps['step'] = 'filters'
