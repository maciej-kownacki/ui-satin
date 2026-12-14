import * as React from 'react'
import { BillingPanel, type Invoice, type PaymentMethod } from '@uisatin/pro/billing-panel'
import { Toaster, toast } from '@uisatin/ui/toast'
import { Showcase, combos, comboId, type ShowcaseControl, type ShowcaseOption } from '../components/Showcase'

// ---- Acme's billing settings on December 13, 2026: the company Visa is the default, the
// Mastercard runs out next month and the Amex already has. Invoices are monthly; November's
// payment failed and December's is still open. Every action takes a moment (a pretend request).

const NOW = new Date(2026, 11, 13)

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const startMethods: PaymentMethod[] = [
  { id: 'visa', brand: 'visa', last4: '4242', expMonth: 8, expYear: 2027, holder: 'Maya Chen' },
  { id: 'mastercard', brand: 'mastercard', last4: '5454', expMonth: 1, expYear: 2027, holder: 'Theo Park' },
  { id: 'amex', brand: 'amex', last4: '0005', expMonth: 11, expYear: 2026, holder: 'Maya Chen' },
]

// December back to May. Eight seats until July, ten from August.
const startInvoices: Invoice[] = [12, 11, 10, 9, 8, 7, 6, 5].map((m): Invoice => {
  const seats = m >= 8 ? 10 : 8
  return {
    id: `INV-2026-${String(m).padStart(3, '0')}`,
    date: new Date(2026, m - 1, 1),
    description: `Team plan, ${seats} seats`,
    amount: seats * 30,
    currency: 'USD',
    status: m === 12 ? 'open' : m === 11 ? 'failed' : 'paid',
  }
})

export const controls: ShowcaseControl[] = [{ id: 'empty', label: 'No invoices', type: 'switch' }]

const code = (empty: boolean) => `import { BillingPanel } from '@uisatin/pro/billing-panel'

export function BillingSettings({ account }: { account: Account }) {
  return (
    <BillingPanel
      methods={account.cards} // { id, brand: 'visa' | 'mastercard' | 'amex' | 'other', last4, expMonth, expYear, holder? }
      defaultId={account.defaultCardId}
      // The ⋯ button spins until these settle; the badge moves when defaultId does.
      onSetDefault={(id) => api.setDefaultCard(id)}
      // Asked first in a destructive dialog; a rejection keeps it open and says so.
      onRemove={(id) => api.removeCard(id)}
      onAdd={() => openCardForm()}
      invoices={${empty ? '[]' : 'account.invoices'}} // newest first: { id, date, description, amount, currency, status, href? }
      // Invoices with an href download as links; the rest come through here.
      onDownload={(invoice) => api.downloadInvoice(invoice.id)}
      onRetry={(invoice) => api.retryPayment(invoice.id)}
    />
  )
}`

export const options: ShowcaseOption[] = combos(controls).map((v) => ({
  id: comboId(controls, v),
  label: v.empty === 'on' ? 'No invoices' : 'With invoices',
  code: code(v.empty === 'on'),
}))

const cardName = (m: PaymentMethod) => `${m.brand === 'amex' ? 'Amex' : m.brand === 'visa' ? 'Visa' : 'Mastercard'} ending in ${m.last4}`

function Preview({ v }: { v: Record<string, string> }) {
  const [methods, setMethods] = React.useState(startMethods)
  const [defaultId, setDefaultId] = React.useState('visa')
  const [invoices, setInvoices] = React.useState(startInvoices)
  React.useEffect(() => () => toast.dismiss(), [])

  return (
    <div className="relative w-full">
      <BillingPanel
        now={NOW}
        methods={methods}
        defaultId={defaultId}
        onSetDefault={async (id) => {
          await wait(600)
          setDefaultId(id)
        }}
        onRemove={async (id) => {
          await wait(600)
          setMethods((m) => m.filter((x) => x.id !== id))
          const removed = methods.find((x) => x.id === id)
          if (removed) toast(`${cardName(removed)} removed`, { intent: 'success' })
        }}
        onAdd={() => toast('Add a card', { intent: 'info', description: 'Your app opens its card form here.' })}
        invoices={v.empty === 'on' ? [] : invoices}
        onDownload={async (invoice) => {
          await wait(700)
          toast(`Invoice ${invoice.id} downloaded`, { intent: 'success' })
        }}
        onRetry={async (invoice) => {
          await wait(900)
          setInvoices((list) => list.map((x) => (x.id === invoice.id ? { ...x, status: 'paid' } : x)))
          toast(`Invoice ${invoice.id} paid`, { intent: 'success', description: `Charged to ${cardName(methods.find((m) => m.id === defaultId) ?? methods[0])}.` })
        }}
      />
      <Toaster className="absolute inset-x-0 bottom-4 mx-auto w-[397px] max-w-full" />
    </div>
  )
}

export default function BillingPanelDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return (
    <Showcase
      name="Billing panel"
      options={options}
      codeHtml={codeHtml}
      controls={controls}
      align="top"
      // Not keyed by option: "No invoices" swaps the history only, the cards keep what was done to them.
      render={(_, v) => <Preview v={v} />}
    />
  )
}
