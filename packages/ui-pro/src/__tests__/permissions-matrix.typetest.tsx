/* Type test, never run: Permissions matrix's props, controlled and uncontrolled, locks as a record and a function, async saves, its labels and its ref. */
import * as React from 'react'
import { SatinLabels } from '@uisatin/ui/labels'
import {
  PermissionsMatrix,
  permissionsMatrixLabels,
  type PermissionGrants,
  type PermissionGroup,
  type PermissionLocks,
  type PermissionRole,
  type PermissionsMatrixProps,
} from '../components/permissions-matrix'

const roles: PermissionRole[] = [
  { id: 'admin', label: 'Admin', members: 2, description: 'Everything' },
  { id: 'guest', label: 'Guest' },
]
const groups: PermissionGroup[] = [
  {
    id: 'billing',
    label: 'Billing',
    permissions: [
      { id: 'view-invoices', label: 'View invoices' },
      { id: 'manage-payment', label: 'Manage payment methods', description: 'Cards and bank details', requires: 'view-invoices' },
    ],
  },
]
const ref = React.createRef<HTMLDivElement>()

export function Uncontrolled() {
  const locked: PermissionLocks = { 'manage-payment': { guest: 'Not for guests' } }
  return (
    <PermissionsMatrix
      ref={ref}
      label="Acme permissions"
      roles={roles}
      groups={groups}
      defaultValue={{ 'view-invoices': ['admin'] }}
      locked={locked}
      defaultCollapsedGroups={['billing']}
      onSave={() => {}}
      className="h-[560px]"
    />
  )
}

export function Controlled() {
  const [value, setValue] = React.useState<PermissionGrants>({})
  return (
    <PermissionsMatrix
      roles={roles}
      groups={groups}
      value={value}
      locked={(permission, role) => permission === 'manage-payment' && role === 'guest' && 'Not for guests'}
      onChange={(draft) => draft['view-invoices']?.includes('admin')}
      onSave={async (next) => {
        await Promise.resolve()
        setValue(next)
      }}
    />
  )
}

export function Translated() {
  return (
    <SatinLabels
      labels={{
        permissionsMatrixPermission: 'Uprawnienie',
        permissionsMatrixUnsaved: (count: number) => `Niezapisane: ${count}`,
        permissionsMatrixAlsoRevoked: (role: string, permission: string, removed: string[]) => `${removed.join(', ')} (${role}, ${permission})`,
      }}
    >
      <PermissionsMatrix roles={roles} groups={groups} />
    </SatinLabels>
  )
}

export const labelSet: string = permissionsMatrixLabels.permissionsMatrixSave

// @ts-expect-error roles are required
export const missingRoles = <PermissionsMatrix groups={groups} />

// @ts-expect-error a lock's reason is a string
export const badLock: PermissionsMatrixProps['locked'] = { 'manage-payment': { guest: true } }

// @ts-expect-error grants are role id lists
export const badValue: PermissionsMatrixProps['value'] = { 'view-invoices': 'admin' }
