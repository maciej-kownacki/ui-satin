import * as React from 'react'
import {
  PermissionsMatrix,
  type PermissionGrants,
  type PermissionGroup,
  type PermissionLocks,
  type PermissionRole,
} from '@uisatin/pro/permissions-matrix'
import { CreditCard, Folder, Group, Puzzle } from 'iconoir-react'
import { Showcase, combos, comboId, type ShowcaseControl, type ShowcaseOption } from '../components/Showcase'

// ---- Acme's workspace: four roles, four groups of permissions. Billing's "Manage payment
// methods" needs "View invoices"; only Admins can change the plan, and Admins always change roles.
// Save takes a moment (a pretend request), and fails while "Saves fail" is on.

const roles: PermissionRole[] = [
  {
    id: 'admin',
    label: 'Admin',
    members: 2,
    description: 'Runs the workspace',
  },
  {
    id: 'manager',
    label: 'Manager',
    members: 5,
    description: 'Leads a team and its projects',
  },
  {
    id: 'member',
    label: 'Member',
    members: 38,
    description: 'Works on projects',
  },
  {
    id: 'guest',
    label: 'Guest',
    members: 6,
    description: 'Sees what is shared with them',
  },
]

const groups: PermissionGroup[] = [
  {
    id: 'projects',
    label: 'Projects',
    icon: <Folder />,
    permissions: [
      { id: 'view-projects', label: 'View projects' },
      { id: 'create-projects', label: 'Create projects' },
      {
        id: 'edit-projects',
        label: 'Edit any project',
        description: 'Including the ones they don’t own',
      },
      {
        id: 'delete-projects',
        label: 'Delete projects',
        description: 'For good, with everything in them',
      },
      {
        id: 'archive-projects',
        label: 'Archive projects',
        description: 'Hidden from lists, can be restored',
      },
    ],
  },
  {
    id: 'billing',
    label: 'Billing',
    icon: <CreditCard />,
    permissions: [
      { id: 'view-invoices', label: 'View invoices' },
      {
        id: 'manage-payment',
        label: 'Manage payment methods',
        description: 'Add and remove cards',
        requires: 'view-invoices',
      },
      {
        id: 'change-plan',
        label: 'Change plan',
        description: 'Upgrade, downgrade or cancel',
      },
    ],
  },
  {
    id: 'team',
    label: 'Team members',
    icon: <Group />,
    permissions: [
      { id: 'invite-members', label: 'Invite members' },
      { id: 'remove-members', label: 'Remove members' },
      { id: 'change-roles', label: 'Change roles' },
    ],
  },
  {
    id: 'integrations',
    label: 'Integrations',
    icon: <Puzzle />,
    permissions: [
      { id: 'connect-apps', label: 'Connect apps' },
      {
        id: 'manage-api-keys',
        label: 'Manage API keys',
        description: 'Create and revoke the workspace’s keys',
      },
    ],
  },
]

const startValue: PermissionGrants = {
  'view-projects': ['admin', 'manager', 'member', 'guest'],
  'create-projects': ['admin', 'manager', 'member'],
  'edit-projects': ['admin', 'manager'],
  'delete-projects': ['admin'],
  'archive-projects': ['admin', 'manager'],
  'view-invoices': ['admin', 'manager'],
  'manage-payment': ['admin'],
  'change-plan': ['admin'],
  'invite-members': ['admin', 'manager'],
  'remove-members': ['admin'],
  'change-roles': ['admin'],
  'connect-apps': ['admin', 'manager', 'member'],
  'manage-api-keys': ['admin'],
}

const locked: PermissionLocks = (permission, role) => {
  if (permission === 'change-plan') return 'Only Admins can change the plan'
  if (permission === 'change-roles' && role === 'admin') return 'Admins can always change roles'
  return undefined
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export const controls: ShowcaseControl[] = [{ id: 'fail', label: 'Saves fail', type: 'switch', default: 'off' }]

const code = `import {
  PermissionsMatrix, type PermissionGroup, type PermissionRole,
} from '@uisatin/pro/permissions-matrix'
import { CreditCard } from 'iconoir-react'

const roles: PermissionRole[] = [
  { id: 'admin', label: 'Admin', members: 2, description: 'Runs the workspace' },
  { id: 'manager', label: 'Manager', members: 5 },
  { id: 'member', label: 'Member', members: 38 },
  { id: 'guest', label: 'Guest', members: 6 },
]

const groups: PermissionGroup[] = [
  {
    id: 'billing',
    label: 'Billing',
    icon: <CreditCard />,
    permissions: [
      { id: 'view-invoices', label: 'View invoices' },
      // Granting it grants View invoices; revoking View invoices revokes it.
      { id: 'manage-payment', label: 'Manage payment methods', requires: 'view-invoices' },
      { id: 'change-plan', label: 'Change plan', description: 'Upgrade, downgrade or cancel' },
    ],
  },
  // Projects, Team members, Integrations…
]

export function WorkspacePermissions({ workspace }: { workspace: Workspace }) {
  const [value, setValue] = React.useState(workspace.permissions)

  return (
    <PermissionsMatrix
      label={\`\${workspace.name} permissions\`}
      className="h-[520px]"
      roles={roles}
      groups={groups}
      value={value}
      locked={(permission, role) =>
        permission === 'change-plan'
          ? 'Only Admins can change the plan'
          : permission === 'change-roles' && role === 'admin'
            ? 'Admins can always change roles'
            : undefined
      }
      // A promise keeps Save busy; a rejection keeps the changes and shows its message.
      onSave={async (next) => {
        await api.setPermissions(workspace.id, next)
        setValue(next)
      }}
    />
  )
}`

export const options: ShowcaseOption[] = combos(controls).map((v) => ({
  id: comboId(controls, v),
  label: v.fail === 'on' ? 'saves fail' : 'saves succeed',
  code,
}))

function Preview({ v }: { v: Record<string, string> }) {
  const [value, setValue] = React.useState(startValue)
  const fail = React.useRef(v.fail === 'on')
  fail.current = v.fail === 'on'
  return (
    <div className="h-[520px] w-[760px] max-w-full">
      <PermissionsMatrix
        label="Acme permissions"
        className="h-full"
        roles={roles}
        groups={groups}
        value={value}
        locked={locked}
        onSave={async (next) => {
          await wait(900)
          if (fail.current) throw new Error('Couldn’t reach the server. Your changes are still here; try again.')
          setValue(next)
        }}
      />
    </div>
  )
}

export default function PermissionsMatrixDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return <Showcase name="Permissions matrix" options={options} codeHtml={codeHtml} controls={controls} render={(_, v) => <Preview v={v} />} />
}
