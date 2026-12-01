import * as React from 'react'
import { Popover as PopoverPrimitive } from 'radix-ui'
import { ClockRotateRight } from 'iconoir-react'
import { Avatar } from '@uisatin/ui/avatar'
import { Dot, type DotTone } from '@uisatin/ui/dot'
import { Table, type Column, type Row } from '@uisatin/ui/table'
import { ChangeHistory, type ChangeHistoryEntry } from '@uisatin/pro/change-history'
import { Showcase, type ShowcaseOption } from '../components/Showcase'

const at = (day: number, h: number, m: number) => new Date(2026, 10, day, h, m)
const arash = { name: 'Arash Barbery' }
const rajesh = { name: 'Rajesh Kumar', avatar: <img alt="" src="/people/rajesh.png" className="size-4 rounded-full object-cover" /> }
const tara = { name: 'Tara Mendes', avatar: <Avatar initials="TM" tone="plum" size={16} /> }
const sofia = { name: 'Sofia Reyes', avatar: <Avatar initials="SR" tone="amber" size={16} /> }

type Field = 'stage' | 'salary' | 'location'
type Candidate = Row & {
  name: string
  stage: [string, DotTone]
  salary: string
  location: string
  owner: string
  /** Only the cells someone changed have a history. */
  history: Partial<Record<Field, ChangeHistoryEntry[]>>
}

const rows: Candidate[] = [
  { id: 'lena', name: 'Lena Fischer', stage: ['Interview', 'sky'], salary: '€7,000 / mo', location: 'Berlin', owner: 'Arash Barbery', history: {} },
  {
    id: 'tom',
    name: 'Tom Novak',
    stage: ['Screening', 'plum'],
    salary: '€6,500 / mo',
    location: 'Prague',
    owner: 'Rajesh Kumar',
    history: {
      location: [
        { id: 'l2', actor: rajesh, at: at(27, 14, 2), label: 'Location:', value: 'Prague', tone: null },
        { id: 'l1', actor: sofia, at: at(20, 9, 0), label: 'Location:', value: 'Remote, EU', tone: null },
      ],
    },
  },
  { id: 'ines', name: 'Ines Duarte', stage: ['Interview', 'sky'], salary: '€8,200 / mo', location: 'Lisbon', owner: 'Arash Barbery', history: {} },
  {
    id: 'tara',
    name: 'Tara Mendes',
    stage: ['Offer', 'green'],
    salary: '€9,000 / mo',
    location: 'Remote, EU',
    owner: 'Arash Barbery',
    history: {
      stage: [
        { id: 'offer', actor: arash, at: at(30, 9, 24), label: 'Stage:', value: 'Offer', tone: 'green' },
        { id: 'interview', actor: rajesh, at: at(21, 11, 40), label: 'Stage:', value: 'Interview', tone: 'sky' },
        { id: 'screening', actor: sofia, at: at(17, 8, 50), label: 'Stage:', value: 'Screening', tone: 'plum' },
        { id: 'applied', actor: tara, at: at(16, 21, 7), label: 'Stage:', value: 'Applied', tone: 'fuchsia' },
      ],
      salary: [
        { id: 's2', actor: rajesh, at: at(28, 16, 5), label: 'Salary:', value: '€9,000', tone: null },
        { id: 's1', actor: tara, at: at(16, 21, 7), label: 'Salary:', value: '€8,000–10,000', tone: null },
      ],
    },
  },
  { id: 'omar', name: 'Omar Haddad', stage: ['Applied', 'fuchsia'], salary: '€6,000 / mo', location: 'Remote, EU', owner: 'Rajesh Kumar', history: {} },
]

/** Each change strikes out the value before it: the next, older entry. */
const withPrevious = (entries: ChangeHistoryEntry[]) => entries.map((e, i) => ({ ...e, previous: entries[i + 1]?.value }))

const fieldName: Record<Field, string> = { stage: 'Stage', salary: 'Salary', location: 'Location' }

/**
 * A changed cell: its value, then a history glyph that opens the cell's Change history above it.
 * The card stays the card it is on the page, lifted with the popover's float shadow.
 */
function Changed({ row, field, children }: { row: Candidate; field: Field; children: React.ReactNode }) {
  const history = row.history[field]
  const entries = history && withPrevious(history)
  if (!entries) return <>{children}</>
  return (
    <span className="flex min-w-0 items-center gap-1">
      <span className="min-w-0 truncate">{children}</span>
      <PopoverPrimitive.Root defaultOpen={row.id === 'tara' && field === 'stage'}>
        <PopoverPrimitive.Trigger
          aria-label={`${fieldName[field]} history, ${entries.length} changes`}
          className="grid size-5 shrink-0 place-items-center rounded-sm text-text-subtle transition-colors duration-(--duration-fast) ease-(--ease-out) satin-hover:bg-bg-hover satin-hover:text-text-default focus-visible:outline-none satin-focus:[box-shadow:0_0_0_2px_var(--action-focus-ring)] data-[state=open]:bg-bg-hover data-[state=open]:text-text-default"
        >
          <ClockRotateRight width={14} height={14} strokeWidth={1.75} aria-hidden />
        </PopoverPrimitive.Trigger>
        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Content
            side="top"
            align="start"
            sideOffset={6}
            collisionPadding={8}
            // The docs page opens Tara's stage on load: keep focus where the reader is.
            onOpenAutoFocus={(e) => e.preventDefault()}
            className="z-50 origin-(--radix-popover-content-transform-origin) focus-visible:outline-none data-[state=open]:animate-[satin-enter_var(--duration-base)_var(--ease-out)]"
          >
            <ChangeHistory
              entries={entries}
              title={`${fieldName[field]} · ${row.name}`}
              titleAs="h4"
              className="bg-bg-popover [box-shadow:0_4px_6px_-4px_var(--effect-shadow-float-contact),0_10px_15px_-3px_var(--effect-shadow-float-contact),0_2px_20px_0_var(--effect-shadow-float)]"
            />
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
    </span>
  )
}

const columns: Column<Candidate>[] = [
  { key: 'name', header: 'Candidate', width: 1.6 },
  {
    key: 'stage',
    header: 'Stage',
    width: 1.3,
    cell: (row) => (
      <Changed row={row} field="stage">
        <span className="inline-flex items-center gap-1">
          <Dot tone={row.stage[1]} />
          {row.stage[0]}
        </span>
      </Changed>
    ),
  },
  { key: 'salary', header: 'Salary', width: 1.4, cell: (row) => <Changed row={row} field="salary">{row.salary}</Changed> },
  { key: 'location', header: 'Location', width: 1.3, cell: (row) => <Changed row={row} field="location">{row.location}</Changed> },
  { key: 'owner', header: 'Owner', width: 1.4 },
]

const code = `import { Popover } from 'radix-ui'
import { ClockRotateRight } from 'iconoir-react'
import { Table, type Column } from '@uisatin/ui/table'
import { ChangeHistory, type ChangeHistoryEntry } from '@uisatin/pro/change-history'

// A changed cell: the value, then a history glyph that opens the cell's history above it.
function Changed({ field, entries, children }: { field: string; entries?: ChangeHistoryEntry[]; children: React.ReactNode }) {
  if (!entries) return children
  return (
    <span className="flex min-w-0 items-center gap-1">
      <span className="min-w-0 truncate">{children}</span>
      <Popover.Root>
        <Popover.Trigger
          aria-label={\`\${field} history, \${entries.length} changes\`}
          className="grid size-5 place-items-center rounded-sm text-text-subtle hover:bg-bg-hover hover:text-text-default"
        >
          <ClockRotateRight width={14} height={14} strokeWidth={1.75} aria-hidden />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content side="top" align="start" sideOffset={6} collisionPadding={8} className="z-50">
            {/* The card, on the popover surface with its float shadow. */}
            <ChangeHistory entries={entries} title={\`\${field} · \${candidate.name}\`} titleAs="h4" className="bg-bg-popover shadow-lg" />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </span>
  )
}

const columns: Column<Candidate>[] = [
  { key: 'name', header: 'Candidate' },
  { key: 'stage', header: 'Stage', cell: (row) => <Changed field="Stage" entries={row.history.stage}><StageDot stage={row.stage} /></Changed> },
  { key: 'salary', header: 'Salary', cell: (row) => <Changed field="Salary" entries={row.history.salary}>{row.salary}</Changed> },
  { key: 'location', header: 'Location', cell: (row) => <Changed field="Location" entries={row.history.location}>{row.location}</Changed> },
  { key: 'owner', header: 'Owner' },
]

export function Candidates() {
  return <Table label="Candidates" columns={columns} rows={candidates} />
}`

export const options: ShowcaseOption[] = [{ id: 'table', label: 'In a table', code }]

export default function ChangeHistoryTableDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return (
    <Showcase
      name="Change history in a table"
      options={options}
      codeHtml={codeHtml}
      render={() => (
        <div className="w-[640px] max-w-full self-end pb-6">
          <Table label="Candidates" columns={columns} rows={rows} />
        </div>
      )}
    />
  )
}
