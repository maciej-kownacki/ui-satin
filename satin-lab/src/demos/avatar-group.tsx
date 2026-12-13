import { Avatar, AvatarGroup, type AvatarSize, type AvatarTone } from '@uisatin/ui/avatar'
import { Badge } from '@uisatin/ui/badge'
import { Button } from '@uisatin/ui/button'
import { Card } from '@uisatin/ui/card'
import { Table, type Column } from '@uisatin/ui/table'
import { Showcase, type ShowcaseOption } from '../components/Showcase'

type Person = { initials: string; tone: AvatarTone; name: string }

const people: Person[] = [
  { initials: 'RC', tone: 'brand', name: 'Rosa Castillo' },
  { initials: 'AN', tone: 'sky', name: 'Anna Nowak' },
  { initials: 'JD', tone: 'green', name: 'Jonas Dahl' },
  { initials: 'EW', tone: 'amber', name: 'Emma Wright' },
  { initials: 'TS', tone: 'red', name: 'Tomás Silva' },
  { initials: 'LB', tone: 'fuchsia', name: 'Lena Brandt' },
  { initials: 'OP', tone: 'plum', name: 'Olu Peters' },
  { initials: 'MK', tone: 'neutral', name: 'Maciej Kownacki' },
  { initials: 'HS', tone: 'sky', name: 'Hana Sato' },
  { initials: 'DM', tone: 'green', name: 'Diego Moreno' },
  { initials: 'IF', tone: 'amber', name: 'Ines Ferreira' },
  { initials: 'KO', tone: 'brand', name: 'Kofi Owusu' },
]

const faces = (list: Person[], size?: AvatarSize, shape?: 'rounded') =>
  list.map((p) => <Avatar key={p.initials} initials={p.initials} tone={p.tone} name={p.name} size={size} shape={shape} />)

const peopleCode = (list: Person[]) =>
  `const people = [\n${list.map((p) => `  { initials: '${p.initials}', tone: '${p.tone}', name: '${p.name}' },`).join('\n')}\n] as const`

// ---- Sizes: a stack at 24, 32 and 40, and the rounded shape's cutout.

const sizesCode = `import { Avatar, AvatarGroup } from '@uisatin/ui/avatar'

${peopleCode(people.slice(0, 7))}

{[24, 32, 40].map((size) => (
  <AvatarGroup key={size} stack max={4} aria-label="Reviewers">
    {people.map((p) => (
      <Avatar key={p.initials} {...p} size={size} />
    ))}
  </AvatarGroup>
))}

<AvatarGroup stack max={4} aria-label="Reviewers">
  {people.map((p) => (
    <Avatar key={p.initials} {...p} shape="rounded" />
  ))}
</AvatarGroup>`

function Sizes() {
  const seven = people.slice(0, 7)
  return (
    <div className="flex flex-col items-start gap-6">
      {([24, 32, 40] as const).map((size) => (
        <AvatarGroup key={size} stack max={4} aria-label={`Reviewers, ${size}px`}>
          {faces(seven, size)}
        </AvatarGroup>
      ))}
      <AvatarGroup stack max={4} aria-label="Reviewers, rounded">
        {faces(seven, 32, 'rounded')}
      </AvatarGroup>
    </div>
  )
}

// ---- A deal card: who's on it, at a glance.

const deal = people.slice(0, 7)
const dealCode = `import { Avatar, AvatarGroup } from '@uisatin/ui/avatar'
import { Badge } from '@uisatin/ui/badge'
import { Card } from '@uisatin/ui/card'

${peopleCode(deal)}

<Card
  title="Northwind renewal"
  description="$48,000 a year · closes Dec 19"
  footer={
    <>
      <AvatarGroup stack max={3} aria-label="People on this deal">
        {people.map((p) => (
          <Avatar key={p.initials} {...p} size={24} />
        ))}
      </AvatarGroup>
      <span className="ms-auto text-sm text-text-muted">Updated 2 h ago</span>
    </>
  }
>
  <Badge tone="amber" className="self-start">Negotiation</Badge>
</Card>`

function Deal() {
  return (
    <Card
      title="Northwind renewal"
      description="$48,000 a year · closes Dec 19"
      footer={
        <>
          <AvatarGroup stack max={3} aria-label="People on this deal">
            {faces(deal, 24)}
          </AvatarGroup>
          <span className="ms-auto text-sm text-text-muted">Updated 2 h ago</span>
        </>
      }
    >
      <Badge tone="amber" className="self-start">
        Negotiation
      </Badge>
    </Card>
  )
}

// ---- A table row: the assignees column.

type Task = { id: string; task: string; due: string; assignees: Person[] }
const tasks: Task[] = [
  { id: 't1', task: 'Pricing page copy', due: 'Dec 14', assignees: people.slice(0, 2) },
  { id: 't2', task: 'Checkout redesign', due: 'Dec 18', assignees: people.slice(2, 8) },
  { id: 't3', task: 'Onboarding emails', due: 'Jan 6', assignees: people.slice(5, 9) },
  { id: 't4', task: 'Q1 roadmap review', due: 'Jan 9', assignees: people.slice(1, 12) },
]

const columns: Column<Task>[] = [
  { key: 'task', header: 'Task', width: 2 },
  { key: 'due', header: 'Due' },
  {
    key: 'assignees',
    header: 'Assignees',
    width: 1.4,
    cell: (row) => (
      <AvatarGroup stack max={3} aria-label={`Assignees of ${row.task}`}>
        {faces(row.assignees, 24)}
      </AvatarGroup>
    ),
  },
]

const tableCode = `import { Avatar, AvatarGroup } from '@uisatin/ui/avatar'
import { Table, type Column } from '@uisatin/ui/table'

const columns: Column<Task>[] = [
  { key: 'task', header: 'Task', width: 2 },
  { key: 'due', header: 'Due' },
  {
    key: 'assignees',
    header: 'Assignees',
    width: 1.4,
    cell: (row) => (
      // Four assignees show all four: one left over never becomes "+1".
      <AvatarGroup stack max={3} aria-label={\`Assignees of \${row.task}\`}>
        {row.assignees.map((p) => (
          <Avatar key={p.initials} {...p} size={24} />
        ))}
      </AvatarGroup>
    ),
  },
]

<Table label="Tasks" columns={columns} rows={tasks} />`

// ---- A page header: people in this doc.

const headerCode = `import { Avatar, AvatarGroup } from '@uisatin/ui/avatar'
import { Button } from '@uisatin/ui/button'

${peopleCode(people)}

<header className="flex items-center gap-4">
  <div className="me-auto flex flex-col gap-1">
    <h3 className="text-lg font-medium text-text-default">Q1 launch plan</h3>
    <p className="text-sm text-text-muted">Edited by Rosa Castillo 4 min ago</p>
  </div>
  <AvatarGroup stack max={5} aria-label="People in this doc">
    {people.map((p) => (
      <Avatar key={p.initials} {...p} />
    ))}
  </AvatarGroup>
  <Button>Share</Button>
</header>`

function Header() {
  return (
    <div className="flex w-[560px] max-w-full items-center gap-4 border-b border-border-default pb-4">
      <div className="me-auto flex min-w-0 flex-col gap-1">
        <h3 className="text-lg font-medium text-text-default">Q1 launch plan</h3>
        <p className="text-sm text-text-muted">Edited by Rosa Castillo 4 min ago</p>
      </div>
      <AvatarGroup stack max={5} aria-label="People in this doc">
        {faces(people)}
      </AvatarGroup>
      <Button>Share</Button>
    </div>
  )
}

export const options: ShowcaseOption[] = [
  { id: 'sizes', label: 'Sizes', code: sizesCode },
  { id: 'deal', label: 'Deal card', code: dealCode },
  { id: 'table', label: 'Assignees', code: tableCode },
  { id: 'header', label: 'Page header', code: headerCode },
]

export default function AvatarGroupDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return (
    <Showcase
      name="Avatar group"
      options={options}
      codeHtml={codeHtml}
      render={(id) =>
        id === 'deal' ? <Deal /> : id === 'table' ? <Table label="Tasks" columns={columns} rows={tasks} className="w-[560px] max-w-full" /> : id === 'header' ? <Header /> : <Sizes />
      }
    />
  )
}
