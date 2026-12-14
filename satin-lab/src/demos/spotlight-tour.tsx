import * as React from 'react'
import { ChatBubble, Folder, Plus } from 'iconoir-react'
import { SpotlightTour, type SpotlightTourStep } from '@uisatin/pro/spotlight-tour'
import { Button } from '@uisatin/ui/button'
import { Chip } from '@uisatin/ui/chip'
import { cn } from '@uisatin/ui/lib/utils'
import { Showcase, type ShowcaseOption } from '../components/Showcase'

/**
 * Spotlight tour (Satin Pro): Acme's projects screen as a small workspace in a box, a sidebar
 * with the projects, a filter row of chips, New project, and the assistant's round button in the
 * corner. Start tour walks through those four; the dim stays inside the box (`container`) and
 * the box clips (overflow-clip, not a scroll box), so scrolling a target into view never moves
 * the workspace. After Done a quiet line offers the tour again; while the tour runs the row shows
 * Start tour. On a narrow screen the sidebar is hidden, so its step is skipped and the tour has
 * three steps.
 */

const steps: SpotlightTourStep[] = [
  {
    id: 'projects',
    target: '[data-tour="projects"]',
    title: 'Your projects',
    body: 'Every project in Acme lives here, the ones you pinned first.',
    placement: 'right',
  },
  {
    id: 'filters',
    target: '[data-tour="filters"]',
    title: 'Filters',
    body: 'Narrow the list to what you’re working on; the filter stays set next time.',
  },
  {
    id: 'new',
    target: '[data-tour="new"]',
    title: 'New project',
    body: 'Start from a blank page or from one of your team’s templates.',
    placement: 'bottom',
    image: '/tour/projects.svg',
  },
  {
    id: 'assistant',
    target: '[data-tour="assistant"]',
    title: 'Assistant',
    body: 'Ask about any project, or have it draft a brief for you.',
    placement: 'top',
  },
]

const code = `import { SpotlightTour, type SpotlightTourStep } from '@uisatin/pro/spotlight-tour'

const steps: SpotlightTourStep[] = [
  { id: 'projects', target: '[data-tour="projects"]', title: 'Your projects', body: 'Every project in Acme lives here.', placement: 'right' },
  { id: 'filters', target: '[data-tour="filters"]', title: 'Filters', body: 'Narrow the list to what you’re working on.' },
  { id: 'new', target: newProjectRef, title: 'New project', body: 'Start from a blank page or a template.', image: '/tour/new-project.png' },
  { id: 'assistant', target: () => document.querySelector('#assistant'), title: 'Assistant', body: 'Ask about any project.', placement: 'top' },
]

export function ProjectsTour() {
  const [open, setOpen] = React.useState(!user.seenTour)
  return (
    <SpotlightTour
      steps={steps}
      open={open}
      onOpenChange={setOpen}
      onFinish={() => user.markTourSeen()}
      onSkip={() => user.markTourSeen()}
    />
  )
}`

export const options: ShowcaseOption[] = [{ id: 'default', label: 'Spotlight tour', code }]

const projects = [
  { name: 'Website relaunch', meta: 'Design · 12 tasks' },
  { name: 'Q1 campaign', meta: 'Marketing · 8 tasks' },
  { name: 'Mobile onboarding', meta: 'Product · 21 tasks' },
  { name: 'Help center', meta: 'Support · 5 tasks' },
]
const filters = ['All', 'Active', 'Mine', 'Archived']

function Preview() {
  const [box, setBox] = React.useState<HTMLDivElement | null>(null)
  const [open, setOpen] = React.useState(false)
  const [completed, setCompleted] = React.useState(false)
  const [filter, setFilter] = React.useState('All')
  const controlRef = React.useRef<HTMLButtonElement>(null)

  // The row swaps Restart and Start tour as the tour opens and ends, so the tour can't always hand
  // focus back to the button that opened it: whichever shows takes it.
  const openChange = (next: boolean) => {
    setOpen(next)
    if (!next) requestAnimationFrame(() => controlRef.current?.focus({ preventScroll: true }))
  }

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex h-8 items-center">
        {completed && !open ? (
          <p className="flex items-center gap-1 text-sm text-text-muted">
            Tour completed
            <span aria-hidden>·</span>
            <Button ref={controlRef} variant="tertiary" size="xs" onClick={() => setOpen(true)}>
              Restart
            </Button>
          </p>
        ) : (
          <Button ref={controlRef} variant="secondary" onClick={() => setOpen(true)}>
            Start tour
          </Button>
        )}
      </div>

      <div ref={setBox} className="relative flex min-h-[440px] w-full overflow-clip rounded-xl border border-border-subtle bg-bg-canvas">
        <aside className="flex w-44 shrink-0 flex-col gap-4 border-e border-border-subtle p-3 max-sm:hidden">
          <p className="px-2 pt-1 text-sm font-semibold text-text-default">Acme</p>
          <nav data-tour="projects" aria-label="Projects" className="flex flex-col gap-0.5 rounded-lg">
            <p className="px-2 pb-1 text-xs font-medium text-text-muted">Projects</p>
            {projects.map((p, i) => (
              <a
                key={p.name}
                href="#projects"
                onClick={(e) => e.preventDefault()}
                aria-current={i === 0 ? 'page' : undefined}
                className={cn(
                  'flex h-8 items-center gap-2 rounded-md px-2 text-sm text-text-default',
                  i === 0 ? 'bg-bg-pressed' : 'hover:bg-bg-hover',
                )}
              >
                <Folder aria-hidden className="size-4 shrink-0 text-text-subtle" />
                <span className="truncate">{p.name}</span>
              </a>
            ))}
          </nav>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-12 items-center gap-2 border-b border-border-subtle px-5">
            <p className="text-sm font-medium text-text-default">Projects</p>
            <Button data-tour="new" size="xs" className="ms-auto">
              <Plus aria-hidden />
              New project
            </Button>
          </div>
          <div className="px-5 pt-4">
            <div data-tour="filters" role="group" aria-label="Filters" className="flex w-fit flex-wrap gap-2 rounded-lg">
              {filters.map((f) => (
                <Chip key={f} selected={filter === f} onClick={() => setFilter(f)}>
                  {f}
                </Chip>
              ))}
            </div>
          </div>
          <ul className="flex flex-col px-5 pt-4">
            {projects.map((p) => (
              <li key={p.name} className="flex h-12 items-center justify-between gap-4 border-b border-border-subtle text-sm last:border-b-0">
                <span className="truncate text-text-default">{p.name}</span>
                <span className="shrink-0 text-text-muted">{p.meta}</span>
              </li>
            ))}
          </ul>
        </div>

        <Button
          data-tour="assistant"
          variant="secondary"
          size="lg"
          shape="rounded"
          iconOnly
          aria-label="Ask the assistant"
          className="absolute end-4 bottom-4"
        >
          <ChatBubble aria-hidden />
        </Button>

        <SpotlightTour steps={steps} open={open} onOpenChange={openChange} onFinish={() => setCompleted(true)} container={box} />
      </div>
    </div>
  )
}

export default function SpotlightTourDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return <Showcase name="Spotlight tour" options={options} codeHtml={codeHtml} align="top" render={() => <Preview />} />
}
