import * as React from 'react'
import { Plus, Refresh } from 'iconoir-react'
import { UsageMeter, UsageMeterGroup } from '@uisatin/pro/usage-meter'
import { Button } from '@uisatin/ui/button'
import { Toaster, toast } from '@uisatin/ui/toast'
import { Showcase, type ShowcaseOption } from '../components/Showcase'

// ---- Acme's Plan & billing page on December 13: the usage of the period, two meters nearing
// their limits, one at it, one healthy and one unlimited. The compact variant (a sidebar footer)
// is in the code sample below, not on the stage. "Add 10% usage" moves every limited meter on by a tenth
// of its limit, to watch the states change; Reset puts them back.

const NOW = new Date(2026, 11, 13)
const PERIOD = { start: new Date(2026, 10, 14), end: NOW }
const RESETS = new Date(2027, 0, 1)

const BASE = { seats: 18, credits: 8420, storage: 12.4, runs: 1000 }
const LIMITS = { seats: 20, credits: 10000, storage: 50, runs: 1000 }

const seats = (n: number) => (n === 1 ? 'seat' : 'seats')
const gb = (n: number) => `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(n)} GB`

const code = `import { UsageMeter, UsageMeterGroup } from '@uisatin/pro/usage-meter'
import { Button } from '@uisatin/ui/button'

const now = new Date() // pass today; the meters don't read the clock in render

export function Usage({ usage, period }: { usage: Usage; period: { start: Date; end: Date } }) {
  return (
    <UsageMeterGroup title="Acme Inc · Pro plan" period={period} footer={<Button variant="secondary">Compare plans</Button>}>
      {/* Nearing from 80%: amber, a "Nearing limit" badge and the action. */}
      <UsageMeter
        label="Seats"
        used={usage.seats}
        limit={20}
        unit={(n) => (n === 1 ? 'seat' : 'seats')}
        action={<Button size="xs" variant="secondary">Add seats</Button>}
      />
      <UsageMeter label="AI credits" used={usage.credits} limit={10_000} unit="credits" resetsAt={period.end} now={now} />
      {/* format writes both sides: "12.4 GB of 50 GB". */}
      <UsageMeter label="Storage" used={usage.storageGb} limit={50} format={(n) => \`\${n} GB\`} />
      {/* At 100%: red, full, "Limit reached"; past it "Over by 3 runs". */}
      <UsageMeter label="Monthly runs" used={usage.runs} limit={1_000} unit="runs" action={<Button size="xs">Upgrade</Button>} />
      {/* null is unlimited: the amount and "Unlimited", no bar. */}
      <UsageMeter label="API requests" used={usage.requests} limit={null} unit="requests" />
    </UsageMeterGroup>
  )
}

// In a 240px sidebar footer: one line and a 4px bar; the Tooltip has the full numbers.
export function SidebarUsage({ credits }: { credits: number }) {
  return <UsageMeter variant="compact" label="AI credits" used={credits} limit={10_000} unit="credits" href="/settings/billing" />
}`

export const options: ShowcaseOption[] = [{ id: 'overview', label: 'Usage overview', code }]

function Preview() {
  // How many tenths of each limit have been added on top of the base usage, five at most. The
  // buttons turn aria-disabled at the ends, so focus stays on them.
  const [steps, setSteps] = React.useState(0)
  React.useEffect(() => () => toast.dismiss(), [])
  const used = (key: keyof typeof BASE) => BASE[key] + (LIMITS[key] * steps) / 10
  const credits = Math.round(used('credits'))

  return (
    <div className="relative flex w-full flex-col items-stretch gap-6">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex items-center gap-2">
          <Button size="xs" variant="secondary" onClick={() => setSteps((s) => s + 1)} aria-disabled={steps >= 5}>
            <Plus aria-hidden />
            Add 10% usage
          </Button>
          <Button size="xs" variant="tertiary" onClick={() => setSteps(0)} aria-disabled={steps === 0}>
            <Refresh aria-hidden />
            Reset
          </Button>
        </div>
        <UsageMeterGroup
          title="Acme Inc · Pro plan"
          period={PERIOD}
          footer={
            <Button variant="secondary" onClick={() => toast('Plans would open here', { intent: 'info', description: 'Pro, Team and Enterprise side by side.' })}>
              Compare plans
            </Button>
          }
        >
          <UsageMeter
            label="Seats"
            used={Math.round(used('seats'))}
            limit={LIMITS.seats}
            unit={seats}
            action={
              <Button size="xs" variant="secondary" onClick={() => toast('Seat checkout would open here', { intent: 'info', description: 'Seats you add now are prorated to Jan 1.' })}>
                Add seats
              </Button>
            }
          />
          <UsageMeter
            label="AI credits"
            used={credits}
            limit={LIMITS.credits}
            unit="credits"
            resetsAt={RESETS}
            now={NOW}
            action={
              <Button size="xs" variant="secondary" onClick={() => toast('Credit packs would open here', { intent: 'info', description: '5,000 credits for $20, used before your monthly ones.' })}>
                Buy credits
              </Button>
            }
          />
          <UsageMeter label="Storage" used={used('storage')} limit={LIMITS.storage} format={gb} />
          <UsageMeter
            label="Monthly runs"
            used={Math.round(used('runs'))}
            limit={LIMITS.runs}
            unit="runs"
            resetsAt={RESETS}
            now={NOW}
            action={
              <Button size="xs" onClick={() => toast('Upgrade would open here', { intent: 'info', description: 'Team includes 10,000 runs a month.' })}>
                Upgrade
              </Button>
            }
          />
          <UsageMeter label="API requests" used={1284312} limit={null} unit="requests" />
        </UsageMeterGroup>
      </div>
      <Toaster className="absolute inset-x-0 bottom-4 mx-auto w-[397px] max-w-full" />
    </div>
  )
}

export default function UsageMeterDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return <Showcase name="Usage meter" options={options} codeHtml={codeHtml} align="top" render={() => <Preview />} />
}
