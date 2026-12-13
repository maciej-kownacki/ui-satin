import * as React from 'react'
import { PricingTable, type PricingBilling, type PricingComparisonGroup, type PricingPlan } from '@uisatin/pro/pricing-table'
import { Toaster, toast } from '@uisatin/ui/toast'
import { Showcase, combos, comboId, type ShowcaseControl, type ShowcaseOption } from '../components/Showcase'

// ---- Acme's upgrade page, inside a pretend app window: a sticky "Settings / Billing" bar (48px,
// which the comparison's header sticks under), then the plans. The customer is on Starter or on
// Pro, billed monthly. Picking a plan moves them onto it and a toast says what it costs.

const plans: PricingPlan[] = [
  {
    id: 'starter',
    name: 'Starter',
    description: 'For one person trying things out',
    price: { monthly: 0, annual: 0 },
    features: ['Up to 3 projects', '1 GB of storage', 'Community support'],
  },
  {
    id: 'pro',
    name: 'Pro',
    description: 'For freelancers who ship every week',
    price: { monthly: 20, annual: 16 },
    recommended: true,
    basePlan: 'starter',
    features: ['Unlimited projects', '50 GB of storage', '30 days of version history', 'Email support'],
  },
  {
    id: 'team',
    name: 'Team',
    description: 'For teams working in shared spaces',
    price: { monthly: 15, annual: 12 },
    perSeat: true,
    minSeats: 3,
    maxSeats: 50,
    basePlan: 'pro',
    features: ['Shared workspaces', 'Roles and permissions', 'A year of version history', 'Priority support'],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    description: 'For companies with security reviews',
    price: null,
    basePlan: 'team',
    features: ['Single sign-on and SCIM', 'Unlimited audit log', '99.9% uptime SLA', 'A named success manager'],
  },
]

const comparison: PricingComparisonGroup[] = [
  {
    label: 'Workspace',
    rows: [
      { label: 'Projects', values: { starter: '3', pro: 'Unlimited', team: 'Unlimited', enterprise: 'Unlimited' } },
      { label: 'Storage', values: { starter: '1 GB', pro: '50 GB', team: '1 TB', enterprise: 'Custom' } },
      {
        label: 'Version history',
        tooltip: 'Restore any earlier version of a file',
        values: { starter: '7 days', pro: '30 days', team: '1 year', enterprise: 'Unlimited' },
      },
      { label: 'Custom domains', values: { starter: false, pro: true, team: true, enterprise: true } },
    ],
  },
  {
    label: 'Collaboration',
    rows: [
      { label: 'Comments and mentions', values: { starter: true, pro: true, team: true, enterprise: true } },
      { label: 'Guests', values: { starter: false, pro: '5', team: 'Unlimited', enterprise: 'Unlimited' } },
      { label: 'Shared workspaces', values: { starter: false, pro: false, team: true, enterprise: true } },
      { label: 'Roles and permissions', values: { starter: false, pro: false, team: true, enterprise: true } },
    ],
  },
  {
    label: 'Security',
    rows: [
      { label: 'Two-factor authentication', values: { starter: true, pro: true, team: true, enterprise: true } },
      {
        label: 'Single sign-on',
        tooltip: 'Sign in through your company’s identity provider',
        values: { starter: false, pro: false, team: false, enterprise: true },
      },
      {
        label: 'SCIM provisioning',
        tooltip: 'People join and leave with your directory',
        values: { starter: false, pro: false, team: false, enterprise: true },
      },
      { label: 'Audit log', values: { starter: false, pro: false, team: '90 days', enterprise: 'Unlimited' } },
    ],
  },
  {
    label: 'Support',
    rows: [
      { label: 'Help center', values: { starter: true, pro: true, team: true, enterprise: true } },
      { label: 'Email support', values: { starter: false, pro: true, team: true, enterprise: true } },
      { label: 'Priority support', values: { starter: false, pro: false, team: true, enterprise: true } },
      {
        label: 'Uptime SLA',
        tooltip: 'Uptime we commit to in the contract',
        values: { starter: false, pro: false, team: false, enterprise: '99.9%' },
      },
    ],
  },
]

export const controls: ShowcaseControl[] = [
  {
    id: 'current',
    label: 'Customer on',
    items: [
      { value: 'starter', label: 'Starter' },
      { value: 'pro', label: 'Pro, monthly' },
    ],
  },
]

const code = (current: string) => `import { PricingTable, type PricingPlan } from '@uisatin/pro/pricing-table'

const plans: PricingPlan[] = [
  { id: 'starter', name: 'Starter', price: { monthly: 0, annual: 0 }, features: ['Up to 3 projects'] },
  // Prices are per month; annual is the monthly price when billed yearly.
  { id: 'pro', name: 'Pro', price: { monthly: 20, annual: 16 }, recommended: true, basePlan: 'starter', features: ['Unlimited projects'] },
  // Per seat: the card gets a Seats field, held between 3 and 50, and a total.
  { id: 'team', name: 'Team', price: { monthly: 15, annual: 12 }, perSeat: true, minSeats: 3, maxSeats: 50, basePlan: 'pro', features: ['Shared workspaces'] },
  // No price: "Custom" and "Contact sales".
  { id: 'enterprise', name: 'Enterprise', price: null, basePlan: 'team', features: ['Single sign-on and SCIM'] },
]

export function Upgrade({ workspace }: { workspace: Workspace }) {
  return (
    <PricingTable
      plans={plans}
      currentPlan="${current}"
      currentBilling="monthly"
      defaultSeats={workspace.members}
      comparison={comparison} // groups of { label, tooltip?, values: { [planId]: true | false | '90 days' } }
      stickyOffset={48} // the app's header
      onSelect={(planId, { billing, seats }) =>
        planId === 'enterprise' ? openSalesForm() : checkout.start({ planId, billing, seats })
      }
    />
  )
}`

export const options: ShowcaseOption[] = combos(controls).map((v) => ({
  id: comboId(controls, v),
  label: v.current === 'pro' ? 'on Pro, monthly' : 'on Starter',
  code: code(v.current),
}))

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

function Preview({ v }: { v: Record<string, string> }) {
  const [current, setCurrent] = React.useState<{ plan: string; billing: PricingBilling }>({ plan: v.current, billing: 'monthly' })
  const [seats, setSeats] = React.useState(5)
  React.useEffect(() => () => toast.dismiss(), [])

  const select = (planId: string, { billing, seats: picked }: { billing: PricingBilling; seats?: number }) => {
    const plan = plans.find((p) => p.id === planId)!
    if (!plan.price) {
      toast('Sales will be in touch', { intent: 'info', description: 'We’ll email you within one working day to set up Enterprise.' })
      return
    }
    const each = plan.price[billing] * (picked ?? 1)
    const period = billing === 'annual' ? `${money.format(each * 12)} a year` : `${money.format(each)} a month`
    const downgrade = plans.findIndex((p) => p.id === planId) < plans.findIndex((p) => p.id === current.plan)
    setCurrent({ plan: planId, billing })
    toast(downgrade ? `You’ll move to ${plan.name}` : `You’re on ${plan.name}`, {
      intent: 'success',
      description: downgrade
        ? 'At the end of this billing period. Your projects stay as they are.'
        : `${period}${picked ? ` for ${picked} seats` : ''}, charged today and prorated.`,
    })
  }

  return (
    <div className="relative w-full">
      <div className="h-[600px] overflow-y-auto rounded-xl border border-border-subtle bg-bg-canvas">
        <div className="sticky top-0 z-10 flex h-12 items-center gap-1.5 border-b border-border-subtle bg-bg-canvas px-5 text-sm">
          <span className="text-text-muted">Settings</span>
          <span aria-hidden className="text-text-subtle">/</span>
          <span className="font-medium text-text-default">Billing</span>
        </div>
        <div className="flex flex-col gap-6 px-5 pt-6 pb-8">
          <div className="flex flex-col gap-1">
            <p className="text-xl font-semibold text-text-default">Plans for Acme</p>
            <p className="text-body text-text-muted">5 people in the workspace. Change plans any time; we prorate the difference.</p>
          </div>
          <PricingTable
            plans={plans}
            currentPlan={current.plan}
            currentBilling={current.billing}
            seats={seats}
            onSeatsChange={setSeats}
            comparison={comparison}
            stickyOffset={48}
            onSelect={select}
          />
        </div>
      </div>
      <Toaster className="absolute inset-x-0 bottom-4 mx-auto w-[397px] max-w-full" />
    </div>
  )
}

export default function PricingTableDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return <Showcase name="Pricing table" options={options} codeHtml={codeHtml} controls={controls} align="top" render={(id, v) => <Preview key={id} v={v} />} />
}
