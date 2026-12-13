import { Badge } from '@uisatin/ui/badge'
import { Button } from '@uisatin/ui/button'
import { CodeBlock } from '@uisatin/ui/code-block'
import { Input } from '@uisatin/ui/input'
import { Message } from '@uisatin/ui/message'
import { Table, type Column } from '@uisatin/ui/table'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@uisatin/pro/resizable'
import { Play } from 'iconoir-react'
import { Showcase, type ShowcaseOption } from '../components/Showcase'

// ---- The workspace: a query over its results | the assistant.

// Short lines and two result columns: the query pane is about 266px wide in a 623px frame, and
// neither the code nor the table should scroll sideways at the default layout.
const QUERY = `-- Q4 churn
select segment, rate
from q4_churn
order by rate desc;`

type Row = { id: string; segment: string; rate: number }
const ROWS: Row[] = [
  { id: 'smb', segment: 'SMB', rate: 9.0 },
  { id: 'startup', segment: 'Startup', rate: 6.6 },
  { id: 'mid', segment: 'Mid-market', rate: 3.5 },
  { id: 'ent', segment: 'Enterprise', rate: 1.5 },
]
const COLUMNS: Column<Row>[] = [
  { key: 'segment', header: 'Segment' },
  {
    key: 'rate',
    header: 'Churn rate',
    align: 'right',
    cell: (r) => (r.rate > 8 ? <Badge tone="red">{r.rate.toFixed(1)}%</Badge> : `${r.rate.toFixed(1)}%`),
  },
]

const workspaceCode = `import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@uisatin/pro/resizable'

export function Workspace() {
  return (
    <ResizablePanelGroup className="h-[480px] rounded-2xl border border-border-subtle">
      <ResizablePanel id="query" label="Query" defaultSize={60} minSize="264px">
        {/* A group inside a panel splits it the other way. */}
        <ResizablePanelGroup direction="vertical">
          <ResizablePanel id="editor" label="Editor" defaultSize={45} minSize={20}>
            <QueryEditor />
          </ResizablePanel>
          <ResizableHandle />
          <ResizablePanel id="results" defaultSize={55} minSize={20}>
            <Results />
          </ResizablePanel>
        </ResizablePanelGroup>
      </ResizablePanel>
      <ResizableHandle />
      <ResizablePanel id="assistant" label="Assistant" defaultSize={40} minSize="224px" maxSize={60}>
        <Assistant />
      </ResizablePanel>
    </ResizablePanelGroup>
  )
}`

/** The agent's mark: a window with a pointer at its corner (Satin's 16px grid, 1.25 stroke). */
function AgentIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M13.289 8.00001V3.8325C13.289 3.17489 12.7559 2.64178 12.0982 2.64178H3.76323C3.10561 2.64178 2.57251 3.17489 2.57251 3.8325V12.1675C2.57251 12.8251 3.10561 13.3582 3.76323 13.3582H7.93073" />
      <path
        d="M13.2169 10.9277C13.511 11.1087 13.4925 11.5487 13.1901 11.5832L11.6618 11.7564L10.9765 13.1329C10.8408 13.4062 10.4211 13.2722 10.3514 12.9341L9.60423 9.29284C9.54529 9.00707 9.80248 8.82727 10.0507 8.98028L13.2169 10.9277Z"
        fill="currentColor"
      />
    </svg>
  )
}

/*
 * Two columns sized to fit a 623px frame (the docs stage at a 1024px window) with nothing
 * clipped: the query pane at 60% (at least the 264px its table needs) and the assistant at 40%
 * (at least 224px, room for its field). Wider frames give the room to both.
 */
function Workspace() {
  return (
    <div className="h-[480px] w-[880px] max-w-full overflow-hidden rounded-2xl border border-border-subtle bg-bg-card">
      <ResizablePanelGroup>
        <ResizablePanel id="query" label="Query" defaultSize={60} minSize="264px">
          <ResizablePanelGroup direction="vertical">
            <ResizablePanel id="editor" label="Editor" defaultSize={45} minSize={20}>
              <div className="flex h-full flex-col gap-3 p-3">
                <div className="flex items-center gap-2">
                  <h3 className="me-auto truncate text-sm font-medium text-text-default">Q4 churn analysis</h3>
                  <Button size="xs" variant="secondary">
                    Save
                  </Button>
                  <Button size="xs">
                    <Play aria-hidden />
                    Run
                  </Button>
                </div>
                <CodeBlock code={QUERY} filename="q4-churn.sql" showActions={false} className="min-h-0 flex-1 overflow-auto" />
              </div>
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel id="results" label="Results" defaultSize={55} minSize={20}>
              <div className="flex h-full flex-col gap-2 overflow-auto p-3">
                <p className="text-xs text-text-muted">4 rows · 212 ms</p>
                <Table label="Q4 churn by segment" columns={COLUMNS} rows={ROWS} />
              </div>
            </ResizablePanel>
          </ResizablePanelGroup>
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel id="assistant" label="Assistant" defaultSize={40} minSize="224px" maxSize={60}>
          <aside aria-label="Assistant" className="flex h-full flex-col">
            <div className="flex items-center gap-2 px-4 pt-3 pb-2">
              <AgentIcon className="size-4 text-text-muted" />
              <h3 className="text-sm font-medium text-text-default">Assistant</h3>
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-4 py-2">
              <Message role="user">Why did SMB churn jump this quarter?</Message>
              <Message actions={false}>
                SMB churn is 9.0%, up from 5.8% in Q3. Most of it came in November, after the Starter price change.
              </Message>
            </div>
            <div className="p-3">
              <Input aria-label="Ask the assistant" placeholder="Ask about this" />
            </div>
          </aside>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  )
}

// ---- A plain split, one over the other.

const MAIL = [
  {
    id: 'a',
    from: 'Lena Fischer',
    subject: 'Renewal terms for Northwind',
    time: '9:41',
  },
  {
    id: 'b',
    from: 'Omar Haddad',
    subject: 'Re: Q4 churn numbers',
    time: '9:12',
  },
  {
    id: 'c',
    from: 'Billing',
    subject: 'Invoice #4821 paid',
    time: 'Yesterday',
  },
  {
    id: 'd',
    from: 'Priya Nair',
    subject: 'Interview loop for the data role',
    time: 'Yesterday',
  },
]

const splitCode = `import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@uisatin/pro/resizable'

// The inbox in px: four 36px rows and their padding, so no row is cut at the default split.
<ResizablePanelGroup direction="vertical" className="h-[320px] rounded-2xl border border-border-subtle">
  <ResizablePanel id="inbox" label="Inbox" defaultSize="156px" minSize="84px">
    <MessageList />
  </ResizablePanel>
  <ResizableHandle />
  <ResizablePanel id="reading" defaultSize={100} minSize={30}>
    <ReadingPane />
  </ResizablePanel>
</ResizablePanelGroup>`

function Split() {
  return (
    <div className="h-[320px] w-[560px] max-w-full overflow-hidden rounded-2xl border border-border-subtle bg-bg-card">
      <ResizablePanelGroup direction="vertical">
        {/* Four 36px rows and the list's 6px padding above and below: none cut at the default split. */}
        <ResizablePanel id="inbox" label="Inbox" defaultSize="156px" minSize="84px">
          <ul aria-label="Inbox" className="flex h-full flex-col overflow-auto p-1.5">
            {MAIL.map((m, i) => (
              <li
                key={m.id}
                className={
                  i === 1
                    ? 'flex items-center gap-3 rounded-lg bg-bg-selected px-3 py-2 text-sm'
                    : 'flex items-center gap-3 rounded-lg px-3 py-2 text-sm'
                }
              >
                <span className="w-28 shrink-0 truncate font-medium text-text-default">{m.from}</span>
                <span className="min-w-0 flex-1 truncate text-text-muted">{m.subject}</span>
                <span className="shrink-0 text-xs text-text-muted">{m.time}</span>
              </li>
            ))}
          </ul>
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel id="reading" label="Reading pane" defaultSize={100} minSize={30}>
          <article className="flex h-full flex-col gap-2 overflow-auto p-4">
            <h3 className="text-base font-medium text-text-default">Re: Q4 churn numbers</h3>
            <p className="text-xs text-text-muted">Omar Haddad · 9:12</p>
            <p className="text-sm leading-5 text-text-default">
              Thanks for pulling these. The SMB jump lines up with the Starter price change; can we split November by plan
              before Thursday's review? I'd like to see whether the accounts that left had used the new reports at all.
            </p>
          </article>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  )
}

export const options: ShowcaseOption[] = [{ id: 'workspace', label: 'Workspace', code: workspaceCode }]
export const splitOptions: ShowcaseOption[] = [{ id: 'split', label: 'Vertical split', code: splitCode }]

export default function ResizableDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return <Showcase name="Resizable panels" options={options} codeHtml={codeHtml} render={() => <Workspace />} />
}

export function ResizableSplitDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return <Showcase name="Resizable split" options={splitOptions} codeHtml={codeHtml} render={() => <Split />} />
}
