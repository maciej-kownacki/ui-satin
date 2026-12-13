import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { Button } from '@uisatin/ui/button'
import { Dialog } from '@uisatin/ui/dialog'
import { Toaster, toast } from '@uisatin/ui/toast'
import { ShareDialog, type ShareAccess, type ShareDialogProps, type ShareMember } from '../components/share-dialog'
import { isEmailPerson, type Person } from '../components/people-picker'

const workspace = { name: 'Acme', domain: 'acme.com' }
const MEMBERS: ShareMember[] = [
  { id: 'you', name: 'Maya Chen', email: 'maya@acme.com', role: 'editor', owner: true },
  { id: 'theo', name: 'Theo Park', email: 'theo@acme.com', role: 'editor' },
  { id: 'ines', name: 'Inés Duarte', email: 'ines@acme.com', role: 'commenter' },
  { id: 'client', name: 'Dana Wright', email: 'dana@northwind.io', role: 'viewer', pending: true },
]
const PEOPLE: Person[] = [
  { id: 'sam', name: 'Sam Okafor', email: 'sam@acme.com', role: 'Sales lead' },
  { id: 'lena', name: 'Lena Fischer', email: 'lena@acme.com', role: 'Finance' },
  { id: 'theo', name: 'Theo Park', email: 'theo@acme.com' },
]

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

/** The dialog with its members and access kept in state, as an app keeps them. */
function Harness(props: Partial<ShareDialogProps>) {
  const [members, setMembers] = React.useState(MEMBERS)
  const [access, setAccess] = React.useState<ShareAccess>('restricted')
  const [linkRole, setLinkRole] = React.useState('viewer')
  return (
    <ShareDialog
      defaultOpen
      title="Share “Q4 pipeline review”"
      people={PEOPLE}
      members={members}
      currentUserId="you"
      workspace={workspace}
      link="https://app.acme.com/r/q4-pipeline"
      access={access}
      linkRole={linkRole}
      onAccessChange={(a, r) => {
        setAccess(a)
        setLinkRole(r)
      }}
      onInvite={(people, role) =>
        setMembers((m) => [...m, ...people.map((p) => ({ id: p.id, name: p.name, email: p.email ?? '', role, pending: true }))])
      }
      onRoleChange={(id, role) => setMembers((m) => m.map((x) => (x.id === id ? { ...x, role } : x)))}
      onRemove={(id) => setMembers((m) => m.filter((x) => x.id !== id))}
      onRestore={(member) => setMembers((m) => [...m.slice(0, 1), member, ...m.slice(1)])}
      {...props}
    />
  )
}

const list = () => screen.getByRole('list', { name: 'People with access' })
const roleButton = (name: RegExp | string) => screen.getByRole('button', { name: typeof name === 'string' ? `Role for ${name}` : name })
const status = () => screen.getAllByRole('status').map((s) => s.textContent).join(' | ')
const picker = () => screen.getByRole('combobox', { name: 'People to invite' })
/** The footer's primary button: Done, or Send once someone is picked. */
const primary = () => document.querySelector<HTMLButtonElement>('[data-slot="share-done"]')!

describe('ShareDialog', () => {
  it('lists who has access: the owner without a menu, "(you)", pending and external people', () => {
    renderWithSatin(<Harness />)
    expect(screen.getByRole('dialog', { name: 'Share “Q4 pipeline review”' })).toBeTruthy()
    const rows = within(list()).getAllByRole('listitem')
    expect(rows).toHaveLength(4)
    expect(rows[0].textContent).toContain('Maya Chen (you)')
    expect(rows[0].textContent).toContain('Owner')
    expect(within(rows[0]).queryByRole('button')).toBeNull()
    expect(roleButton('Theo Park: Editor')).toBeTruthy()
    expect(rows[3].textContent).toContain('dana@northwind.io · Invited')
    expect(within(rows[3]).getByText('External')).toBeTruthy()
    expect(within(rows[1]).queryByText('External')).toBeNull()
  })

  it('invites a picked person and a typed address with the role picked, marking the outsider external', async () => {
    const onInvite = vi.fn()
    const { user } = renderWithSatin(<Harness onInvite={onInvite} />)
    // No Invite button: the footer's Done turns into Send.
    expect(screen.queryByRole('button', { name: 'Invite' })).toBeNull()
    expect(primary().textContent).toBe('Done')
    // A text field, not a button; members aren't offered again.
    expect(picker().tagName).toBe('INPUT')
    await user.click(picker())
    await user.keyboard('theo')
    expect(screen.queryByRole('option', { name: /Theo Park/ })).toBeNull()
    await user.clear(picker())
    await user.keyboard('sam')
    await user.click(screen.getByRole('option', { name: /Sam Okafor/ }))
    expect(primary().textContent).toBe('Send')
    await user.keyboard('ola@northwind.io{Enter}')
    const outsider = screen.getByRole('button', { name: 'Remove ola@northwind.io' }).closest('[data-slot="chip"]')!
    expect(outsider.textContent).toContain('External')
    expect(screen.getByRole('button', { name: 'Remove Sam Okafor' }).closest('[data-slot="chip"]')!.textContent).not.toContain('External')
    // The note sits under the whole invite row, not inside the picker, and describes the picker.
    const note = screen.getByText('ola@northwind.io is outside Acme.')
    expect(note.closest('[data-slot="people-picker"]')).toBeNull()
    expect(picker().getAttribute('aria-describedby')).toContain(note.id)

    await user.click(screen.getByRole('combobox', { name: 'Role for the people you invite' }))
    await user.click(screen.getByRole('option', { name: /Commenter/ }))
    await user.type(screen.getByRole('textbox', { name: 'Message' }), 'For Thursday')
    await user.click(primary())
    const [people, role, message] = onInvite.mock.lastCall!
    expect((people as Person[]).map((p) => p.id)).toEqual(['sam', 'email:ola@northwind.io'])
    expect(isEmailPerson((people as Person[])[1])).toBe(true)
    expect(role).toBe('commenter')
    expect(message).toBe('For Thursday')
    expect(status()).toContain('Invited 2 people as Commenter')
    // Cleared, and focus back in the picker for the next one.
    expect(screen.queryByRole('button', { name: 'Remove Sam Okafor' })).toBeNull()
    expect(document.activeElement).toBe(picker())
    // Sent, the dialog stays and the button reads Done again.
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(primary().textContent).toBe('Done')
  })

  it('blocks Send while an address is invalid and says why', async () => {
    const onInvite = vi.fn()
    const { user } = renderWithSatin(<Harness onInvite={onInvite} />)
    await user.click(picker())
    await user.paste('sam@acme.com, not-an-address')
    const note = screen.getByText('“not-an-address” isn’t a valid email address. Remove it to send.')
    expect(primary().textContent).toBe('Send')
    expect(primary().getAttribute('aria-disabled')).toBe('true')
    expect(primary().getAttribute('aria-describedby')).toBe(note.id)
    await user.click(primary())
    expect(onInvite).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Remove not-an-address' }))
    expect(primary().getAttribute('aria-disabled')).toBeNull()
    await user.click(primary())
    expect(onInvite).toHaveBeenCalledTimes(1)
  })

  it('shows Send busy while the invite is on its way, and keeps the picks when it fails', async () => {
    const work = deferred()
    const { user } = renderWithSatin(<Harness onInvite={() => work.promise} />)
    await user.click(picker())
    await user.keyboard('lena')
    await user.click(screen.getByRole('option', { name: /Lena Fischer/ }))
    await user.click(primary())
    expect(primary().getAttribute('aria-busy')).toBe('true')
    await act(async () => work.reject(new Error('offline')))
    expect(primary().getAttribute('aria-busy')).toBeNull()
    expect(primary().textContent).toBe('Send')
    expect(screen.getAllByText('Couldn’t send the invites. Try again.').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Remove Lena Fischer' })).toBeTruthy()
  })

  it('keeps the dialog open when Escape closes the picker’s list', async () => {
    const { user } = renderWithSatin(<Harness />)
    await user.click(picker())
    await user.keyboard('le')
    expect(screen.getByRole('listbox')).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(document.activeElement).toBe(picker())
  })

  it('changes a role from the member’s menu and reads it out', async () => {
    const onRoleChange = vi.fn()
    function Spy() {
      return <Harness onRoleChange={onRoleChange} />
    }
    const { user } = renderWithSatin(<Spy />)
    await user.click(roleButton('Inés Duarte: Commenter'))
    const menu = screen.getByRole('menu')
    expect(within(menu).getByRole('menuitemradio', { name: /Commenter/ }).getAttribute('aria-checked')).toBe('true')
    expect(within(menu).getByRole('menuitem', { name: 'Remove access' })).toBeTruthy()
    await user.click(within(menu).getByRole('menuitemradio', { name: /Viewer/ }))
    expect(onRoleChange).toHaveBeenCalledWith('ines', 'viewer')
    expect(status()).toContain('Inés Duarte is now Viewer')
  })

  it('spins the menu button while a role change is on its way and says so when it fails', async () => {
    const work = deferred()
    const { user } = renderWithSatin(<Harness onRoleChange={() => work.promise} />)
    await user.click(roleButton('Theo Park: Editor'))
    await user.click(screen.getByRole('menuitemradio', { name: /Viewer/ }))
    // The new role shows while it's on its way.
    expect(roleButton('Theo Park: Viewer').getAttribute('aria-busy')).toBe('true')
    await act(async () => work.reject(new Error('nope')))
    expect(roleButton('Theo Park: Editor').getAttribute('aria-busy')).toBeNull()
    expect(screen.getAllByText('Couldn’t change Theo Park’s role. Try again.').length).toBeGreaterThan(0)
    expect(roleButton('Theo Park: Editor').getAttribute('aria-describedby')).toBeTruthy()
  })

  it('removes access, leaves Undo in the row’s place, moves focus to the next row, and Undo puts them back', async () => {
    const { user } = renderWithSatin(<Harness />)
    await user.click(roleButton('Theo Park: Editor'))
    await user.click(screen.getByRole('menuitem', { name: 'Remove access' }))
    const rows = within(list()).getAllByRole('listitem')
    expect(rows[1].textContent).toContain('Theo Park removed')
    expect(document.activeElement).toBe(roleButton('Inés Duarte: Commenter'))
    expect(status()).toContain('Theo Park no longer has access. Undo is in their place in the list.')

    await user.click(screen.getByRole('button', { name: 'Undo removing Theo Park' }))
    expect(screen.queryByText('Theo Park removed')).toBeNull()
    expect(document.activeElement).toBe(roleButton('Theo Park: Editor'))
    expect(status()).toContain('Theo Park has access again')
  })

  it('moves focus to the row before when the last one is removed', async () => {
    const { user } = renderWithSatin(<Harness />)
    await user.click(roleButton('Dana Wright: Viewer'))
    await user.click(screen.getByRole('menuitem', { name: 'Remove access' }))
    expect(document.activeElement).toBe(roleButton('Inés Duarte: Commenter'))
  })

  it('keeps the row and says so when a removal fails', async () => {
    const work = deferred()
    const { user } = renderWithSatin(<Harness onRemove={() => work.promise} />)
    await user.click(roleButton('Inés Duarte: Commenter'))
    await user.click(screen.getByRole('menuitem', { name: 'Remove access' }))
    expect(roleButton('Inés Duarte: Commenter').getAttribute('aria-busy')).toBe('true')
    await act(async () => work.reject(new Error('nope')))
    expect(roleButton('Inés Duarte: Commenter')).toBeTruthy()
    expect(screen.getAllByText('Couldn’t remove Inés Duarte. Try again.').length).toBeGreaterThan(0)
  })

  it('carries Undo in the dialog because a Toast over a modal dialog can’t be reached', async () => {
    const { user } = renderWithSatin(
      <>
        <Toaster />
        <Dialog defaultOpen title="Share">
          <Button>Inside</Button>
        </Dialog>
      </>,
    )
    await act(async () => {
      toast('Theo Park removed', { action: { label: 'Undo' } })
    })
    const undo = await screen.findByText('Undo', {}, { timeout: 500 }).catch(() => null)
    // Hidden from screen readers, out of the Tab loop, and focus can't be put on it.
    if (undo) {
      expect(undo.closest('[aria-hidden="true"]')).toBeTruthy()
      undo.closest('button')?.focus()
      expect(document.activeElement).not.toBe(undo.closest('button'))
    }
    for (let i = 0; i < 4; i++) {
      await user.tab()
      expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true)
    }
  })

  it('switches general access, with the link role, a signalled icon and a summary read out', async () => {
    const { user } = renderWithSatin(<Harness />)
    const summary = () => document.querySelector('[data-slot="share-summary"]')!
    // Not a live region: the status region reads the new sentence, once.
    expect(summary().getAttribute('aria-live')).toBeNull()
    expect(summary().textContent).toBe('Only the 4 people above can open it.')
    expect(screen.queryByRole('button', { name: /^Role for anyone with the link / })).toBeNull()
    // The same button as each person's role menu: tertiary, the same size.
    const accessTrigger = screen.getByRole('button', { name: 'General access Restricted' })
    const roleTrigger = document.querySelector('[data-slot="share-role-trigger"]')!
    expect(accessTrigger.getAttribute('data-variant')).toBe('tertiary')
    expect(accessTrigger.getAttribute('data-variant')).toBe(roleTrigger.getAttribute('data-variant'))
    expect(accessTrigger.getAttribute('aria-describedby')).toBe(summary().id)

    await user.click(screen.getByRole('button', { name: /^General access / }))
    await user.click(screen.getByRole('menuitemradio', { name: /Anyone at Acme/ }))
    expect(summary().textContent).toBe('Anyone signed in with an acme.com account can open it with Viewer access, and so can the 4 people above.')
    expect(status()).toContain('Anyone signed in with an acme.com account can open it with Viewer access, and so can the 4 people above.')

    await user.click(screen.getByRole('button', { name: /^Role for anyone with the link / }))
    await user.click(screen.getByRole('menuitemradio', { name: /Commenter/ }))
    await user.click(screen.getByRole('button', { name: /^General access / }))
    await user.click(screen.getByRole('menuitemradio', { name: /Anyone with the link/ }))
    expect(summary().textContent).toBe('Anyone on the internet with the link can open it with Commenter access, no sign-in needed.')
    expect(document.querySelector('[data-slot="share-access-icon"]')!.getAttribute('data-access')).toBe('link')
  })

  it('reports access changes when uncontrolled', async () => {
    const onAccessChange = vi.fn()
    const { user } = renderWithSatin(
      <ShareDialog defaultOpen title="Share" members={MEMBERS} workspace={workspace} defaultLinkRole="commenter" onAccessChange={onAccessChange} />,
    )
    await user.click(screen.getByRole('button', { name: /^General access / }))
    await user.click(screen.getByRole('menuitemradio', { name: /Anyone with the link/ }))
    expect(onAccessChange).toHaveBeenCalledWith('link', 'commenter')
    // No link given: no Copy link.
    expect(screen.queryByRole('button', { name: /Copy link/ })).toBeNull()
  })

  it('copies the link and says Copied, then says so when the clipboard refuses', async () => {
    const { user } = renderWithSatin(<Harness />)
    const write = vi.spyOn(navigator.clipboard, 'writeText')
    await user.click(screen.getByRole('button', { name: 'Copy link' }))
    expect(write).toHaveBeenCalledWith('https://app.acme.com/r/q4-pipeline')
    const button = screen.getByRole('button', { name: 'Copied' })
    expect(button.querySelector('[aria-live="polite"]')!.textContent).toBe('Copied')

    write.mockRejectedValueOnce(new Error('denied'))
    await user.click(button)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Couldn’t copy. Try again.' })).toBeTruthy())
  })

  it('speaks the words it is given', async () => {
    renderWithSatin(<Harness />, {
      labels: { shareDialogMembers: 'Osoby z dostępem', shareDialogOwner: 'Właściciel', shareDialogCopyLink: 'Kopiuj link', shareDialogRoleOf: (n, r) => `Rola ${n}: ${r}`, shareDialogRoleEditor: 'Edytor' },
    })
    expect(screen.getByRole('list', { name: 'Osoby z dostępem' })).toBeTruthy()
    expect(screen.getByText('Właściciel')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Kopiuj link' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Rola Theo Park: Edytor' })).toBeTruthy()
  })

  it('keeps a busy member’s menu shut, so a second request can’t race the first', async () => {
    const work = deferred()
    const onRoleChange = vi.fn(() => work.promise)
    const onRemove = vi.fn()
    const { user } = renderWithSatin(<Harness onRoleChange={onRoleChange} onRemove={onRemove} />)
    await user.click(roleButton('Theo Park: Editor'))
    await user.click(screen.getByRole('menuitemradio', { name: /Viewer/ }))
    const busy = roleButton('Theo Park: Viewer')
    expect(busy.getAttribute('aria-busy')).toBe('true')
    await user.click(busy)
    expect(screen.queryByRole('menu')).toBeNull()
    busy.focus()
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    await user.keyboard('{ArrowDown}')
    expect(screen.queryByRole('menu')).toBeNull()
    expect(onRoleChange).toHaveBeenCalledTimes(1)
    expect(onRemove).not.toHaveBeenCalled()
    // Once it settles the menu works again.
    await act(async () => work.resolve())
    // (The app here doesn't store the new role, so Editor shows again.)
    await user.click(roleButton('Theo Park: Editor'))
    expect(screen.getByRole('menu')).toBeTruthy()
  })

  it('re-announces the same words, one status region for everything', async () => {
    const { user } = renderWithSatin(<Harness />)
    const region = screen.getAllByRole('status').find((el) => !el.closest('[data-slot="people-picker"]'))!
    const change = async (name: RegExp) => {
      await user.click(screen.getByRole('button', { name: /^General access / }))
      await user.click(screen.getByRole('menuitemradio', { name }))
    }
    await change(/Anyone with the link/)
    const first = region.firstElementChild
    await change(/Restricted/)
    await change(/Anyone with the link/)
    // The same sentence comes in a new node, so it is read again.
    expect(region.textContent).toBe('Anyone on the internet with the link can open it with Viewer access, no sign-in needed.')
    expect(region.firstElementChild).not.toBe(first)
  })

  it('drops what settles after the dialog closed, and opens again with nothing picked', async () => {
    const invite = deferred()
    const removal = deferred()
    function Reopen() {
      const [open, setOpen] = React.useState(true)
      return (
        <>
          <button onClick={() => setOpen(true)}>Share</button>
          <Harness open={open} onOpenChange={setOpen} onInvite={() => invite.promise} onRemove={() => removal.promise} />
        </>
      )
    }
    const { user } = renderWithSatin(<Reopen />)
    await user.click(roleButton('Theo Park: Editor'))
    await user.click(screen.getByRole('menuitem', { name: 'Remove access' }))
    await user.click(picker())
    await user.keyboard('lena')
    await user.click(screen.getByRole('option', { name: /Lena Fischer/ }))
    await user.click(primary())
    expect(primary().getAttribute('aria-busy')).toBe('true')
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await user.click(screen.getByRole('button', { name: 'Share' }))
    // Reopened clean: no picks, Done idle, Theo's menu idle.
    expect(screen.queryByRole('button', { name: 'Remove Lena Fischer' })).toBeNull()
    expect(primary().textContent).toBe('Done')
    expect(primary().getAttribute('aria-busy')).toBeNull()
    expect(roleButton('Theo Park: Editor').getAttribute('aria-busy')).toBeNull()
    // The old requests settle now: nothing changes and nothing is read out.
    await act(async () => {
      invite.resolve()
      removal.resolve()
    })
    expect(screen.queryByText('Theo Park removed')).toBeNull()
    expect(status()).not.toContain('Invited')
    expect(status()).not.toContain('no longer has access')
  })

  it('closes with Done and forgets removed rows', async () => {
    function Reopen() {
      const [open, setOpen] = React.useState(true)
      return (
        <>
          <button onClick={() => setOpen(true)}>Share</button>
          <Harness open={open} onOpenChange={setOpen} />
        </>
      )
    }
    const { user } = renderWithSatin(<Reopen />)
    await user.click(roleButton('Theo Park: Editor'))
    await user.click(screen.getByRole('menuitem', { name: 'Remove access' }))
    expect(screen.getByText('Theo Park removed')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Done' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await user.click(screen.getByRole('button', { name: 'Share' }))
    expect(screen.queryByText('Theo Park removed')).toBeNull()
  })

  it.each(['light', 'dark'] as const)('has no axe violations, with picks, an error, a removal and the link open, in %s', async (theme) => {
    const { user } = renderWithSatin(<Harness />, { theme })
    await expectNoAxeViolations()
    await user.click(picker())
    await user.paste('ola@northwind.io, nope')
    await user.keyboard('sa')
    await expectNoAxeViolations()
    await user.keyboard('{Escape}')
    await user.click(roleButton('Theo Park: Editor'))
    await expectNoAxeViolations()
    await user.click(screen.getByRole('menuitem', { name: 'Remove access' }))
    await user.click(screen.getByRole('button', { name: /^General access / }))
    await user.click(screen.getByRole('menuitemradio', { name: /Anyone with the link/ }))
    await expectNoAxeViolations()
  })
})
