/* Type test, never run: ChangeHistory's entries, its props, ref, and its words in SatinLabels. */
import * as React from 'react'
import { SatinLabels } from '@uisatin/ui/labels'
import { ChangeHistory, ChangeHistoryItem, type ChangeHistoryEntry } from '../components/change-history'

const stage: ChangeHistoryEntry = { id: 'stage', actor: { name: 'Arash Barbery' }, at: '2026-11-30T09:24:00Z', label: 'Stage:', previous: 'Interview', value: 'Offer', tone: 'green' }
const noDot: ChangeHistoryEntry = { id: 'salary', actor: { name: 'Rajesh', avatar: <img alt="" src="/r.png" /> }, at: Date.now(), value: <b>€9,000</b>, tone: null }

// @ts-expect-error: an entry needs a value
const valueless: ChangeHistoryEntry = { id: 'x', actor: { name: 'A' }, at: 0 }

// @ts-expect-error: not a Dot tone
const wrongTone: ChangeHistoryEntry = { id: 'x', actor: { name: 'A' }, at: 0, value: 'B', tone: 'red' }

const ref = React.createRef<HTMLElement>()

export const card = <ChangeHistory ref={ref} entries={[stage, noDot]} title="Profile edits" count={4} formatTime={(d: Date) => d.toISOString()} className="w-80" />
export const noBadge = <ChangeHistory entries={[]} count={false} titleAs="h2" />
// @ts-expect-error: a heading from h2 to h4
export const badHeading = <ChangeHistory entries={[]} titleAs="div" />
// @ts-expect-error: count is a number or false
export const trueCount = <ChangeHistory entries={[]} count />
export function Folded() {
  const [open, setOpen] = React.useState(false)
  return <ChangeHistory entries={[stage, noDot]} expanded={open} onExpandedChange={setOpen} collapsedCount={2} maxVisible={4} />
}
export const neverFolds = <ChangeHistory entries={[]} collapsedCount={false} maxVisible={false} defaultExpanded />
// @ts-expect-error: collapsedCount is a number or false
export const badFold = <ChangeHistory entries={[]} collapsedCount="3" />
export const item = (
  <ol>
    <ChangeHistoryItem entry={stage} current />
  </ol>
)

export const translated = (
  <SatinLabels labels={{ changeHistory: 'Historia zmian', changeUpdated: 'Zmieniono:', changeCount: (n: number) => `${n} zmian`, noChanges: 'Brak zmian', showAllChanges: (n: number) => `Pokaż ${n}`, showFewerChanges: 'Mniej', changeFrom: 'z', changeTo: 'na' }}>
    {card}
  </SatinLabels>
)
