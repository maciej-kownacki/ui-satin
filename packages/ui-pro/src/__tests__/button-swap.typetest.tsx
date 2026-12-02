/* Type test, never run: ButtonSwap's props, its ref, and the Button props it leaves out. */
import * as React from 'react'
import { ButtonSwap, type ButtonSwapProps } from '../components/button-swap'

const ref = React.createRef<HTMLButtonElement>()

export const props: ButtonSwapProps = { label: 'Upgrade', swapLabel: '$12 a month', 'aria-label': 'Upgrade for $12 a month' }

export const full = (
  <ButtonSwap
    ref={ref}
    label="Follow"
    swapLabel={<span>It’s free</span>}
    variant="secondary"
    size="xl"
    shape="rounded"
    loading={false}
    aria-disabled
    onClick={(event) => event.currentTarget.blur()}
  />
)

// @ts-expect-error: the swap label is required
export const noSwap = <ButtonSwap label="Follow" />

// @ts-expect-error: the labels are props, not children
export const withChildren = <ButtonSwap label="Follow" swapLabel="It’s free">Follow</ButtonSwap>

// @ts-expect-error: no asChild, the labels need a button of their own
export const asChild = <ButtonSwap label="Follow" swapLabel="It’s free" asChild />

// @ts-expect-error: no icon-only form, there's no label to swap
export const iconOnly = <ButtonSwap label="Follow" swapLabel="It’s free" iconOnly />

// @ts-expect-error: the name is a string
export const nodeName = <ButtonSwap label="Follow" swapLabel="It’s free" aria-label={<span />} />

export const nodeLabel = <ButtonSwap label={<span>Upgrade</span>} swapLabel="$12 a month" aria-label="Upgrade for $12 a month" />

// @ts-expect-error: a label that isn't a string needs an aria-label, or the button has no name
export const nodeLabelNoName = <ButtonSwap label={<span>Upgrade</span>} swapLabel="$12 a month" />
