import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import type { FloatingProps } from '@uisatin/ui/floating'
import { SpotlightTour, type SpotlightTourProps, type SpotlightTourStep } from '../components/spotlight-tour'

// Floating as is, with the props it gets on each render kept, to check what the coachmark is
// anchored to.
const floating = vi.hoisted(() => ({ props: [] as FloatingProps[] }))
vi.mock('@uisatin/ui/floating', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@uisatin/ui/floating')>()
  const { createElement } = await import('react')
  return {
    ...mod,
    Floating: (props: FloatingProps) => {
      floating.props.push(props)
      return createElement(mod.Floating, props)
    },
  }
})
const lastFloating = () => floating.props[floating.props.length - 1]

/** A DOMRect-like box. */
const box = (left: number, top: number, width: number, height: number) =>
  ({ x: left, y: top, left, top, width, height, right: left + width, bottom: top + height, toJSON: () => ({}) }) as DOMRect

const STEPS: SpotlightTourStep[] = [
  { id: 'projects', target: '#projects', title: 'Projects', body: 'Every project you can open.' },
  { id: 'filters', target: '#filters', title: 'Filters', body: 'Narrow the list down.' },
  { id: 'new', target: '#new', title: 'New project', body: 'Start one from a template.', placement: 'left' },
]

function Workspace({ tour, start = true }: { tour?: Partial<SpotlightTourProps>; start?: boolean }) {
  const [open, setOpen] = React.useState(false)
  return (
    <div>
      {start && <button onClick={() => setOpen(true)}>Start tour</button>}
      <nav id="projects">
        <a href="#a">Alpha</a>
      </nav>
      <div id="filters">
        <button>Active</button>
      </div>
      <button id="new">New project</button>
      <SpotlightTour steps={STEPS} open={open} onOpenChange={setOpen} {...tour} />
    </div>
  )
}

const dialog = () => screen.getByRole('dialog')
const start = async (user: ReturnType<typeof renderWithSatin>['user']) => {
  await user.click(screen.getByRole('button', { name: 'Start tour' }))
  await act(async () => {})
}

afterEach(() => vi.restoreAllMocks())

describe('SpotlightTour', () => {
  it('names each step by its title and place, and steps with Next and Previous', async () => {
    const onStepChange = vi.fn()
    const { user } = renderWithSatin(<Workspace tour={{ onStepChange }} />)
    expect(screen.queryByRole('dialog')).toBeNull()
    await start(user)
    expect(screen.getByRole('dialog', { name: 'Projects, Step 1 of 3' })).toBeTruthy()
    expect(dialog().getAttribute('aria-describedby')).toBeTruthy()
    expect(screen.getByText('Every project you can open.')).toBeTruthy()
    const marks = [...dialog().querySelectorAll('[data-slot="spotlight-tour-steps"] > span')].map((m) => m.getAttribute('data-state'))
    expect(marks).toEqual(['current', 'upcoming', 'upcoming'])
    expect(dialog().querySelector('[data-slot="spotlight-tour-steps"]')!.getAttribute('aria-hidden')).toBe('true')
    expect(screen.queryByText('1 of 3')).toBeNull()
    // No Previous on the first step.
    expect(screen.queryByRole('button', { name: 'Previous' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(onStepChange).toHaveBeenLastCalledWith(1)
    expect(screen.getByRole('dialog', { name: 'Filters, Step 2 of 3' })).toBeTruthy()
    expect([...dialog().querySelectorAll('[data-slot="spotlight-tour-steps"] > span')].map((m) => m.getAttribute('data-state'))).toEqual([
      'done',
      'current',
      'upcoming',
    ])
    await user.click(screen.getByRole('button', { name: 'Previous' }))
    expect(onStepChange).toHaveBeenLastCalledWith(0)
    expect(screen.getByRole('dialog', { name: 'Projects, Step 1 of 3' })).toBeTruthy()
  })

  it('shows a step\'s image over the title, decorative by default', async () => {
    const steps: SpotlightTourStep[] = [
      { ...STEPS[0], image: '/tour.png' },
      { ...STEPS[1], image: { src: '/filters.png', alt: 'The filter row with Active on' } },
      STEPS[2],
    ]
    const { user } = renderWithSatin(<Workspace tour={{ steps }} />)
    await start(user)
    const img = () => dialog().querySelector<HTMLImageElement>('[data-slot="spotlight-tour-image"]')
    expect(img()?.getAttribute('src')).toBe('/tour.png')
    expect(img()?.getAttribute('alt')).toBe('')
    // First in the panel, above the header, in the edge-to-edge media slot.
    expect(dialog().firstElementChild?.getAttribute('data-slot')).toBe('popover-media')
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('img', { name: 'The filter row with Active on' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(img()).toBeNull()
  })

  it('ends with Done, calls onFinish and returns focus', async () => {
    const onFinish = vi.fn()
    const onSkip = vi.fn()
    const { user } = renderWithSatin(<Workspace tour={{ onFinish, onSkip }} />)
    await start(user)
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('dialog', { name: 'New project, Step 3 of 3' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(onFinish).toHaveBeenCalledTimes(1)
    expect(onSkip).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Start tour' }))
    // Uncontrolled step: the next run starts at the beginning.
    await start(user)
    expect(screen.getByRole('dialog', { name: 'Projects, Step 1 of 3' })).toBeTruthy()
  })

  it('skips with Skip and with Escape', async () => {
    const onSkip = vi.fn()
    const onFinish = vi.fn()
    const { user } = renderWithSatin(<Workspace tour={{ onSkip, onFinish }} />)
    await start(user)
    await user.click(screen.getByRole('button', { name: 'Skip' }))
    expect(onSkip).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Start tour' }))

    await start(user)
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await user.keyboard('{Escape}')
    expect(onSkip).toHaveBeenCalledTimes(2)
    expect(onFinish).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Start tour' }))
  })

  it('moves focus to the coachmark and keeps Tab inside it', async () => {
    const { user } = renderWithSatin(<Workspace />)
    await start(user)
    expect(document.activeElement).toBe(dialog())
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Skip' }))
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Next' }))
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Skip' }))
    await user.tab({ shift: true })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Next' }))
    // A new step takes focus again.
    await user.keyboard('{Enter}')
    await act(async () => {})
    expect(document.activeElement).toBe(screen.getByRole('dialog', { name: 'Filters, Step 2 of 3' }))
  })

  it('lets Tab reach the target on an interactive step', async () => {
    const steps = STEPS.map((s) => (s.id === 'filters' ? { ...s, interactive: true } : s))
    const { user } = renderWithSatin(<Workspace tour={{ steps, defaultStep: 1 }} />)
    await start(user)
    expect(screen.getByRole('dialog', { name: 'Filters, Step 2 of 3' })).toBeTruthy()
    await user.tab()
    await user.tab()
    await user.tab()
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Active' }))
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Skip' }))
  })

  it('blocks the target unless the step is interactive', async () => {
    const { user, rerender } = renderWithSatin(<SpotlightTour steps={STEPS} defaultOpen />)
    await act(async () => {})
    const layers = () => document.body.querySelectorAll('[data-slot="spotlight-tour-blocker"][aria-hidden]')
    expect(layers().length).toBe(1)
    rerender(<SpotlightTour steps={STEPS.map((s) => ({ ...s, interactive: true }))} defaultOpen />)
    expect(layers().length).toBe(0)
    void user
  })

  it('keeps focus in the coachmark when the dim is pressed', async () => {
    const { user } = renderWithSatin(<Workspace />)
    await start(user)
    expect(document.activeElement).toBe(dialog())
    const dim = document.querySelector<HTMLElement>('[data-slot="spotlight-tour"]')!
    // A prevented mousedown is what keeps the browser from moving focus to the page.
    expect(fireEvent.mouseDown(dim)).toBe(false)
    expect(fireEvent.mouseDown(document.querySelector('[data-slot="spotlight-tour-blocker"]')!)).toBe(false)
    await user.click(dim)
    expect(document.activeElement).toBe(dialog())
  })

  it('draws a hairline layer around the hole that takes no clicks', async () => {
    renderWithSatin(<Workspace start={false} tour={{ open: true }} />)
    await act(async () => {})
    const ring = document.querySelector<HTMLElement>('[data-slot="spotlight-tour-ring"]')!
    expect(ring.getAttribute('aria-hidden')).toBe('true')
    expect(ring.className).toContain('pointer-events-none')
    expect(ring.style.clipPath).toMatch(/^path\(evenodd, /)
  })

  it('anchors the coachmark to the hole itself, 8px off it, whatever the side', async () => {
    // Targets on fractional pixels; the dim covers the viewport from 0,0.
    const rects: Record<string, DOMRect> = {
      projects: box(20.4, 60.6, 160.3, 140.2),
      filters: box(240.5, 30.25, 200.5, 28.5),
      new: box(600.7, 10.4, 96.2, 24.3),
    }
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return rects[this.id] ?? box(0, 0, 1024, 768)
    })
    const steps = STEPS.map((s, i) => ({ ...s, placement: (['right', 'bottom', 'top'] as const)[i] }))
    const { user } = renderWithSatin(<Workspace tour={{ steps }} />)
    await start(user)
    for (const [i, step] of steps.entries()) {
      const t = rects[step.id]
      // The hole: the target plus padding 8, its edges on whole pixels.
      const hole = { left: Math.round(t.left - 8), top: Math.round(t.top - 8), right: Math.round(t.right + 8), bottom: Math.round(t.bottom + 8) }
      const props = lastFloating()
      expect(props.side).toBe(step.placement)
      expect(props.sideOffset).toBe(8)
      expect(props.collisionPadding).toBe(8)
      const ref = (props.anchor as { getBoundingClientRect: () => DOMRect }).getBoundingClientRect()
      expect({ left: ref.left, top: ref.top, right: ref.right, bottom: ref.bottom }).toEqual(hole)
      // The blocker (and the cutout) is that same rect: no padding added or lost on any side.
      const blocker = document.querySelector<HTMLElement>('[data-slot="spotlight-tour-blocker"]')!
      expect(blocker.style.transform).toBe(`translate(${hole.left}px, ${hole.top}px)`)
      expect(blocker.style.width).toBe(`${hole.right - hole.left}px`)
      expect(blocker.style.height).toBe(`${hole.bottom - hole.top}px`)
      // The coachmark only fades in, so no transform moves it off the 8px while it enters.
      const coachmark = dialog().parentElement!
      expect(coachmark.getAttribute('data-slot')).toBe('spotlight-tour-coachmark')
      expect(coachmark.className).toContain('animate-[satin-fade-in_')
      if (i < steps.length - 1) await user.click(screen.getByRole('button', { name: 'Next' }))
    }
  })

  it('keeps the coachmark inside a narrow container, whole pixels in, and no wider than it less 16px', async () => {
    function Boxed() {
      const [el, setEl] = React.useState<HTMLDivElement | null>(null)
      return (
        <div ref={setEl} data-testid="box" style={{ position: 'relative' }}>
          <div id="filters">
            <button>Active</button>
          </div>
          <SpotlightTour steps={[STEPS[1]]} defaultOpen container={el} />
        </div>
      )
    }
    // A 261px demo box on a half pixel; the layer covers it.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      if (this.id === 'filters') return box(30.5, 40, 200, 30)
      if (this.getAttribute('data-slot') === 'spotlight-tour') return box(10.5, 20.25, 261, 440)
      return box(0, 0, 0, 0)
    })
    renderWithSatin(<Boxed />)
    await act(async () => {})
    const bounds = lastFloating().collisionBoundary as HTMLElement
    expect(bounds.parentElement).toBe(screen.getByTestId('box'))
    // 10.5–271.5 across and 20.25–460.25 down, shrunk to 11–271 and 21–460.
    expect(bounds.style.transform).toBe('translate(0.5px, 0.75px)')
    expect(bounds.style.width).toBe('260px')
    expect(bounds.style.height).toBe('439px')
    expect(dialog().style.maxWidth).toMatch(/^min\(.*100vw.*, 244px\)$/)
  })

  it('looks for the target once a step, not on every render with inline steps', async () => {
    const scroll = vi.fn()
    const original = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = scroll
    function Inline() {
      const [, setTick] = React.useState(0)
      return (
        <div>
          <button onClick={() => setTick((t) => t + 1)}>Render</button>
          <nav id="projects" />
          <div id="filters" />
          <button id="new">New project</button>
          <SpotlightTour steps={STEPS.map((s) => ({ ...s }))} onStepChange={() => {}} defaultOpen />
        </div>
      )
    }
    const { user } = renderWithSatin(<Inline />)
    await act(async () => {})
    expect(scroll).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Render' }))
    fireEvent.click(screen.getByRole('button', { name: 'Render' }))
    await act(async () => {})
    expect(scroll).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(scroll).toHaveBeenCalledTimes(2)
    Element.prototype.scrollIntoView = original
  })

  it('skips steps whose target is missing or hidden, and counts only those that show', async () => {
    const steps: SpotlightTourStep[] = [
      STEPS[0],
      { id: 'nowhere', target: '#nowhere', title: 'Shortcuts', body: 'Press ? for the list.' },
      STEPS[1],
      { id: 'hidden', target: '#hidden', title: 'Sidebar', body: 'Hidden on a narrow screen.' },
      STEPS[2],
    ]
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    function Page() {
      return (
        <div>
          <nav id="projects" />
          <div id="filters" />
          <div id="hidden" ref={(el) => void (el && Object.assign(el, { checkVisibility: () => false }))} />
          <button id="new">New project</button>
          <SpotlightTour steps={steps} defaultOpen />
        </div>
      )
    }
    const { user } = renderWithSatin(<Page />)
    await act(async () => {})
    expect(screen.getByRole('dialog', { name: 'Projects, Step 1 of 3' })).toBeTruthy()
    expect(dialog().querySelectorAll('[data-slot="spotlight-tour-steps"] > span')).toHaveLength(3)
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('dialog', { name: 'Filters, Step 2 of 3' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('dialog', { name: 'New project, Step 3 of 3' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Previous' }))
    expect(screen.getByRole('dialog', { name: 'Filters, Step 2 of 3' })).toBeTruthy()
    expect(warn).not.toHaveBeenCalled()
  })

  it('starts on the next step that shows when the first one is missing', async () => {
    const onStepChange = vi.fn()
    const steps: SpotlightTourStep[] = [{ id: 'gone', target: '#gone', title: 'Gone', body: 'Not here.' }, ...STEPS]
    renderWithSatin(<Workspace start={false} tour={{ open: true, steps, onStepChange }} />)
    await act(async () => {})
    expect(onStepChange).toHaveBeenCalledWith(1)
    expect(screen.getByRole('dialog', { name: 'Projects, Step 1 of 3' })).toBeTruthy()
  })

  it('centres a missing step in the container with skipMissing off', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const steps: SpotlightTourStep[] = [STEPS[0], { id: 'absent', target: '#absent', title: 'Absent', body: 'Not on the page.' }]
    function Boxed() {
      const [box, setBox] = React.useState<HTMLDivElement | null>(null)
      return (
        <div ref={setBox} data-testid="box" style={{ position: 'relative' }}>
          <nav id="projects" />
          <SpotlightTour steps={steps} defaultOpen defaultStep={1} container={box} skipMissing={false} />
        </div>
      )
    }
    renderWithSatin(<Boxed />)
    await act(async () => {})
    const panel = screen.getByRole('dialog', { name: 'Absent, Step 2 of 2' })
    const centre = panel.closest('.place-items-center')
    expect(centre?.parentElement).toBe(screen.getByTestId('box'))
    expect(centre?.className).toContain('absolute')
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"absent"'))
  })

  it('centres the coachmark and warns when a target is missing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const steps: SpotlightTourStep[] = [{ id: 'nowhere', target: '#nowhere', title: 'Shortcuts', body: 'Press ? for the list.' }]
    renderWithSatin(<SpotlightTour steps={steps} defaultOpen />)
    await act(async () => {})
    const panel = screen.getByRole('dialog', { name: 'Shortcuts, Step 1 of 1' })
    expect(panel.closest('.place-items-center')).toBeTruthy()
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"nowhere"'))
    expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy()
  })

  it('follows a controlled step', async () => {
    const onStepChange = vi.fn()
    const { user, rerender } = renderWithSatin(<SpotlightTour steps={STEPS} open step={1} onStepChange={onStepChange} />)
    await act(async () => {})
    expect(screen.getByRole('dialog', { name: 'Filters, Step 2 of 3' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(onStepChange).toHaveBeenCalledWith(2)
    // Still on step 2 until the parent moves it.
    expect(screen.getByRole('dialog', { name: 'Filters, Step 2 of 3' })).toBeTruthy()
    rerender(<SpotlightTour steps={STEPS} open step={2} onStepChange={onStepChange} />)
    expect(screen.getByRole('dialog', { name: 'New project, Step 3 of 3' })).toBeTruthy()
  })

  it('takes targets as refs and functions', async () => {
    function Refs() {
      const ref = React.useRef<HTMLButtonElement>(null)
      return (
        <>
          <button ref={ref}>Inbox</button>
          <button id="fn">Search</button>
          <SpotlightTour
            defaultOpen
            steps={[
              { id: 'ref', target: ref, title: 'Inbox', body: 'New mail.' },
              { id: 'fn', target: () => document.getElementById('fn'), title: 'Search', body: 'Find anything.' },
            ]}
          />
        </>
      )
    }
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { user } = renderWithSatin(<Refs />)
    await act(async () => {})
    expect(screen.getByRole('dialog', { name: 'Inbox, Step 1 of 2' }).closest('.place-items-center')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('dialog', { name: 'Search, Step 2 of 2' }).closest('.place-items-center')).toBeNull()
    expect(warn).not.toHaveBeenCalled()
  })

  it('speaks its words through labels', async () => {
    renderWithSatin(<SpotlightTour steps={STEPS} defaultOpen defaultStep={1} />, {
      labels: {
        next: 'Dalej',
        previous: 'Wstecz',
        skip: 'Pomiń',
        stepOf: (step: number, count: number) => `Krok ${step} z ${count}`,
      },
    })
    await act(async () => {})
    expect(screen.getByRole('dialog', { name: 'Filters, Krok 2 z 3' })).toBeTruthy()
    for (const name of ['Dalej', 'Wstecz', 'Pomiń']) expect(screen.getByRole('button', { name })).toBeTruthy()
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    renderWithSatin(<Workspace start={false} tour={{ open: true, defaultStep: 1 }} />, { theme })
    await act(async () => {})
    await expectNoAxeViolations()
  })
})
