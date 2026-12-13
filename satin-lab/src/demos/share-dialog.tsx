import * as React from 'react'
import { ShareIos } from 'iconoir-react'
import { Badge } from '@uisatin/ui/badge'
import { Button } from '@uisatin/ui/button'
import type { Person } from '@uisatin/pro/people-picker'
import { ShareDialog, type ShareAccess, type ShareMember } from '@uisatin/pro/share-dialog'
import { Showcase, type ShowcaseOption } from '../components/Showcase'

// ---- A report in Acme's workspace, shared with two teammates and a client at Northwind. Every
// change applies at once except the invite, which takes a moment (a pretend request).

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const workspace = { name: 'Acme', domain: 'acme.com' }

const startMembers: ShareMember[] = [
  { id: 'maya', name: 'Maya Chen', email: 'maya.chen@acme.com', role: 'editor', owner: true, tone: 'brand' },
  { id: 'theo', name: 'Theo Park', email: 'theo.park@acme.com', role: 'editor' },
  { id: 'ines', name: 'Inés Duarte', email: 'ines.duarte@acme.com', role: 'commenter' },
  { id: 'dana', name: 'Dana Wright', email: 'dana.wright@northwind.io', role: 'viewer', pending: true },
]

const directory: Person[] = [
  { id: 'sam', name: 'Sam Okafor', email: 'sam.okafor@acme.com', role: 'Head of Sales' },
  { id: 'lena', name: 'Lena Fischer', email: 'lena.fischer@acme.com', role: 'Finance' },
  { id: 'arjun', name: 'Arjun Mehta', email: 'arjun.mehta@acme.com', role: 'RevOps' },
  { id: 'chloe', name: 'Chloé Martin', email: 'chloe.martin@acme.com', role: 'Account executive' },
  { id: 'ben', name: 'Ben Adeyemi', email: 'ben.adeyemi@acme.com', role: 'Sales engineer' },
  { id: 'hana', name: 'Hana Kobayashi', email: 'hana.kobayashi@acme.com', role: 'Customer success' },
  { id: 'luis', name: 'Luis Romero', email: 'luis.romero@acme.com', role: 'Marketing' },
  { id: 'priya', name: 'Priya Natarajan', email: 'priya.natarajan@acme.com', role: 'CFO' },
  { id: 'ola', name: 'Ola Wiśniewska', email: 'ola.wisniewska@acme.com', role: 'Legal, on leave', disabled: true },
  { id: 'theo', name: 'Theo Park', email: 'theo.park@acme.com', role: 'Account executive' },
  { id: 'ines', name: 'Inés Duarte', email: 'ines.duarte@acme.com', role: 'Sales manager' },
]

function Report({ stage }: { stage: HTMLElement }) {
  const [open, setOpen] = React.useState(true)
  const [members, setMembers] = React.useState(startMembers)
  const [access, setAccess] = React.useState<ShareAccess>('restricted')
  const [linkRole, setLinkRole] = React.useState('viewer')
  // The page loads with the dialog open, without taking focus; opened again, it takes it.
  const openedOnce = React.useRef(false)

  return (
    <article className="flex w-[640px] max-w-full items-center gap-3 rounded-2xl border border-border-subtle bg-bg-card px-5 py-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-center gap-2 text-sm text-text-muted">
          <Badge tone="sky" size="sm">
            Report
          </Badge>
          Sales · Updated 2h ago
        </div>
        <h2 className="m-0 truncate text-lg font-medium text-text-default">Q4 pipeline review</h2>
      </div>
      <ShareDialog
        container={stage}
        modal={false}
        onOpenAutoFocus={(e) => {
          if (!openedOnce.current) e.preventDefault()
          openedOnce.current = true
        }}
        open={open}
        onOpenChange={setOpen}
        trigger={
          <Button variant="secondary">
            <ShareIos />
            Share
          </Button>
        }
        title="Share “Q4 pipeline review”"
        people={directory}
        members={members}
        currentUserId="maya"
        workspace={workspace}
        link="https://app.acme.com/reports/q4-pipeline-review"
        access={access}
        linkRole={linkRole}
        onAccessChange={(nextAccess, nextRole) => {
          setAccess(nextAccess)
          setLinkRole(nextRole)
        }}
        onInvite={async (people, role) => {
          await wait(700)
          setMembers((m) => [
            ...m,
            ...people.map((p) => ({ id: p.id, name: p.name, email: p.email ?? p.name, avatar: p.avatar, role, pending: true })),
          ])
        }}
        onRoleChange={(id, role) => setMembers((m) => m.map((x) => (x.id === id ? { ...x, role } : x)))}
        onRemove={(id) => setMembers((m) => m.filter((x) => x.id !== id))}
        onRestore={(member) =>
          setMembers((m) => {
            // Back where they were in the first list, as near as the list allows.
            const at = startMembers.findIndex((x) => x.id === member.id)
            const next = [...m]
            next.splice(at < 0 ? next.length : Math.min(at, next.length), 0, member)
            return next
          })
        }
      />
    </article>
  )
}

/**
 * The dialog opens inside the stage (portal + absolute), not over the docs page, in the space
 * under the report's header, so it never covers it. The wrapper fills the stage (its height less
 * the stage's own 24px top and 64px bottom padding, which -my-6 takes back 48px of); a dialog taller
 * than the space left scrolls its own body.
 */
function Preview() {
  const [stage, setStage] = React.useState<HTMLDivElement | null>(null)
  return (
    <div className="-mx-10 -my-6 flex h-[calc(var(--stage-h-m,800px)-40px)] min-w-0 flex-1 flex-col self-stretch md:h-[calc(var(--stage-h,760px)-40px)]">
      {stage && (
        <div className="flex shrink-0 justify-center px-6 pt-6">
          <Report stage={stage} />
        </div>
      )}
      <div ref={setStage} className="pointer-events-none relative z-10 min-h-0 flex-1 *:pointer-events-auto" />
    </div>
  )
}

const code = `import { Button } from '@uisatin/ui/button'
import { ShareDialog, type ShareAccess, type ShareMember } from '@uisatin/pro/share-dialog'

export function ShareReport({ report, people }: { report: Report; people: Person[] }) {
  const [members, setMembers] = React.useState<ShareMember[]>(report.members)
  const [access, setAccess] = React.useState<ShareAccess>(report.access)
  const [linkRole, setLinkRole] = React.useState(report.linkRole)

  return (
    <ShareDialog
      trigger={<Button variant="secondary">Share</Button>}
      title={\`Share “\${report.title}”\`}
      people={people}
      members={members}
      currentUserId={me.id}
      workspace={{ name: 'Acme', domain: 'acme.com' }}
      link={report.url}
      access={access}
      linkRole={linkRole}
      onAccessChange={(next, role) => {
        setAccess(next)
        setLinkRole(role)
        api.setAccess(report.id, next, role)
      }}
      // People picked from the list, or made from typed addresses (isEmailPerson).
      // A promise keeps Invite busy; a rejection keeps the picks and says so.
      onInvite={async (invited, role, message) => {
        const added = await api.invite(report.id, invited.map((p) => p.email), role, message)
        setMembers((m) => [...m, ...added])
      }}
      onRoleChange={async (id, role) => {
        await api.setRole(report.id, id, role)
        setMembers((m) => m.map((x) => (x.id === id ? { ...x, role } : x)))
      }}
      onRemove={async (id) => {
        await api.remove(report.id, id)
        setMembers((m) => m.filter((x) => x.id !== id))
      }}
      // With onRestore, a removed person leaves "Removed · Undo" in their place.
      onRestore={async (member) => {
        await api.restore(report.id, member)
        setMembers((m) => [...m, member])
      }}
    />
  )
}`

export const options: ShowcaseOption[] = [{ id: 'report', label: 'Report', code }]

export default function ShareDialogDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return <Showcase name="Share dialog" options={options} codeHtml={codeHtml} align="top" render={() => <Preview />} />
}
