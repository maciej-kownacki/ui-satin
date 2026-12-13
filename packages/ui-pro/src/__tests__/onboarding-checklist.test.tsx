import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, screen, within } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { OnboardingChecklist, type OnboardingChecklistProps, type OnboardingStep } from '../components/onboarding-checklist'

const STEPS: OnboardingStep[] = [
  { id: 'project', title: 'Create your first project', description: 'A project holds your work.', done: true },
  { id: 'invite', title: 'Invite your team', description: 'Bring in the people you work with.', action: { label: 'Invite people' } },
  { id: 'slack', title: 'Connect Slack', description: 'Get updates in your channels.' },
  { id: 'import', title: 'Import data', description: 'Bring over what you have.', optional: true },
]

/** The app's side: it owns the steps and passes them back. */
function Harness({ initial = STEPS, ...props }: Partial<OnboardingChecklistProps> & { initial?: OnboardingStep[] }) {
  const [steps, setSteps] = React.useState(initial)
  return (
    <OnboardingChecklist
      title="Set up Acme"
      description="A few steps to get your workspace ready."
      steps={steps}
      onStepChange={(id, done, { skipped }) => setSteps((s) => s.map((x) => (x.id === id ? { ...x, done, skipped } : x)))}
      onDismiss={() => {}}
      {...props}
    />
  )
}

const trigger = (name: RegExp) => screen.getByRole('button', { name })
const status = () => screen.getByRole('status').textContent

describe('OnboardingChecklist', () => {
  it('is a region named by its title, counts what is done and opens the first step not done', () => {
    renderWithSatin(<Harness />)
    const region = screen.getByRole('region', { name: 'Set up Acme' })
    expect(within(region).getByText('1 of 4 completed')).toBeTruthy()
    const bar = within(region).getByRole('progressbar', { name: '1 of 4 completed' })
    expect(bar.getAttribute('aria-valuenow')).toBe('1')
    expect(bar.getAttribute('aria-valuemax')).toBe('4')
    // One segment per step, the first `done` of them filled; no rules between the steps.
    const segments = [...bar.children]
    expect(segments.length).toBe(4)
    expect(segments.map((el) => el.className.includes('bg-action-primary-bg'))).toEqual([true, false, false, false])
    expect(region.querySelectorAll('[data-slot="accordion-item"].border-b-0').length).toBe(4)
    expect(trigger(/^Invite your team/).getAttribute('aria-expanded')).toBe('true')
    expect(trigger(/^Create your first project/).getAttribute('aria-expanded')).toBe('false')
    // A done step says so to screen readers; the circle itself isn't a control.
    expect(trigger(/^Create your first project, done/)).toBeTruthy()
    // A done title is struck through and muted; one to do isn't.
    expect(screen.getByText('Create your first project').className).toContain('line-through')
    expect(screen.getByText('Create your first project').closest('.text-text-muted')).toBeTruthy()
    expect(screen.getByText('Invite your team').className).not.toContain('line-through')
    expect(screen.getByText('Optional')).toBeTruthy()
  })

  it('marks a step done: counts it, announces it, opens the next one and focuses its header', async () => {
    const { user } = renderWithSatin(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Mark as done' }))
    expect(screen.getByText('2 of 4 completed')).toBeTruthy()
    expect(status()).toBe('Invite your team done. 2 of 4 completed.')
    const next = trigger(/^Connect Slack/)
    expect(next.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement).toBe(next)
  })

  it('auto-advances when the app finishes a step through its action, after the spinner', async () => {
    let finish = () => {}
    function App() {
      const [steps, setSteps] = React.useState(STEPS)
      const withAction = steps.map((s) =>
        s.id === 'invite'
          ? {
              ...s,
              action: {
                label: 'Invite people',
                onClick: () =>
                  new Promise<void>((resolve) => {
                    finish = () => {
                      setSteps((all) => all.map((x) => (x.id === 'invite' ? { ...x, done: true } : x)))
                      resolve()
                    }
                  }),
              },
            }
          : s,
      )
      return <OnboardingChecklist title="Set up Acme" steps={withAction} />
    }
    const { user } = renderWithSatin(<App />)
    const action = screen.getByRole('button', { name: 'Invite people' })
    await user.click(action)
    expect(action.getAttribute('aria-busy')).toBe('true')
    await act(async () => finish())
    expect(trigger(/^Connect Slack/).getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement).toBe(trigger(/^Connect Slack/))
    expect(status()).toBe('Invite your team done. 2 of 4 completed.')
  })

  it('Skip calls onStepChange with skipped', async () => {
    const onStepChange = vi.fn()
    const { user } = renderWithSatin(<Harness defaultActive="import" onStepChange={onStepChange} />)
    await user.click(screen.getByRole('button', { name: 'Skip' }))
    expect(onStepChange).toHaveBeenCalledWith('import', true, { skipped: true })
  })

  it('shows a skipped step as skipped and counts it', async () => {
    const { user } = renderWithSatin(<Harness defaultActive="import" />)
    await user.click(screen.getByRole('button', { name: 'Skip' }))
    expect(status()).toBe('Import data skipped. 2 of 4 completed.')
    expect(trigger(/^Import data/).textContent).toContain('Skipped')
    // Skipped says so in words, so it isn't struck through.
    expect(screen.getByText('Import data').className).not.toContain('line-through')
    // The next step not done, wrapping round to the top.
    expect(trigger(/^Invite your team/).getAttribute('aria-expanded')).toBe('true')
    await user.click(trigger(/^Create your first project/))
    await user.click(screen.getByRole('button', { name: 'Mark as not done' }))
    expect(screen.getByText('1 of 4 completed')).toBeTruthy()
    expect(status()).toBe('1 of 4 completed.')
  })

  it('collapses and expands the steps (card)', async () => {
    const onCollapsedChange = vi.fn()
    const { user } = renderWithSatin(<Harness onCollapsedChange={onCollapsedChange} />)
    const toggle = screen.getByRole('button', { name: 'Collapse checklist' })
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    // A dash minimises; folded, a chevron opens it again.
    const icon = () => toggle.querySelector('svg')!.outerHTML
    const dash = icon()
    await user.click(toggle)
    expect(onCollapsedChange).toHaveBeenCalledWith(true)
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(toggle.getAttribute('aria-label')).toBe('Expand checklist')
    expect(icon()).not.toBe(dash)
    const body = document.getElementById(toggle.getAttribute('aria-controls')!)!
    expect(body.dataset.state).toBe('closed')
    // The folded list shares a box with the Progress, so the Card's gap doesn't stand under it.
    expect(body.parentElement?.querySelector('[role=progressbar]')).toBeTruthy()
    expect(body.parentElement?.parentElement?.dataset.slot).toBe('card-body')
    expect(document.activeElement).toBe(toggle)
  })

  it('reads the same progress again in a new node', async () => {
    const { user } = renderWithSatin(<Harness />)
    await user.click(trigger(/^Create your first project/))
    await user.click(screen.getByRole('button', { name: 'Mark as not done' }))
    expect(status()).toBe('0 of 4 completed.')
    const first = screen.getByRole('status').firstElementChild
    await user.click(screen.getByRole('button', { name: 'Mark as done' }))
    await user.click(trigger(/^Create your first project/))
    await user.click(screen.getByRole('button', { name: 'Mark as not done' }))
    expect(status()).toBe('0 of 4 completed.')
    expect(screen.getByRole('status').firstElementChild).not.toBe(first)
    expect(screen.getAllByRole('status')).toHaveLength(1)
  })

  it('draws a done circle in the focus ring\'s blue (3:1 on a Dark card)', () => {
    renderWithSatin(<Harness />)
    const circle = trigger(/^Create your first project/).querySelector('circle')
    expect(circle?.style.fill).toBe('var(--action-focus-ring)')
  })

  it('floating: collapses to a pill and back, focus following', async () => {
    const { user } = renderWithSatin(<Harness variant="floating" />)
    const region = screen.getByRole('region', { name: 'Set up Acme' })
    expect(region.dataset.variant).toBe('floating')
    await user.click(screen.getByRole('button', { name: 'Collapse checklist' }))
    const pill = screen.getByRole('button', { name: /Set up Acme\s*1 of 4/ })
    expect(pill.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(pill)
    expect(region.querySelector('[data-slot="card"]')?.getAttribute('aria-hidden')).toBe('true')
    await user.click(pill)
    const toggle = screen.getByRole('button', { name: 'Collapse checklist' })
    expect(document.activeElement).toBe(toggle)
    expect(pill.getAttribute('aria-hidden')).toBe('true')
  })

  it('floating: never rises within 24px of the top; the app can keep it under its header', () => {
    const { unmount } = renderWithSatin(<Harness variant="floating" offset={40} />)
    expect(screen.getByRole('region', { name: 'Set up Acme' }).style.maxHeight).toBe('calc(100% - 64px)')
    unmount()
    renderWithSatin(<Harness variant="floating" style={{ maxHeight: 'calc(100% - 96px)' }} />)
    expect(screen.getByRole('region', { name: 'Set up Acme' }).style.maxHeight).toBe('calc(100% - 96px)')
  })

  it('dismisses from the ⋯ menu', async () => {
    const onDismiss = vi.fn()
    const { user } = renderWithSatin(<Harness onDismiss={onDismiss} />)
    await user.click(screen.getByRole('button', { name: 'Checklist options' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Dismiss checklist' }))
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it('folds into the finish state when the last step is done, focusing Dismiss', async () => {
    const onDismiss = vi.fn()
    const steps = STEPS.map((s) => (s.id === 'slack' ? s : { ...s, done: true }))
    const { user } = renderWithSatin(<Harness initial={steps} onDismiss={onDismiss} finishDescription="Acme is ready for your team." />)
    const region = screen.getByRole('region', { name: 'Set up Acme' })
    await user.click(screen.getByRole('button', { name: 'Mark as done' }))
    expect(region.dataset.complete).toBe('true')
    expect(status()).toBe('You’re all set. 4 of 4 completed.')
    expect(screen.getByText('Acme is ready for your team.')).toBeTruthy()
    const dismiss = screen.getByRole('button', { name: 'Dismiss' })
    expect(document.activeElement).toBe(dismiss)
    expect(region.querySelector('path.satin-onboarding-checklist-check')).toBeTruthy()
    await user.click(dismiss)
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it('a checklist that loads finished shows the finish state without drawing the check', () => {
    renderWithSatin(<Harness initial={STEPS.map((s) => ({ ...s, done: true }))} />)
    expect(screen.getByText('You’re all set')).toBeTruthy()
    expect(document.querySelector('.satin-onboarding-checklist-check')).toBeNull()
  })

  it('works controlled: active and collapsed follow the props', async () => {
    const onActiveChange = vi.fn()
    const onCollapsedChange = vi.fn()
    const { user, rerender } = renderWithSatin(
      <OnboardingChecklist title="Set up Acme" steps={STEPS} active="slack" onActiveChange={onActiveChange} collapsed={false} onCollapsedChange={onCollapsedChange} />,
    )
    expect(trigger(/^Connect Slack/).getAttribute('aria-expanded')).toBe('true')
    await user.click(trigger(/^Invite your team/))
    expect(onActiveChange).toHaveBeenCalledWith('invite')
    // Held by the prop.
    expect(trigger(/^Connect Slack/).getAttribute('aria-expanded')).toBe('true')
    await user.click(screen.getByRole('button', { name: 'Collapse checklist' }))
    expect(onCollapsedChange).toHaveBeenCalledWith(true)
    expect(screen.getByRole('button', { name: 'Collapse checklist' }).getAttribute('aria-expanded')).toBe('true')
    rerender(<OnboardingChecklist title="Set up Acme" steps={STEPS} active={null} collapsed />)
    expect(trigger(/^Connect Slack/).getAttribute('aria-expanded')).toBe('false')
    expect(screen.getByRole('button', { name: 'Expand checklist' }).getAttribute('aria-expanded')).toBe('false')
  })

  it('takes its words from labels', () => {
    renderWithSatin(<Harness />, {
      labels: { onboardingChecklistProgress: (d: number, t: number) => `Ukończono ${d} z ${t}`, onboardingChecklistMarkDone: 'Oznacz jako zrobione' },
    })
    expect(screen.getByText('Ukończono 1 z 4')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Oznacz jako zrobione' })).toBeTruthy()
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    renderWithSatin(
      <>
        <Harness />
        <Harness title="All done" initial={STEPS.map((x) => ({ ...x, id: `d-${x.id}`, title: `${x.title} (done)`, done: true }))} />
        <Harness title="Folded" variant="floating" defaultCollapsed initial={STEPS.map((x) => ({ ...x, id: `c-${x.id}`, title: `${x.title} (folded)` }))} />
        <Harness title="Get started" variant="floating" initial={STEPS.map((x) => ({ ...x, id: `f-${x.id}`, title: `${x.title} (floating)` }))} />
      </>,
      { theme },
    )
    await expectNoAxeViolations()
  })
})
