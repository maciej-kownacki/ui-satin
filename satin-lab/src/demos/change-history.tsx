import * as React from 'react'
import { Avatar } from '@uisatin/ui/avatar'
import { ChangeHistory, type ChangeHistoryEntry } from '@uisatin/pro/change-history'
import { Showcase, combos, comboId, type ShowcaseControl, type ShowcaseOption } from '../components/Showcase'

export const controls: ShowcaseControl[] = [
  {
    id: 'record',
    label: 'Record',
    items: [
      { value: 'candidate', label: 'Candidate' },
      { value: 'deal', label: 'Deal' },
      { value: 'document', label: 'Document' },
    ],
  },
  { id: 'count', label: 'Count', type: 'switch', default: 'on' },
]

const photo = (src: string) => <img alt="" src={src} className="size-4 rounded-full object-cover" />

// Times are local, so the docs read "30 Nov 2026 09:24" wherever they are opened.
const at = (day: number, h: number, m: number) => new Date(2026, 10, day, h, m)

type Scenario = { title: string; entries: ChangeHistoryEntry[]; code: string }

/** Tara Mendes, a candidate: her stage moved to Interview, then her salary expectation went up, then Offer. */
const candidate: Scenario = {
  title: 'Change history',
  entries: [
    { id: 'offer', actor: { name: 'Arash Barbery' }, at: at(30, 9, 24), label: 'Stage:', value: 'Offer', tone: 'green' },
    { id: 'salary', actor: { name: 'Rajesh Kumar', avatar: photo('/people/rajesh.png') }, at: at(28, 16, 5), label: 'Salary:', value: '€8,000–10,000 / mo', tone: null },
    { id: 'interview', actor: { name: 'Rajesh Kumar', avatar: photo('/people/rajesh.png') }, at: at(21, 11, 40), label: 'Stage:', value: 'Interview' },
  ],
  code: `const rajesh = { name: 'Rajesh Kumar', avatar: <img alt="" src={rajeshPhoto} className="size-4 rounded-full" /> }

// Tara Mendes's profile, newest first: the first entry is drawn as the current one.
const taraMendes: ChangeHistoryEntry[] = [
  { id: 'offer', actor: { name: 'Arash Barbery' }, at: '2026-11-30T09:24', label: 'Stage:', value: 'Offer', tone: 'green' },
  // tone={null}: an amount has no status colour.
  { id: 'salary', actor: rajesh, at: '2026-11-28T16:05', label: 'Salary:', value: '€8,000–10,000 / mo', tone: null },
  // No tone: the dot is sky.
  { id: 'interview', actor: rajesh, at: '2026-11-21T11:40', label: 'Stage:', value: 'Interview' },
]`,
}

/** A deal: its amount went up twice, and the routing rule handed it to a new owner in between. */
const deal: Scenario = {
  title: 'Deal history',
  entries: [
    { id: 'amount-2', actor: { name: 'Lena Fischer', avatar: <Avatar initials="LF" tone="fuchsia" size={16} /> }, at: at(30, 10, 12), label: 'Amount:', value: '€48,000', tone: null },
    { id: 'owner', actor: { name: 'Lead routing', avatar: <Avatar initials="LR" tone="brand" size={16} shape="rounded" /> }, at: at(27, 8, 0), label: 'Owner:', value: 'Lena Fischer', tone: null },
    { id: 'amount-1', actor: { name: 'Tom Novak' }, at: at(25, 14, 30), label: 'Amount:', value: '€42,000', tone: null },
  ],
  code: `// An automation is an actor like a person: a name and, here, a rounded Avatar in brand.
const routing = { name: 'Lead routing', avatar: <Avatar initials="LR" tone="brand" size={16} shape="rounded" /> }
const lena = { name: 'Lena Fischer', avatar: <Avatar initials="LF" tone="fuchsia" size={16} /> }

// Amounts and owners carry no status colour, so no dot.
const acmeRenewal: ChangeHistoryEntry[] = [
  { id: 'amount-2', actor: lena, at: '2026-11-30T10:12', label: 'Amount:', value: '€48,000', tone: null },
  { id: 'owner', actor: routing, at: '2026-11-27T08:00', label: 'Owner:', value: 'Lena Fischer', tone: null },
  // No avatar: the initials, TN, in neutral.
  { id: 'amount-1', actor: { name: 'Tom Novak' }, at: '2026-11-25T14:30', label: 'Amount:', value: '€42,000', tone: null },
]`,
}

/** A contract: Draft, then In review, then Approved, each status in its own tone. */
const document: Scenario = {
  title: 'Status history',
  entries: [
    { id: 'approved', actor: { name: 'Ines Duarte' }, at: at(29, 17, 45), label: 'Status:', value: 'Approved', tone: 'green' },
    { id: 'review', actor: { name: 'Ines Duarte' }, at: at(29, 9, 10), label: 'Status:', value: 'In review', tone: 'sky' },
    { id: 'draft', actor: { name: 'Tom Novak' }, at: at(24, 13, 2), label: 'Status:', value: 'Draft', tone: 'plum' },
  ],
  code: `// One field through its statuses: the tone says which status it is.
const contractStatus: ChangeHistoryEntry[] = [
  { id: 'approved', actor: { name: 'Ines Duarte' }, at: '2026-11-29T17:45', label: 'Status:', value: 'Approved', tone: 'green' },
  { id: 'review', actor: { name: 'Ines Duarte' }, at: '2026-11-29T09:10', label: 'Status:', value: 'In review', tone: 'sky' },
  { id: 'draft', actor: { name: 'Tom Novak' }, at: '2026-11-24T13:02', label: 'Status:', value: 'Draft', tone: 'plum' },
]`,
}

const scenarios: Record<string, Scenario> = { candidate, deal, document }

function code(v: Record<string, string>) {
  const s = scenarios[v.record]
  const name = { candidate: 'taraMendes', deal: 'acmeRenewal', document: 'contractStatus' }[v.record]
  const avatar = v.record === 'deal' ? `import { Avatar } from '@uisatin/ui/avatar'\n` : ''
  const props = [
    `entries={${name}}`,
    s.title !== 'Change history' && `title="${s.title}"`,
    v.count === 'off' && '// No badge: the title alone.\n      count={false}',
  ].filter(Boolean)
  return `${avatar}import { ChangeHistory, type ChangeHistoryEntry } from '@uisatin/pro/change-history'

${s.code}

export function History() {
  return (
    <ChangeHistory
      ${props.join('\n      ')}
    />
  )
}`
}

export const options: ShowcaseOption[] = combos(controls).map((v) => ({
  id: comboId(controls, v),
  label: [scenarios[v.record].title, v.count === 'on' ? 'Count' : 'No count'].join(' · '),
  code: code(v),
}))

export default function ChangeHistoryDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return (
    <Showcase
      name="Change history"
      options={options}
      codeHtml={codeHtml}
      controls={controls}
      render={(_, v) => {
        const s = scenarios[v.record]
        return <ChangeHistory entries={s.entries} title={s.title === 'Change history' ? undefined : s.title} count={v.count === 'on' ? undefined : false} />
      }}
    />
  )
}
