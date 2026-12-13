import * as React from 'react'
import { Badge } from '@uisatin/ui/badge'
import { InlineEdit } from '@uisatin/pro/inline-edit'
import { Showcase, type ShowcaseOption } from '../components/Showcase'

// ---- A deal record: the title and summary in its header, a panel of fields under it. Every save
// takes a moment (a pretend request), and Next step's first save fails, to show the error path.

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
const SAVE_MS = 700

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 })
const formatAmount = (value: string) => usd.format(Number(value))
const validateAmount = (value: string) => {
  const raw = value.replace(/[$,\s]/g, '')
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) return 'Enter an amount in dollars, like 48000'
  if (Number(raw) <= 0) return 'The amount must be more than $0'
  return undefined
}
const validateDomain = (value: string) =>
  /^(?!-)[a-z0-9-]{1,63}(\.[a-z0-9-]{1,63})*\.[a-z]{2,}$/i.test(value.trim()) ? undefined : 'Enter a domain, like northwind.com'

function DealRecord() {
  const failNextStep = React.useRef(true)
  const save = async () => wait(SAVE_MS)
  const saveNextStep = async () => {
    await wait(SAVE_MS)
    if (failNextStep.current) {
      failNextStep.current = false
      throw new Error('Couldn’t reach the CRM. Try again.')
    }
  }
  return (
    <article className="flex w-[520px] max-w-full flex-col overflow-hidden rounded-2xl border border-border-subtle bg-bg-card">
      <header className="flex flex-col gap-2 border-b border-border-subtle px-6 pt-5 pb-4">
        <div className="flex items-center gap-2 text-sm text-text-muted">
          <span className="min-w-0 truncate">Deal · Proposal sent</span>
          <Badge tone="brand" size="sm" className="ms-auto shrink-0">
            Renewal
          </Badge>
        </div>
        <h1 className="text-heading font-medium text-text-default">
          <InlineEdit label="Title" defaultValue="Northwind — 2027 renewal" onSave={save} validate={(v) => (v.trim() ? undefined : 'A deal needs a title')} />
        </h1>
        <div className="text-base text-text-default">
          <InlineEdit label="Summary" multiline placeholder="Add a summary" onSave={save} />
        </div>
      </header>
      <dl className="grid grid-cols-[112px_minmax(0,1fr)] gap-x-4 gap-y-3 px-6 py-5 text-base">
        <dt className="text-text-muted">Amount</dt>
        <dd>
          <InlineEdit label="Amount" defaultValue="48000" format={formatAmount} validate={validateAmount} inputMode="decimal" onSave={save} />
        </dd>
        <dt className="text-text-muted">Company domain</dt>
        <dd>
          <InlineEdit label="Company domain" defaultValue="northwind.com" validate={validateDomain} onSave={save} />
        </dd>
        <dt className="text-text-muted">Next step</dt>
        <dd>
          <InlineEdit label="Next step" defaultValue="Send the order form to Dana" placeholder="Add the next step" onSave={saveNextStep} />
        </dd>
      </dl>
    </article>
  )
}

const recordCode = `const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

export function DealRecord({ deal, update }: { deal: Deal; update: (patch: Partial<Deal>) => Promise<void> }) {
  return (
    <article>
      <header>
        <h1 className="text-heading font-medium">
          <InlineEdit label="Title" value={deal.title} onSave={(title) => update({ title })} />
        </h1>
        <InlineEdit label="Summary" multiline placeholder="Add a summary" value={deal.summary} onSave={(summary) => update({ summary })} />
      </header>
      <dl className="grid grid-cols-[112px_minmax(0,1fr)] gap-x-4 gap-y-3">
        <dt>Amount</dt>
        <dd>
          <InlineEdit
            label="Amount"
            value={String(deal.amount)}
            format={(v) => usd.format(Number(v))}
            validate={(v) => (/^\\d+(\\.\\d{1,2})?$/.test(v) ? undefined : 'Enter an amount in dollars, like 48000')}
            inputMode="decimal"
            onSave={(v) => update({ amount: Number(v) })}
          />
        </dd>
        <dt>Company domain</dt>
        <dd>
          <InlineEdit label="Company domain" value={deal.domain} validate={validateDomain} onSave={(domain) => update({ domain })} />
        </dd>
        <dt>Next step</dt>
        <dd>
          {/* A rejected save keeps the editor open with its message: Enter tries again, Escape reverts. */}
          <InlineEdit label="Next step" value={deal.nextStep} onSave={(nextStep) => update({ nextStep })} />
        </dd>
      </dl>
    </article>
  )
}`

// ---- The states side by side.

function States() {
  const save = async () => wait(SAVE_MS)
  const column = 'flex min-w-0 flex-col gap-2'
  const caption = 'text-sm text-text-muted'
  return (
    <div className="grid w-[600px] max-w-full grid-cols-1 gap-6 rounded-2xl border border-border-subtle bg-bg-card p-6 text-base text-text-default sm:grid-cols-3">
      <div className={column}>
        <span className={caption}>Placeholder</span>
        <InlineEdit label="Champion" placeholder="Add a champion" onSave={save} />
      </div>
      <div className={column}>
        <span className={caption}>Disabled</span>
        <InlineEdit label="Owner" defaultValue="Dana Kim" disabled />
      </div>
      <div className={column}>
        <span className={caption}>Multiline</span>
        <InlineEdit
          label="Notes"
          multiline
          defaultValue={'Security review done.\nLegal wants a 30-day notice clause.'}
          onSave={save}
        />
      </div>
    </div>
  )
}

const statesCode = `<InlineEdit label="Champion" placeholder="Add a champion" onSave={save} />

{/* Plain text on the same box, so it lines up with the editable fields beside it. */}
<InlineEdit label="Owner" defaultValue="Dana Kim" disabled />

{/* Enter adds a line, ⌘ or Ctrl+Enter saves; the textarea grows with its text. */}
<InlineEdit label="Notes" multiline defaultValue={notes} onSave={save} />`

export const options: ShowcaseOption[] = [{ id: 'record', label: 'Deal record', code: recordCode }]
export const statesOptions: ShowcaseOption[] = [{ id: 'states', label: 'States', code: statesCode }]

export default function InlineEditDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  // Top-aligned: an error or a growing summary pushes the rows below down, never the title up.
  return <Showcase name="Inline edit" align="top" options={options} codeHtml={codeHtml} render={() => <DealRecord />} />
}

export function InlineEditStatesDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return <Showcase name="Inline edit states" options={statesOptions} codeHtml={codeHtml} render={() => <States />} />
}
