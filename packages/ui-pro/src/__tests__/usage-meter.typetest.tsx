/* Type test, never run: Usage meter's props (row, compact, unlimited), the group, its labels and its ref. */
import * as React from 'react'
import { SatinLabels } from '@uisatin/ui/labels'
import {
  UsageMeter,
  UsageMeterGroup,
  usageMeterLabels,
  usageStatus,
  type UsageMeterGroupProps,
  type UsageMeterProps,
  type UsageMeterStatus,
} from '../components/usage-meter'

const ref = React.createRef<HTMLDivElement>()
const now = new Date(2026, 11, 13)

export function Rows() {
  return (
    <UsageMeterGroup ref={ref} title="Acme Inc · Pro plan" period={{ start: new Date(2026, 10, 14), end: now }} footer={<button>Compare plans</button>}>
      <UsageMeter label="Seats" used={18} limit={20} unit={(n) => (n === 1 ? 'seat' : 'seats')} action={<button>Add seats</button>} />
      <UsageMeter label="Storage" used={12.4} limit={50} format={(n) => `${n} GB`} resetsAt={new Date(2027, 0, 1)} now={now} description="Files and uploads" />
      <UsageMeter label="Monthly runs" used={1000} limit={1000} unit="runs" thresholds={{ warn: 0.75, over: 1 }} />
      <UsageMeter label="API requests" used={1200} limit={null} />
    </UsageMeterGroup>
  )
}

export function Compact() {
  return (
    <>
      <UsageMeter ref={ref} variant="compact" label="AI credits" used={8420} limit={10000} href="/billing" />
      <UsageMeter variant="compact" label="AI credits" used={8420} limit={10000} onClick={(e: React.MouseEvent<HTMLElement>) => e.currentTarget} />
    </>
  )
}

export function Translated() {
  return (
    <SatinLabels
      labels={{
        usageMeterNearing: 'Blisko limitu',
        usageMeterAmount: (used: string, limit: string) => `${used} z ${limit}`,
        usageMeterValueText: ({ percent, label }) => `${label}: ${percent}`,
      }}
    >
      <UsageMeter label="Miejsca" used={18} limit={20} />
    </SatinLabels>
  )
}

export const labelSet: string = usageMeterLabels.usageMeterReached
export const status: UsageMeterStatus = usageStatus(18, 20)
export const groupTitle: UsageMeterGroupProps['title'] = 'Usage'

// @ts-expect-error label is a string: it names the bar
export const nodeLabel = <UsageMeter label={<b>Seats</b>} used={1} limit={2} />

// @ts-expect-error limit is required; null is unlimited
export const missingLimit = <UsageMeter label="Seats" used={1} />

// @ts-expect-error variant is row or compact
export const badVariant: UsageMeterProps['variant'] = 'bar'

// @ts-expect-error the group's period is a start and an end
export const badPeriod: UsageMeterGroupProps['period'] = { start: now }
