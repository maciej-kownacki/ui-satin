/* Type test, never run: ShareDialog's props (controlled and not), its callbacks, Dialog props passed on, and its words in SatinLabels. */
import * as React from 'react'
import { Button } from '@uisatin/ui/button'
import { SatinLabels } from '@uisatin/ui/labels'
import { ShareDialog, shareDialogLabels, type ShareAccess, type ShareMember, type ShareRole } from '../components/share-dialog'
import type { Person } from '../components/people-picker'

const members: ShareMember[] = [
  { id: 'maya', name: 'Maya Chen', email: 'maya@acme.com', role: 'editor', owner: true, avatar: '/maya.png' },
  { id: 'dana', name: 'Dana Wright', email: 'dana@northwind.io', role: 'viewer', pending: true, tone: 'plum' },
]
const roles: ShareRole[] = [{ id: 'viewer', label: 'Viewer', description: 'Can view' }, { id: 'owner-only', label: 'Admin' }]
const people: Person[] = [{ id: 'sam', name: 'Sam Okafor', email: 'sam@acme.com' }]

// @ts-expect-error: a member needs an email
const noEmail: ShareMember = { id: 'x', name: 'X', role: 'viewer' }

// @ts-expect-error: not an access level
const wrongAccess: ShareAccess = 'public'

const ref = React.createRef<HTMLDivElement>()

export function Controlled() {
  const [open, setOpen] = React.useState(false)
  const [access, setAccess] = React.useState<ShareAccess>('restricted')
  const [linkRole, setLinkRole] = React.useState('viewer')
  return (
    <ShareDialog
      ref={ref}
      open={open}
      onOpenChange={setOpen}
      trigger={<Button>Share</Button>}
      title="Share “Q4 pipeline review”"
      people={people}
      members={members}
      currentUserId="maya"
      roles={roles}
      defaultInviteRole="viewer"
      workspace={{ name: 'Acme', domain: 'acme.com' }}
      link="https://app.acme.com/r/q4"
      access={access}
      linkRole={linkRole}
      onAccessChange={(next: ShareAccess, role: string) => {
        setAccess(next)
        setLinkRole(role)
      }}
      onInvite={async (invited: Person[], role: string, message?: string) => {
        await fetch('/invite', { method: 'POST', body: JSON.stringify({ invited, role, message }) })
      }}
      onRoleChange={(id: string, role: string) => void [id, role]}
      onRemove={async (id: string) => void id}
      onRestore={(member: ShareMember) => void member}
      message={false}
    />
  )
}

export const uncontrolled = (
  <ShareDialog
    defaultOpen
    title="Share"
    members={members}
    defaultAccess="link"
    defaultLinkRole="viewer"
    search={async (query, { signal }) => {
      const res = await fetch(`/people?q=${query}`, { signal })
      return (await res.json()) as Person[]
    }}
    container={null}
    modal={false}
  />
)

// @ts-expect-error: members are required
export const noMembers = <ShareDialog title="Share" />

// @ts-expect-error: the dialog builds its own footer
export const footer = <ShareDialog title="Share" members={members} footer={null} />

// Pro's words join SatinLabels: one provider for both packages, typed.
export const translated = (
  <SatinLabels
    labels={{
      shareDialogInvite: 'Zaproś',
      shareDialogRoleOf: (name, role) => `Rola ${name}: ${role}`,
      shareDialogSummary: (access, { count }) => (access === 'restricted' ? `Tylko ${count} osoby` : 'Każdy z linkiem'),
      undo: 'Cofnij',
    }}
  >
    <Controlled />
  </SatinLabels>
)

// @ts-expect-error: a label that carries data is a function
export const wrongLabel = <SatinLabels labels={{ shareDialogRoleOf: 'Rola' }}>{uncontrolled}</SatinLabels>

export const defaults: string = shareDialogLabels.shareDialogDone

export { noEmail, wrongAccess }
