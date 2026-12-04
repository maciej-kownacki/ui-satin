/**
 * Type-checked only, never run: Chip's `selected` as a toggle, a radio and a menu trigger,
 * on the button and the removable span.
 */
import * as React from 'react'
import { Chip, type ChipProps } from '../components/chip'

export function Selected() {
  const [on, setOn] = React.useState(false)
  return (
    <>
      <Chip selected={on} onClick={() => setOn((v) => !v)} ref={React.createRef<HTMLButtonElement>()}>
        Design
      </Chip>
      <div role="radiogroup" aria-label="Categories">
        <Chip role="radio" selected tabIndex={0}>
          All
        </Chip>
      </div>
      <Chip selected aria-haspopup="menu">
        More
      </Chip>
      <Chip selected onRemove={() => {}}>
        Gluten-free
      </Chip>
    </>
  )
}

export const props: ChipProps = { selected: undefined, children: 'Plain' }

// @ts-expect-error selected is a boolean
export const wrong: ChipProps = { selected: 'yes' }
