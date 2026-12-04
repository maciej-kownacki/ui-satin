import * as React from 'react'
import { Chip } from '@uisatin/ui/chip'
import { Showcase, type ShowcaseOption } from '../components/Showcase'

const categories = ['All', 'Productivity', 'Communication', 'Design', 'Developer tools']

const code = `import * as React from 'react'
import { Chip } from '@uisatin/ui/chip'

const categories = ['All', 'Productivity', 'Communication', 'Design', 'Developer tools']

export function CategoryFilter() {
  const [category, setCategory] = React.useState('All')
  const refs = React.useRef<(HTMLButtonElement | null)[]>([])

  // Arrows, Home and End move focus only; Enter or Space picks the focused chip.
  function onKeyDown(event: React.KeyboardEvent, index: number) {
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl'
    const last = categories.length - 1
    const next = {
      ArrowRight: rtl ? index - 1 : index + 1,
      ArrowLeft: rtl ? index + 1 : index - 1,
      ArrowDown: index + 1,
      ArrowUp: index - 1,
      Home: 0,
      End: last,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    refs.current[(next + categories.length) % categories.length]?.focus()
  }

  return (
    <div role="radiogroup" aria-label="Categories" className="flex flex-wrap gap-2">
      {categories.map((name, i) => (
        <Chip
          key={name}
          ref={(el) => {
            refs.current[i] = el
          }}
          role="radio"
          selected={category === name}
          tabIndex={category === name ? 0 : -1}
          onClick={() => setCategory(name)}
          onKeyDown={(event) => onKeyDown(event, i)}
        >
          {name}
        </Chip>
      ))}
    </div>
  )
}`

export const options: ShowcaseOption[] = [{ id: 'filter', label: 'As a filter', code }]

/** The snippet above, run in the stage. */
function CategoryFilter() {
  const [category, setCategory] = React.useState('All')
  const refs = React.useRef<(HTMLButtonElement | null)[]>([])

  function onKeyDown(event: React.KeyboardEvent, index: number) {
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl'
    const last = categories.length - 1
    const next = (
      {
        ArrowRight: rtl ? index - 1 : index + 1,
        ArrowLeft: rtl ? index + 1 : index - 1,
        ArrowDown: index + 1,
        ArrowUp: index - 1,
        Home: 0,
        End: last,
      } as Record<string, number>
    )[event.key]
    if (next === undefined) return
    event.preventDefault()
    refs.current[(next + categories.length) % categories.length]?.focus()
  }

  return (
    <div role="radiogroup" aria-label="Categories" className="flex max-w-xl flex-wrap justify-center gap-2">
      {categories.map((name, i) => (
        <Chip
          key={name}
          ref={(el) => {
            refs.current[i] = el
          }}
          role="radio"
          selected={category === name}
          tabIndex={category === name ? 0 : -1}
          onClick={() => setCategory(name)}
          onKeyDown={(event) => onKeyDown(event, i)}
        >
          {name}
        </Chip>
      ))}
    </div>
  )
}

export default function ChipFilterDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return <Showcase name="Chip as a filter" options={options} codeHtml={codeHtml} render={() => <CategoryFilter />} />
}
