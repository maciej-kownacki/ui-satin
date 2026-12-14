/* Type test, never run: Billing panel's props, its two parts on their own, async callbacks, the expiry helper, its labels and its ref. */
import * as React from 'react'
import { SatinLabels } from '@uisatin/ui/labels'
import {
  BillingHistory,
  BillingPanel,
  PaymentMethods,
  billingPanelLabels,
  cardExpiry,
  type BillingPanelProps,
  type CardExpiry,
  type Invoice,
  type PaymentCardBrand,
  type PaymentMethod,
} from '../components/billing-panel'

const methods: PaymentMethod[] = [
  { id: 'visa', brand: 'visa', last4: '4242', expMonth: 8, expYear: 2027, holder: 'Maya Chen' },
  { id: 'other', brand: 'other', last4: '1111', expMonth: 1, expYear: 2030 },
]
const invoices: Invoice[] = [
  { id: 'INV-1', date: '2026-12-01', description: 'Team plan', amount: 240, currency: 'USD', status: 'open', href: '/inv/1.pdf' },
  { id: 'INV-2', date: new Date(2026, 10, 1), description: 'Refund', amount: -48, currency: 'EUR', status: 'refunded' },
]
const ref = React.createRef<HTMLElement>()

export function Panel() {
  return (
    <BillingPanel
      ref={ref}
      title="Billing for Acme"
      headingLevel={3}
      now={new Date(2026, 11, 13)}
      methods={methods}
      defaultId="visa"
      onSetDefault={async (id: string) => void id}
      onRemove={(id: string) => void id}
      onAdd={() => {}}
      invoices={invoices}
      onDownload={async (invoice: Invoice) => void invoice.id}
      onRetry={(invoice) => void invoice.status}
      emptyState={<p>Nothing yet</p>}
      className="w-full"
    />
  )
}

export function Parts() {
  return (
    <>
      <PaymentMethods methods={methods} now={Date.now()} headingLevel={2} aria-describedby="x" />
      <BillingHistory invoices={[]} title="Invoices" headingLevel={4} />
    </>
  )
}

export function Translated() {
  return (
    <SatinLabels
      labels={{
        billingPanelBrand: (brand: PaymentCardBrand) => (brand === 'amex' ? 'American Express' : brand),
        billingPanelRemoveTitle: (brand: string, last4: string) => `Usunąć ${brand} ${last4}?`,
        billingPanelDefault: 'Domyślna',
      }}
    >
      <PaymentMethods methods={methods} />
    </SatinLabels>
  )
}

export const expiry: CardExpiry = cardExpiry(methods[0], new Date())
export const labelSet: string = billingPanelLabels.billingPanelAdd

// @ts-expect-error methods and invoices are required
export const missing = <BillingPanel />

// @ts-expect-error brands are visa, mastercard, amex or other
export const badBrand: PaymentMethod = { id: 'x', brand: 'discover', last4: '1', expMonth: 1, expYear: 2030 }

// @ts-expect-error statuses are paid, open, failed or refunded
export const badStatus: Invoice['status'] = 'void'

// @ts-expect-error heading levels are 2 or 3 on the panel
export const badLevel: BillingPanelProps['headingLevel'] = 4
