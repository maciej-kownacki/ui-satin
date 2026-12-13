import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, within } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import {
  PermissionsMatrix,
  type PermissionGrants,
  type PermissionGroup,
  type PermissionRole,
  type PermissionsMatrixProps,
} from '../components/permissions-matrix'

const ROLES: PermissionRole[] = [
  { id: 'admin', label: 'Admin', members: 2 },
  { id: 'manager', label: 'Manager', members: 5, description: 'Runs a team' },
  { id: 'guest', label: 'Guest', members: 1 },
]
const GROUPS: PermissionGroup[] = [
  {
    id: 'projects',
    label: 'Projects',
    permissions: [
      { id: 'view-projects', label: 'View projects' },
      { id: 'delete-projects', label: 'Delete projects', description: 'Removes a project for everyone' },
    ],
  },
  {
    id: 'billing',
    label: 'Billing',
    permissions: [
      { id: 'view-invoices', label: 'View invoices' },
      { id: 'manage-payment', label: 'Manage payment methods', requires: 'view-invoices' },
      { id: 'change-plan', label: 'Change plan' },
    ],
  },
]
const VALUE: PermissionGrants = {
  'view-projects': ['admin', 'manager', 'guest'],
  'delete-projects': ['admin'],
  'view-invoices': ['admin'],
  'manage-payment': ['admin'],
  'change-plan': ['admin'],
}
const PLAN = 'Only Admins can change the plan'
const LOCKED = { 'change-plan': { admin: PLAN, manager: PLAN, guest: PLAN } }

/** A promise the test settles by hand. */
function deferred<T = void>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function renderMatrix(props: Partial<PermissionsMatrixProps> = {}, options: Parameters<typeof renderWithSatin>[1] = {}) {
  return renderWithSatin(
    <PermissionsMatrix label="Workspace permissions" roles={ROLES} groups={GROUPS} defaultValue={VALUE} locked={LOCKED} onSave={() => {}} {...props} />,
    options,
  )
}

const box = (name: string) => screen.getByRole('checkbox', { name })
const status = () => screen.getByRole('status')
const footer = () => document.querySelector('[data-slot="permissions-matrix-footer"]') as HTMLElement

describe('PermissionsMatrix', () => {
  it('renders a named grid with role headers, row headers and named checkboxes', () => {
    renderMatrix()
    const grid = screen.getByRole('grid', { name: 'Workspace permissions' })
    expect(grid.getAttribute('aria-colcount')).toBe('4')
    expect(within(grid).getByRole('columnheader', { name: 'Permission' })).toBeTruthy()
    expect(within(grid).getByRole('columnheader', { name: 'Manager 5 members' })).toBeTruthy()
    expect(within(grid).getByRole('rowheader', { name: /Delete projects/ })).toBeTruthy()
    expect(box('Admin: Delete projects').getAttribute('aria-checked')).toBe('true')
    expect(box('Manager: Delete projects').getAttribute('aria-checked')).toBe('false')
    // Group summaries per role.
    const projects = screen.getByRole('button', { name: 'Projects' }).closest('[role="row"]') as HTMLElement
    expect(within(projects).getAllByRole('gridcell').map((c) => c.textContent)).toEqual(['2 of 2', '1 of 2', '1 of 2'])
    expect(footer().textContent).toContain('No unsaved changes')
  })

  it('draws a group\'s icon before its label, hidden, and leaves the toggle named by the label', () => {
    const groups = GROUPS.map((g) => (g.id === 'billing' ? { ...g, icon: <svg data-testid="card" /> } : g))
    renderMatrix({ groups })
    const toggle = screen.getByRole('button', { name: 'Billing' })
    const icon = screen.getByTestId('card').parentElement!
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.nextElementSibling?.textContent).toBe('Billing')
    expect(toggle.contains(icon)).toBe(true)
    expect(screen.getByRole('button', { name: 'Projects' }).querySelectorAll('[aria-hidden]').length).toBe(1)
  })

  it('opens a cut row header\'s Tooltip when the arrows move focus onto it, and keeps it open as the grid scrolls it into view', async () => {
    // Every name reads as cut by the narrow first column.
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(300)
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100)
    try {
      const { user } = renderMatrix()
      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowDown}')
      const header = screen.getByRole('rowheader', { name: /View projects/ })
      expect(document.activeElement).toBe(header)
      expect((await screen.findByRole('tooltip')).textContent).toBe('View projects')
      // The scroll that brings the row clear of the sticky header; Radix would close the tooltip.
      fireEvent.scroll(screen.getByRole('grid'))
      await act(async () => {})
      expect(screen.queryByRole('tooltip')?.textContent).toBe('View projects')
    } finally {
      vi.restoreAllMocks()
    }
  })

  it('moves one cell at a time with the arrows, Home, End and Ctrl, through headers and group toggles', async () => {
    const { user } = renderMatrix()
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('columnheader', { name: 'Permission' }))
    await user.keyboard('{ArrowDown}')
    const projects = screen.getByRole('button', { name: 'Projects' })
    expect(document.activeElement).toBe(projects)
    expect(projects.getAttribute('aria-expanded')).toBe('true')
    await user.keyboard('{ArrowRight}')
    expect(document.activeElement?.textContent).toBe('2 of 2')
    await user.keyboard('{ArrowDown}')
    expect(document.activeElement).toBe(box('Admin: View projects'))
    await user.keyboard('{ArrowRight}{ArrowDown}')
    expect(document.activeElement).toBe(box('Manager: Delete projects'))
    await user.keyboard('{Home}')
    expect(document.activeElement).toBe(screen.getByRole('rowheader', { name: /Delete projects/ }))
    await user.keyboard('{End}')
    expect(document.activeElement).toBe(box('Guest: Delete projects'))
    await user.keyboard('{Control>}{End}{/Control}')
    expect(document.activeElement).toBe(box('Guest: Change plan'))
    await user.keyboard('{Control>}{Home}{/Control}')
    expect(document.activeElement).toBe(screen.getByRole('columnheader', { name: 'Permission' }))
    await user.keyboard('{ArrowRight}{ArrowRight}')
    expect(document.activeElement).toBe(screen.getByRole('columnheader', { name: 'Manager 5 members' }))
    // One tab stop: Tab leaves the grid for the footer.
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Reset' }))
  })

  it('folds and opens a group with Enter and Space, keeping focus on its toggle', async () => {
    const { user } = renderMatrix()
    await user.tab()
    await user.keyboard('{ArrowDown}')
    const projects = screen.getByRole('button', { name: 'Projects' })
    await user.keyboard('{Enter}')
    expect(projects.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('checkbox', { name: 'Admin: View projects' })).toBeNull()
    expect(document.activeElement).toBe(projects)
    // The next row down is now the next group.
    await user.keyboard('{ArrowDown}')
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Billing' }))
    await user.keyboard('{ArrowUp}')
    await user.keyboard(' ')
    expect(projects.getAttribute('aria-expanded')).toBe('true')
    expect(box('Admin: View projects').closest('[role="row"]')?.hasAttribute('data-enter')).toBe(true)
  })

  it('toggles with Space, counts unsaved changes, marks them and resets', async () => {
    const onChange = vi.fn()
    const { user } = renderMatrix({ onChange })
    const cell = box('Manager: Delete projects')
    cell.focus()
    await user.keyboard(' ')
    expect(cell.getAttribute('aria-checked')).toBe('true')
    expect(footer().textContent).toContain('1 unsaved change')
    expect(cell.closest('[role="gridcell"]')?.querySelector('[data-slot="permissions-matrix-dot"]')).toBeTruthy()
    expect(describedText(cell)).toBe('Unsaved change')
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ 'delete-projects': ['admin', 'manager'] }))
    await user.click(box('Guest: View projects'))
    expect(footer().textContent).toContain('2 unsaved changes')
    // Toggling back is no change at all.
    await user.click(box('Guest: View projects'))
    expect(footer().textContent).toContain('1 unsaved change')

    const reset = screen.getByRole('button', { name: 'Reset' })
    await user.click(reset)
    expect(cell.getAttribute('aria-checked')).toBe('false')
    expect(footer().textContent).toContain('No unsaved changes')
    expect(status().textContent).toBe('Changes discarded')
    // Nothing left to reset: blocked but still focused.
    expect(reset.getAttribute('aria-disabled')).toBe('true')
    expect(document.activeElement).toBe(reset)
  })

  it('saves: busy while the promise runs, then saved and announced', async () => {
    const pending = deferred()
    const onSave = vi.fn(() => pending.promise)
    const { user } = renderMatrix({ onSave })
    await user.click(box('Manager: Delete projects'))
    const save = screen.getByRole('button', { name: 'Save changes' })
    await user.click(save)
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ 'delete-projects': ['admin', 'manager'], 'change-plan': ['admin'] }))
    expect(save.getAttribute('aria-busy')).toBe('true')
    expect(footer().textContent).toContain('Saving 1 change…')
    expect(screen.getByRole('button', { name: 'Reset' }).getAttribute('aria-disabled')).toBe('true')
    await act(async () => pending.resolve())
    expect(footer().textContent).toContain('Changes saved')
    expect(status().textContent).toBe('Changes saved')
    expect(box('Manager: Delete projects').getAttribute('aria-checked')).toBe('true')
    expect(describedText(box('Manager: Delete projects'))).toBe('')
    expect(save.getAttribute('aria-disabled')).toBe('true')
    expect(document.activeElement).toBe(save)
  })

  it('keeps the draft and says why when a save fails', async () => {
    const pending = deferred()
    const again = deferred()
    const onSave = vi.fn().mockReturnValueOnce(pending.promise).mockReturnValueOnce(again.promise)
    const { user } = renderMatrix({ onSave })
    await user.click(box('Manager: Delete projects'))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await act(async () => pending.reject(new Error('The server is down.')))
    expect(footer().textContent).toContain('The server is down.')
    expect(status().textContent).toBe('The server is down.')
    expect(box('Manager: Delete projects').getAttribute('aria-checked')).toBe('true')
    expect(describedText(box('Manager: Delete projects'))).toBe('Unsaved change')
    // Trying again clears the error while it runs; a rejection without a message says the default.
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(footer().textContent).toContain('Saving 1 change…')
    await act(async () => again.reject(undefined))
    expect(footer().textContent).toContain('Couldn’t save the changes. Try again.')
  })

  it('grants what a permission needs and revokes what needs a permission, both marked and announced', async () => {
    const { user } = renderMatrix()
    await user.click(box('Manager: Manage payment methods'))
    const base = box('Manager: View invoices')
    expect(base.getAttribute('aria-checked')).toBe('true')
    expect(base.getAttribute('aria-disabled')).toBeNull()
    expect(base.hasAttribute('data-implied')).toBe(true)
    expect(describedText(base)).toBe('Included with Manage payment methods Unsaved change')
    expect(status().textContent).toBe('Manage payment methods needs View invoices, so it was granted to Manager too.')
    expect(footer().textContent).toContain('2 unsaved changes')

    // Admin had both saved; revoking the base takes the dependent with it.
    await user.click(box('Admin: View invoices'))
    expect(box('Admin: View invoices').getAttribute('aria-checked')).toBe('false')
    expect(box('Admin: Manage payment methods').getAttribute('aria-checked')).toBe('false')
    expect(status().textContent).toBe('Manage payment methods needs View invoices, so it was revoked for Admin too.')
    expect(describedText(box('Admin: Manage payment methods'))).toBe('Unsaved change')
    expect(footer().textContent).toContain('4 unsaved changes')
  })

  it('keeps a locked cell focusable but unchanged, with its reason', async () => {
    const onChange = vi.fn()
    const { user } = renderMatrix({ onChange })
    const plan = box('Manager: Change plan')
    expect(plan.getAttribute('aria-disabled')).toBe('true')
    expect(describedText(plan)).toBe(PLAN)
    await user.click(plan)
    expect(plan.getAttribute('aria-checked')).toBe('false')
    plan.focus()
    expect(document.activeElement).toBe(plan)
    await user.keyboard(' ')
    expect(plan.getAttribute('aria-checked')).toBe('false')
    expect(box('Admin: Change plan').getAttribute('aria-checked')).toBe('true')
    expect(onChange).not.toHaveBeenCalled()
    expect(footer().textContent).toContain('No unsaved changes')
  })

  it('keeps each box’s own data-state under its Tooltip, so checked boxes draw checked', async () => {
    const { user } = renderMatrix()
    // Plain, locked and implied boxes alike: the Tooltip's trigger is a span around the box.
    expect(box('Admin: Delete projects').getAttribute('data-state')).toBe('checked')
    expect(box('Manager: Delete projects').getAttribute('data-state')).toBe('unchecked')
    expect(box('Admin: Change plan').getAttribute('data-state')).toBe('checked')
    expect(box('Admin: View invoices').getAttribute('data-state')).toBe('checked')
    expect(box('Admin: View invoices').hasAttribute('data-implied')).toBe(true)
    // The reason still opens on keyboard focus, through the wrapping span.
    await user.click(box('Admin: Delete projects'))
    act(() => box('Manager: Change plan').focus())
    await user.keyboard('{ArrowLeft}')
    expect(document.activeElement).toBe(box('Admin: Change plan'))
    expect((await screen.findByRole('tooltip')).textContent).toBe(PLAN)
    expect(box('Admin: Change plan').getAttribute('data-state')).toBe('checked')
  })

  it('marks an unsaved cell with a dot in the focus ring’s colour', async () => {
    const { user } = renderMatrix()
    await user.click(box('Manager: Delete projects'))
    const dot = box('Manager: Delete projects').closest('[role="gridcell"]')!.querySelector('[data-slot="permissions-matrix-dot"]')!
    expect(dot.className).toContain('bg-action-focus-ring')
  })

  it('locks a base that a locked grant needs, and a grant whose base is locked off', () => {
    renderMatrix({
      locked: (permission, role) =>
        (permission === 'manage-payment' && role === 'admin' && 'Owners only') || (permission === 'view-invoices' && role === 'guest' && 'Not for guests'),
    })
    expect(box('Admin: View invoices').getAttribute('aria-disabled')).toBe('true')
    expect(describedText(box('Admin: View invoices'))).toBe('Included with Manage payment methods')
    expect(box('Guest: Manage payment methods').getAttribute('aria-disabled')).toBe('true')
    expect(describedText(box('Guest: Manage payment methods'))).toBe('Not for guests')
  })

  it('takes a controlled value as the saved state, keeping edits on top of it', async () => {
    function Harness() {
      const [value, setValue] = React.useState(VALUE)
      return (
        <>
          <button type="button" onClick={() => setValue((v) => ({ ...v, 'view-invoices': ['admin', 'guest'] }))}>
            Server update
          </button>
          <PermissionsMatrix roles={ROLES} groups={GROUPS} value={value} onSave={async (next) => setValue(next)} />
        </>
      )
    }
    const { user } = renderWithSatin(<Harness />)
    await user.click(box('Manager: Delete projects'))
    await user.click(screen.getByRole('button', { name: 'Server update' }))
    expect(box('Guest: View invoices').getAttribute('aria-checked')).toBe('true')
    expect(box('Manager: Delete projects').getAttribute('aria-checked')).toBe('true')
    expect(footer().textContent).toContain('1 unsaved change')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(footer().textContent).toContain('Changes saved')
    expect(box('Manager: Delete projects').getAttribute('aria-checked')).toBe('true')
  })

  it('saves every toggle at once without onSave', async () => {
    const onChange = vi.fn()
    const { user } = renderMatrix({ onSave: undefined, onChange })
    expect(footer()).toBeNull()
    await user.click(box('Guest: Delete projects'))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ 'delete-projects': ['admin', 'guest'] }))
    expect(describedText(box('Guest: Delete projects'))).toBe('')
  })

  it('says its words through labels', async () => {
    const { user } = renderMatrix(
      {},
      {
        labels: {
          permissionsMatrixPermission: 'Uprawnienie',
          permissionsMatrixCell: (role: string, permission: string) => `${permission} (${role})`,
          permissionsMatrixUnsaved: (n: number) => `Niezapisane: ${n}`,
          permissionsMatrixSave: 'Zapisz',
        },
      },
    )
    expect(screen.getByRole('columnheader', { name: 'Uprawnienie' })).toBeTruthy()
    await user.click(box('Delete projects (Manager)'))
    expect(footer().textContent).toContain('Niezapisane: 1')
    expect(screen.getByRole('button', { name: 'Zapisz' })).toBeTruthy()
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    const { user } = renderMatrix({}, { theme })
    await user.click(box('Manager: Manage payment methods'))
    await expectNoAxeViolations()
  })
})

/** The text of the elements a node's aria-describedby points at, joined by spaces. */
function describedText(el: Element) {
  return (el.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join(' ')
}
