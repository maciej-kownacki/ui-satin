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

/** Tara Mendes, a candidate, from application to offer: stages, salary, location and the interviewer. */
const candidate: Scenario = {
  title: 'Change history',
  entries: [
    { id: 'offer', actor: { name: 'Arash Barbery' }, at: at(30, 9, 24), label: 'Stage:', previous: 'Interview', value: 'Offer', tone: 'green' },
    { id: 'salary', actor: { name: 'Rajesh Kumar', avatar: photo('/people/rajesh.png') }, at: at(28, 16, 5), label: 'Salary:', previous: '€7,000–9,000', value: '€8,000–10,000', tone: null },
    { id: 'interviewer', actor: { name: 'Rajesh Kumar', avatar: photo('/people/rajesh.png') }, at: at(24, 10, 15), label: 'Interviewer:', previous: 'Lena Fischer', value: 'Arash Barbery', tone: null },
    { id: 'interview', actor: { name: 'Rajesh Kumar', avatar: photo('/people/rajesh.png') }, at: at(21, 11, 40), label: 'Stage:', previous: 'Screening', value: 'Interview' },
    { id: 'location', actor: { name: 'Tara Mendes', avatar: <Avatar initials="TM" tone="plum" size={16} /> }, at: at(18, 19, 2), label: 'Location:', previous: 'Lisbon', value: 'Remote, EU', tone: null },
    { id: 'screening', actor: { name: 'Arash Barbery' }, at: at(17, 8, 50), label: 'Stage:', previous: 'Applied', value: 'Screening', tone: 'plum' },
  ],
  code: `const arash = { name: 'Arash Barbery' }
const rajesh = { name: 'Rajesh Kumar', avatar: <img alt="" src={rajeshPhoto} className="size-4 rounded-full" /> }
// The candidate edited her own profile: an Avatar in her tone.
const tara = { name: 'Tara Mendes', avatar: <Avatar initials="TM" tone="plum" size={16} /> }

// Tara Mendes's profile, newest first: the first entry is drawn as the current one,
// and \`previous\` is struck out before each new value.
const taraMendes: ChangeHistoryEntry[] = [
  { id: 'offer', actor: arash, at: '2026-11-30T09:24', label: 'Stage:', previous: 'Interview', value: 'Offer', tone: 'green' },
  // tone={null}: an amount, a person or a place has no status colour.
  { id: 'salary', actor: rajesh, at: '2026-11-28T16:05', label: 'Salary:', previous: '€7,000–9,000', value: '€8,000–10,000', tone: null },
  { id: 'interviewer', actor: rajesh, at: '2026-11-24T10:15', label: 'Interviewer:', previous: 'Lena Fischer', value: 'Arash Barbery', tone: null },
  // No tone: the dot is sky.
  { id: 'interview', actor: rajesh, at: '2026-11-21T11:40', label: 'Stage:', previous: 'Screening', value: 'Interview' },
  { id: 'location', actor: tara, at: '2026-11-18T19:02', label: 'Location:', previous: 'Lisbon', value: 'Remote, EU', tone: null },
  { id: 'screening', actor: arash, at: '2026-11-17T08:50', label: 'Stage:', previous: 'Applied', value: 'Screening', tone: 'plum' },
]`,
}

/** A deal: its amount, close date and stage moved, and the sales lead handed it to a new owner. */
const deal: Scenario = {
  title: 'Deal history',
  entries: [
    { id: 'stage-2', actor: { name: 'Lena Fischer', avatar: <Avatar initials="LF" tone="fuchsia" size={16} /> }, at: at(30, 10, 12), label: 'Stage:', previous: 'Proposal', value: 'Negotiation', tone: 'green' },
    { id: 'amount-2', actor: { name: 'Lena Fischer', avatar: <Avatar initials="LF" tone="fuchsia" size={16} /> }, at: at(30, 10, 9), label: 'Amount:', previous: '€42,000', value: '€48,000', tone: null },
    { id: 'close', actor: { name: 'Lena Fischer', avatar: <Avatar initials="LF" tone="fuchsia" size={16} /> }, at: at(28, 15, 30), label: 'Close date:', previous: '12 Dec 2026', value: '19 Dec 2026', tone: null },
    { id: 'owner', actor: { name: 'Laura Romero', avatar: <Avatar initials="LR" tone="amber" size={16} /> }, at: at(27, 8, 0), label: 'Owner:', previous: 'Tom Novak', value: 'Lena Fischer', tone: null },
    { id: 'stage-1', actor: { name: 'Tom Novak' }, at: at(25, 14, 34), label: 'Stage:', previous: 'Qualified', value: 'Proposal', tone: 'sky' },
    { id: 'amount-1', actor: { name: 'Tom Novak' }, at: at(25, 14, 30), label: 'Amount:', value: '€42,000', tone: null },
  ],
  code: `// The sales lead reassigned the deal: an Avatar in her tone.
const laura = { name: 'Laura Romero', avatar: <Avatar initials="LR" tone="amber" size={16} /> }
const lena = { name: 'Lena Fischer', avatar: <Avatar initials="LF" tone="fuchsia" size={16} /> }
// No avatar: the initials, TN, in neutral.
const tom = { name: 'Tom Novak' }

// A stage has a colour; amounts, dates and owners don't, so no dot.
const acmeRenewal: ChangeHistoryEntry[] = [
  { id: 'stage-2', actor: lena, at: '2026-11-30T10:12', label: 'Stage:', previous: 'Proposal', value: 'Negotiation', tone: 'green' },
  { id: 'amount-2', actor: lena, at: '2026-11-30T10:09', label: 'Amount:', previous: '€42,000', value: '€48,000', tone: null },
  { id: 'close', actor: lena, at: '2026-11-28T15:30', label: 'Close date:', previous: '12 Dec 2026', value: '19 Dec 2026', tone: null },
  { id: 'owner', actor: laura, at: '2026-11-27T08:00', label: 'Owner:', previous: 'Tom Novak', value: 'Lena Fischer', tone: null },
  { id: 'stage-1', actor: tom, at: '2026-11-25T14:34', label: 'Stage:', previous: 'Qualified', value: 'Proposal', tone: 'sky' },
  // The first amount: nothing before it, so no previous.
  { id: 'amount-1', actor: tom, at: '2026-11-25T14:30', label: 'Amount:', value: '€42,000', tone: null },
]`,
}

/** A contract: Draft, In review, back to Draft with changes, In review again, Approved. */
const document: Scenario = {
  title: 'Status history',
  entries: [
    { id: 'approved', actor: { name: 'Ines Duarte' }, at: at(29, 17, 45), label: 'Status:', previous: 'In review', value: 'Approved', tone: 'green' },
    { id: 'review-2', actor: { name: 'Tom Novak' }, at: at(29, 9, 10), label: 'Status:', previous: 'Changes requested', value: 'In review', tone: 'sky' },
    { id: 'changes', actor: { name: 'Ines Duarte' }, at: at(27, 16, 20), label: 'Status:', previous: 'In review', value: 'Changes requested', tone: 'fuchsia' },
    { id: 'review-1', actor: { name: 'Tom Novak' }, at: at(26, 11, 5), label: 'Status:', previous: 'Draft', value: 'In review', tone: 'sky' },
    { id: 'reviewer', actor: { name: 'Tom Novak' }, at: at(26, 11, 4), label: 'Reviewer:', value: 'Ines Duarte', tone: null },
    { id: 'draft', actor: { name: 'Tom Novak' }, at: at(24, 13, 2), label: 'Status:', value: 'Draft', tone: 'plum' },
  ],
  code: `const ines = { name: 'Ines Duarte' }
const tom = { name: 'Tom Novak' }

// One field through its statuses, there and back: the tone says which status it is.
const contractStatus: ChangeHistoryEntry[] = [
  { id: 'approved', actor: ines, at: '2026-11-29T17:45', label: 'Status:', previous: 'In review', value: 'Approved', tone: 'green' },
  { id: 'review-2', actor: tom, at: '2026-11-29T09:10', label: 'Status:', previous: 'Changes requested', value: 'In review', tone: 'sky' },
  { id: 'changes', actor: ines, at: '2026-11-27T16:20', label: 'Status:', previous: 'In review', value: 'Changes requested', tone: 'fuchsia' },
  { id: 'review-1', actor: tom, at: '2026-11-26T11:05', label: 'Status:', previous: 'Draft', value: 'In review', tone: 'sky' },
  { id: 'reviewer', actor: tom, at: '2026-11-26T11:04', label: 'Reviewer:', value: 'Ines Duarte', tone: null },
  { id: 'draft', actor: tom, at: '2026-11-24T13:02', label: 'Status:', value: 'Draft', tone: 'plum' },
]`,
}

const scenarios: Record<string, Scenario> = { candidate, deal, document }

function code(v: Record<string, string>) {
  const s = scenarios[v.record]
  const name = { candidate: 'taraMendes', deal: 'acmeRenewal', document: 'contractStatus' }[v.record]
  const avatar = v.record !== 'document' ? `import { Avatar } from '@uisatin/ui/avatar'\n` : ''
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
      // Top-aligned, so Show all grows the card downward.
      align="top"
      render={(_, v) => {
        const s = scenarios[v.record]
        return <ChangeHistory entries={s.entries} title={s.title === 'Change history' ? undefined : s.title} count={v.count === 'on' ? undefined : false} />
      }}
    />
  )
}
