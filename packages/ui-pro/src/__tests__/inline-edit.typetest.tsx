/* Type test, never run: Inline edit's props, controlled and uncontrolled, async saves, its labels and its ref. */
import * as React from 'react'
import { SatinLabels } from '@uisatin/ui/labels'
import { InlineEdit, inlineEditLabels, type InlineEditProps } from '../components/inline-edit'

const ref = React.createRef<HTMLSpanElement>()

export function Uncontrolled() {
  return (
    <h1>
      <InlineEdit ref={ref} label="Title" defaultValue="Northwind — 2027 renewal" onSave={() => {}} className="min-w-0" />
    </h1>
  )
}

export function Controlled() {
  const [amount, setAmount] = React.useState('48000')
  return (
    <InlineEdit
      label="Amount"
      value={amount}
      onSave={async (next) => {
        await Promise.resolve()
        setAmount(next)
      }}
      validate={(v) => (Number.isFinite(Number(v)) ? undefined : 'Enter an amount')}
      format={(v) => `$${v}`}
      inputMode="decimal"
      submitOnBlur={false}
    />
  )
}

export function Multiline() {
  return <InlineEdit label="Summary" multiline placeholder="Add a summary" disabled={false} />
}

// @ts-expect-error: a label is required, it names the field
const noLabel = <InlineEdit defaultValue="x" />
// @ts-expect-error: the value is a string
const numberValue = <InlineEdit label="Amount" value={48000} />
// @ts-expect-error: format returns the shown string
const formatNode = <InlineEdit label="Amount" format={(v: string) => <b>{v}</b>} />
// @ts-expect-error: validate returns a message or undefined
const validateBool = <InlineEdit label="Amount" validate={(v: string) => v.length > 0} />
// @ts-expect-error: no children, the value is the content
const withChildren = <InlineEdit label="Title">Northwind</InlineEdit>

const props: InlineEditProps = { label: 'Next step', onSave: (value: string) => void value }

export const translated = (
  <SatinLabels
    labels={{
      inlineEditTrigger: (label, text) => `${label}: ${text}. Edytuj`,
      inlineEditSaved: 'Zapisano',
      inlineEditRetryHint: (multiline) => (multiline ? 'Ctrl+Enter, aby ponowić' : 'Enter, aby ponowić'),
    }}
  >
    <InlineEdit {...props} />
  </SatinLabels>
)

export const defaults: string = inlineEditLabels.inlineEditSaved
export { noLabel, numberValue, formatNode, validateBool, withChildren }
