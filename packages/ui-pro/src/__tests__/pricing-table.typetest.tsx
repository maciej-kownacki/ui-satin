/* Type test, never run: Pricing table's props, controlled and uncontrolled billing and seats, custom plans, the comparison, onSelect's details, its labels and its ref. */
import * as React from 'react'
import { SatinLabels } from '@uisatin/ui/labels'
import {
  PricingTable,
  pricingTableLabels,
  type PricingBilling,
  type PricingComparisonGroup,
  type PricingPlan,
  type PricingSelectDetails,
  type PricingTableProps,
} from '../components/pricing-table'

const plans: PricingPlan[] = [
  { id: 'starter', name: 'Starter', price: { monthly: 0, annual: 0 }, features: ['3 projects'] },
  { id: 'team', name: 'Team', price: { monthly: 15, annual: 12 }, perSeat: true, minSeats: 3, maxSeats: 50, basePlan: 'starter', recommended: true, badge: 'New' },
  { id: 'enterprise', name: 'Enterprise', price: null, cta: 'Talk to us' },
]
const comparison: PricingComparisonGroup[] = [
  { label: 'Security', rows: [{ label: 'SSO', tooltip: 'Single sign-on', values: { starter: false, team: true, enterprise: 'SAML + SCIM' } }] },
]
const ref = React.createRef<HTMLDivElement>()

export function Uncontrolled() {
  return (
    <PricingTable
      ref={ref}
      plans={plans}
      currentPlan="starter"
      currentBilling="monthly"
      defaultBilling="annual"
      defaultSeats={5}
      currency="EUR"
      comparison={comparison}
      defaultComparisonOpen
      stickyOffset={56}
      onSelect={(planId: string, details: PricingSelectDetails) => [planId, details.billing, details.seats]}
      className="w-full"
    />
  )
}

export function Controlled() {
  const [billing, setBilling] = React.useState<PricingBilling>('monthly')
  const [seats, setSeats] = React.useState(3)
  return (
    <PricingTable
      plans={plans}
      billing={billing}
      onBillingChange={setBilling}
      seats={seats}
      onSeatsChange={setSeats}
      formatPrice={(amount, currency) => `${amount.toFixed(2)} ${currency}`}
    />
  )
}

export function Translated() {
  return (
    <SatinLabels
      labels={{
        pricingTableAnnual: 'Rocznie',
        pricingTableSaveUpTo: (percent: number) => `Do ${percent}% taniej`,
        pricingTableSeatsTotal: (total: string, seats: number, billing: PricingBilling) => `${total} · ${seats} · ${billing}`,
      }}
    >
      <PricingTable plans={plans} />
    </SatinLabels>
  )
}

export const labelSet: string = pricingTableLabels.pricingTableCompare

// @ts-expect-error plans are required
export const missingPlans = <PricingTable />

// @ts-expect-error billing is monthly or annual
export const badBilling: PricingTableProps['billing'] = 'weekly'

// @ts-expect-error a price needs both periods, or null
export const badPrice: PricingPlan = { id: 'x', name: 'X', price: { monthly: 10 } }

// @ts-expect-error comparison values are booleans or strings
export const badValue: PricingComparisonGroup = { label: 'A', rows: [{ label: 'B', values: { x: 3 } }] }
