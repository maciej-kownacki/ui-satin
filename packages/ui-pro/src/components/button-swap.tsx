'use client'

import * as React from 'react'
import { Button, ButtonDefaultsContext, type ButtonProps } from '@uisatin/ui/button'

/**
 * ButtonSwap: a Button whose label swaps for another on hover, at the same width. Both labels
 * sit in one grid cell, so the button is always as wide as the wider one, and nothing is
 * measured. On hover the label slides down and fades out while the next one slides in from
 * above (220 ms; back in 160 ms), on CSS transitions, so leaving mid-swap turns back from
 * where it is. Labels wrap (balanced) when the button runs out of room, and the button grows
 * taller rather than clipping them.
 *
 * Only fine pointers swap on hover; keyboard focus shows the next label at once. The button is
 * named by `aria-label` (the label itself when it's a string) and both labels are hidden from
 * screen readers, so its name never changes under the reader. Under reduced motion the labels
 * crossfade over 150 ms and nothing slides, blurs or squeezes. Motion and layout live in
 * styles/components/button-swap.css.
 *
 * Every Button prop works (variant, size, shape, loading, aria-disabled) except `asChild`,
 * `iconOnly` and `children`. Other props, `ref` included, go to the `button`.
 */
type ButtonSwapBase = Omit<ButtonProps, 'children' | 'asChild' | 'iconOnly' | 'aria-label'> & {
  /** The label that slides in on hover and shows on keyboard focus: "$12 a month". */
  swapLabel: React.ReactNode
}

/**
 * `label` is the label at rest ("Upgrade"). `aria-label` is the button's name, stable through the
 * swap: it says what the button does and includes the visible `label`. It defaults to `label`
 * when that is a string, which leaves `swapLabel` out of the name: when the swap shows
 * information (a price, terms), put it in `aria-label` too ("Upgrade for $12 a month"). With a
 * `label` that isn't a string, `aria-label` is required.
 */
export type ButtonSwapProps = ButtonSwapBase &
  ({ label: string; 'aria-label'?: string } | { label: Exclude<React.ReactNode, string>; 'aria-label': string })

export function ButtonSwap({ label, swapLabel, size, 'aria-label': ariaLabel, onKeyDown, onKeyUp, onBlur, ...props }: ButtonSwapProps) {
  const group = React.useContext(ButtonDefaultsContext)
  // Space held on the focused button squeezes it like a press: browsers don't all set :active for it.
  const [pressed, setPressed] = React.useState(false)
  const name = ariaLabel ?? (typeof label === 'string' ? label : undefined)
  return (
    <Button
      data-slot="button-swap"
      data-size={size ?? group?.size ?? 'md'}
      data-pressed={pressed || undefined}
      size={size}
      aria-label={name}
      onKeyDown={(event: React.KeyboardEvent<HTMLButtonElement>) => {
        if (event.key === ' ' && !event.repeat) setPressed(true)
        onKeyDown?.(event)
      }}
      onKeyUp={(event: React.KeyboardEvent<HTMLButtonElement>) => {
        if (event.key === ' ') setPressed(false)
        onKeyUp?.(event)
      }}
      onBlur={(event: React.FocusEvent<HTMLButtonElement>) => {
        setPressed(false)
        onBlur?.(event)
      }}
      {...props}
    >
      <span data-slot="button-swap-labels">
        <span data-slot="button-swap-label" data-label="current" aria-hidden="true">
          {label}
        </span>
        <span data-slot="button-swap-label" data-label="next" aria-hidden="true">
          {swapLabel}
        </span>
      </span>
    </Button>
  )
}
