import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { ApiKeys, type ApiKey, type ApiKeyCreated, type ApiKeyDraft, type ApiKeyScope, type ApiKeysProps } from '../components/api-keys'

const NOW = new Date('2026-12-13T12:00:00')
const HOUR = 3_600_000
const DAY = 24 * HOUR

const SCOPES: ApiKeyScope[] = [
  { id: 'read', label: 'Read', description: 'Projects, issues and comments' },
  { id: 'write', label: 'Write', description: 'Create and edit projects and issues' },
  { id: 'admin', label: 'Admin', description: 'Members, billing and settings' },
]

const KEYS: ApiKey[] = [
  { id: 'ci', name: 'Production CI', prefix: 'sat_live_4f2a', scopes: ['read', 'write'], createdAt: new Date('2026-03-04T10:00:00'), lastUsedAt: new Date(NOW.getTime() - 2 * HOUR), expiresAt: new Date('2027-03-04T10:00:00') },
  { id: 'bot', name: 'Staging bot', prefix: 'sat_live_9c1e', scopes: ['read'], createdAt: new Date('2026-09-14T10:00:00'), lastUsedAt: new Date(NOW.getTime() - 3 * DAY), expiresAt: new Date(NOW.getTime() + 5 * DAY) },
  { id: 'hook', name: 'Legacy webhook', prefix: 'sat_live_02bd', scopes: ['write'], createdAt: new Date('2025-11-02T10:00:00'), lastUsedAt: null, expiresAt: new Date('2026-11-02T10:00:00') },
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

/** Keys kept in state, as an app keeps them: a create puts the key at the top, a revoke marks it. */
function Harness({ onCreate, onRevoke, ...props }: Partial<ApiKeysProps>) {
  const [keys, setKeys] = React.useState(KEYS)
  return (
    <ApiKeys
      keys={keys}
      scopes={SCOPES}
      now={NOW}
      title="API keys"
      onCreate={async (draft) => {
        const result = onCreate
          ? await onCreate(draft)
          : { key: { id: 'new', name: draft.name, prefix: 'sat_live_7d3b', scopes: draft.scopes, createdAt: NOW, lastUsedAt: null, expiresAt: null }, secret: 'sat_live_7d3bQx81LmZp0aTe94RwYc2N' }
        setKeys((k) => [result.key, ...k])
        return result
      }}
      onRevoke={async (id) => {
        await onRevoke?.(id)
        setKeys((k) => k.map((x) => (x.id === id ? { ...x, revoked: true } : x)))
      }}
      {...props}
    />
  )
}

const statusText = () => screen.getAllByRole('status').map((s) => s.textContent).join(' | ')
const rowOf = (name: string) => screen.getByRole('row', { name: new RegExp(name) })

describe('ApiKeys', () => {
  afterEach(() => vi.restoreAllMocks())

  it('lists the keys: masked key, scopes, last use and expiry against `now`', () => {
    renderWithSatin(<Harness />)
    const table = screen.getByRole('table', { name: 'API keys' })
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Name', 'Scopes', 'Last used', 'Expires', 'Actions'])

    const ci = rowOf('Production CI')
    // The bullets are hidden; the key is read by its start.
    expect(within(ci).getByText('Key starts with sat_live_4f2a')).toBeTruthy()
    expect(ci.textContent).toContain('sat_live_4f2a••••')
    expect(ci.textContent).toContain('Created Mar 4, 2026')
    expect(within(ci).getByText('Read')).toBeTruthy()
    expect(within(ci).getByText('Write')).toBeTruthy()
    expect(ci.textContent).toContain('2 hr ago')
    expect(ci.textContent).toContain('Mar 4, 2027')

    const bot = rowOf('Staging bot')
    expect(bot.textContent).toContain('3 days ago')
    expect(within(bot).getByText('Expires in 5 days')).toBeTruthy()

    const hook = rowOf('Legacy webhook')
    expect(hook.textContent).toContain('Never')
    expect(within(hook).getByText('Expired')).toBeTruthy()
    expect(within(hook).getByRole('button', { name: 'Revoke Legacy webhook' })).toBeTruthy()
  })

  it('checks the form on submit: a name, then at least one scope', async () => {
    const onCreate = vi.fn<(draft: ApiKeyDraft) => Promise<ApiKeyCreated>>()
    const { user } = renderWithSatin(<Harness onCreate={onCreate} />)
    await user.click(screen.getByRole('button', { name: 'Create key' }))
    const dialog = screen.getByRole('dialog', { name: 'Create API key' })
    const name = within(dialog).getByRole('textbox', { name: 'Name' })
    expect(document.activeElement).toBe(name)

    await user.click(within(dialog).getByRole('button', { name: 'Create key' }))
    // The same error as the Scopes group's: Free's FieldError, glyph and all.
    const nameError = within(dialog).getByText('Give the key a name.').closest('p')!
    expect(nameError.querySelector('svg')).toBeTruthy()
    expect(name.getAttribute('aria-describedby')).toContain(nameError.id)
    expect(name.getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(name)

    await user.type(name, 'GitHub Actions')
    expect(within(dialog).queryByText('Give the key a name.')).toBeNull()
    await user.keyboard('{Enter}')
    const group = within(dialog).getByRole('group', { name: 'Scopes' })
    const error = within(dialog).getByText('Pick at least one scope.').closest('p')!
    expect(error.querySelector('svg')).toBeTruthy()
    expect(group.getAttribute('aria-describedby')).toContain(error.id)
    expect(document.activeElement).toBe(within(dialog).getByRole('checkbox', { name: 'Read' }))
    expect(onCreate).not.toHaveBeenCalled()
  })

  it('creates a key, shows the secret once, then lights up the new row and returns focus', async () => {
    const work = deferred<ApiKeyCreated>()
    const onCreate = vi.fn((_draft: ApiKeyDraft) => work.promise)
    const { user } = renderWithSatin(<Harness onCreate={onCreate} />)
    const trigger = screen.getByRole('button', { name: 'Create key' })
    await user.click(trigger)
    const dialog = screen.getByRole('dialog', { name: 'Create API key' })
    await user.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'GitHub Actions')
    await user.click(within(dialog).getByRole('checkbox', { name: 'Read' }))
    await user.click(within(dialog).getByRole('checkbox', { name: 'Write' }))
    expect(within(dialog).getByText(/The key stops working on Mar 13, 2027/)).toBeTruthy()

    const submit = within(dialog).getByRole('button', { name: 'Create key' })
    await user.click(submit)
    expect(onCreate).toHaveBeenCalledWith({ name: 'GitHub Actions', scopes: ['read', 'write'], expiresIn: 90 })
    expect(submit.getAttribute('aria-busy')).toBe('true')
    // A second submit while it runs does nothing; nor does Escape.
    await user.click(submit)
    expect(onCreate).toHaveBeenCalledTimes(1)
    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog')).toBeTruthy()

    const key: ApiKey = { id: 'gh', name: 'GitHub Actions', prefix: 'sat_live_7d3b', scopes: ['read', 'write'], createdAt: NOW, expiresAt: new Date(NOW.getTime() + 90 * DAY) }
    await act(async () => work.resolve({ key, secret: 'sat_live_7d3bQx81LmZp0aTe94RwYc2N' }))

    const reveal = screen.getByRole('dialog', { name: 'Copy your new key' })
    // A box that wraps, so the whole key shows; focused, and selected on focus.
    const secret = within(reveal).getByRole('textbox', { name: 'Secret key' })
    expect(secret.textContent).toBe('sat_live_7d3bQx81LmZp0aTe94RwYc2N')
    expect(secret.getAttribute('aria-readonly')).toBe('true')
    expect(document.activeElement).toBe(secret)
    expect(window.getSelection()?.toString()).toBe('sat_live_7d3bQx81LmZp0aTe94RwYc2N')
    expect(secret.getAttribute('aria-describedby')).toContain(within(reveal).getByRole('note').id)
    expect(statusText()).toContain('Key created')

    const write = vi.spyOn(navigator.clipboard, 'writeText')
    await user.click(within(reveal).getByRole('button', { name: 'Copy' }))
    expect(write).toHaveBeenCalledWith('sat_live_7d3bQx81LmZp0aTe94RwYc2N')
    expect(within(reveal).getByRole('button', { name: 'Copied' }).querySelector('[aria-live="polite"]')!.textContent).toBe('Copied')

    await user.click(within(reveal).getByRole('button', { name: 'Done' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(trigger)
    // The new row is at the top and lights up once; the secret is gone with the Dialog.
    const rows = within(screen.getByRole('table')).getAllByRole('row')
    expect(rows[1].textContent).toContain('GitHub Actions')
    expect(rows[1].querySelector('[data-slot="api-keys-flash"]')).toBeTruthy()
    expect(document.body.textContent).not.toContain('sat_live_7d3bQx81LmZp0aTe94RwYc2N')
  })

  it('selects the secret when the clipboard refuses', async () => {
    const { user } = renderWithSatin(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Create key' }))
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Zapier')
    await user.click(screen.getByRole('checkbox', { name: 'Read' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Create key' }))
    const reveal = await screen.findByRole('dialog', { name: 'Copy your new key' })
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('denied'))
    const secret = within(reveal).getByRole('textbox', { name: 'Secret key' })
    await user.click(within(reveal).getByRole('button', { name: 'Copy' }))
    await waitFor(() => expect(within(reveal).getByText(/Couldn’t copy/, { selector: 'p' })).toBeTruthy())
    expect(document.activeElement).toBe(secret)
    expect(window.getSelection()?.toString()).toBe(secret.textContent)
  })

  it('keeps Copy one width: both words sit in the label, the idle one hidden', async () => {
    const { user } = renderWithSatin(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Create key' }))
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Zapier')
    await user.click(screen.getByRole('checkbox', { name: 'Read' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Create key' }))
    const reveal = await screen.findByRole('dialog', { name: 'Copy your new key' })
    const copy = within(reveal).getByRole('button', { name: 'Copy' })
    const hidden = () => Array.from(copy.querySelectorAll('[aria-hidden="true"].invisible'), (n) => n.textContent)
    expect(hidden()).toEqual(['Copy', 'Copied'])
    await user.click(copy)
    expect(copy.textContent).toContain('Copied')
    expect(hidden()).toEqual(['Copy', 'Copied'])
  })

  it.each(['Escape', 'close'] as const)('returns focus to Create key when the reveal closes with %s', async (how) => {
    const { user } = renderWithSatin(<Harness />)
    const trigger = screen.getByRole('button', { name: 'Create key' })
    await user.click(trigger)
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Zapier')
    await user.click(screen.getByRole('checkbox', { name: 'Read' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Create key' }))
    const reveal = await screen.findByRole('dialog', { name: 'Copy your new key' })
    const focus = vi.spyOn(trigger, 'focus')
    if (how === 'Escape') await user.keyboard('{Escape}')
    else await user.click(within(reveal).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(trigger)
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
  })

  it('keeps what was typed when the create fails, and says so', async () => {
    const onCreate = vi.fn(() => Promise.reject(new Error('nope')))
    const { user } = renderWithSatin(<Harness onCreate={onCreate} />)
    await user.click(screen.getByRole('button', { name: 'Create key' }))
    const dialog = screen.getByRole('dialog', { name: 'Create API key' })
    await user.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Zapier')
    await user.click(within(dialog).getByRole('checkbox', { name: 'Admin' }))
    await user.click(within(dialog).getByRole('button', { name: 'Create key' }))
    await waitFor(() => expect(within(dialog).getByText('Couldn’t create the key. Try again.', { selector: 'p' })).toBeTruthy())
    expect((within(dialog).getByRole('textbox', { name: 'Name' }) as HTMLInputElement).value).toBe('Zapier')
    expect(within(dialog).getByRole('checkbox', { name: 'Admin' }).getAttribute('aria-checked')).toBe('true')
    expect(statusText()).toContain('Couldn’t create the key. Try again.')
  })

  it('stays open while the key is on its way, so the secret is never lost', async () => {
    const work = deferred<ApiKeyCreated>()
    const onCreate = vi.fn(() => work.promise)
    const { user } = renderWithSatin(<Harness onCreate={onCreate} />)
    await user.click(screen.getByRole('button', { name: 'Create key' }))
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Zapier')
    await user.click(screen.getByRole('checkbox', { name: 'Read' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('button', { name: 'Close' })).toBeTruthy()
    await user.click(within(dialog).getByRole('button', { name: 'Create key' }))
    // No close button, and Cancel waits.
    expect(within(dialog).queryByRole('button', { name: 'Close' })).toBeNull()
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' })
    expect(cancel.getAttribute('aria-disabled')).toBe('true')
    await user.click(cancel)
    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog', { name: 'Create API key' })).toBeTruthy()
    const key: ApiKey = { id: 'z', name: 'Zapier', prefix: 'sat_live_1111', scopes: ['read'], createdAt: NOW }
    await act(async () => work.resolve({ key, secret: 'sat_live_1111aaaa' }))
    const reveal = screen.getByRole('dialog', { name: 'Copy your new key' })
    expect(within(reveal).getByRole('textbox', { name: 'Secret key' }).textContent).toBe('sat_live_1111aaaa')
    expect(within(reveal).getByRole('button', { name: 'Close' })).toBeTruthy()
  })

  it('revokes after asking: the row turns Revoked, focus moves to the next row, and it is read out', async () => {
    const work = deferred()
    const onRevoke = vi.fn(() => work.promise)
    const { user } = renderWithSatin(<Harness onRevoke={onRevoke} />)
    await user.click(screen.getByRole('button', { name: 'Revoke Production CI' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Revoke “Production CI”?' })
    expect(dialog.textContent).toContain('Apps using this key stop working immediately.')
    const confirm = within(dialog).getByRole('button', { name: 'Revoke key' })
    await user.click(confirm)
    expect(onRevoke).toHaveBeenCalledWith('ci')
    expect(confirm.getAttribute('aria-busy')).toBe('true')
    await user.keyboard('{Escape}')
    expect(screen.getByRole('alertdialog')).toBeTruthy()

    await act(async () => work.resolve())
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    const ci = rowOf('Production CI')
    expect(within(ci).getByText('Revoked')).toBeTruthy()
    expect(within(ci).queryByRole('button')).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Revoke Staging bot' }))
    await waitFor(() => expect(statusText()).toContain('Production CI revoked'))
  })

  it('keeps the Dialog open with a message when the revoke fails', async () => {
    const onRevoke = vi.fn(() => Promise.reject(new Error('nope')))
    const { user } = renderWithSatin(<Harness onRevoke={onRevoke} />)
    await user.click(screen.getByRole('button', { name: 'Revoke Staging bot' }))
    const dialog = screen.getByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Revoke key' }))
    await waitFor(() => expect(within(dialog).getByText('Couldn’t revoke the key. Try again.', { selector: 'p' })).toBeTruthy())
    expect(screen.getByRole('alertdialog')).toBeTruthy()
    expect(screen.getByRole('row', { name: /Staging bot/, hidden: true }).textContent).not.toContain('Revoked')
  })

  it('keeps the revoke Dialog open while it runs, then moves focus and says so', async () => {
    const work = deferred()
    const onRevoke = vi.fn(() => work.promise)
    const { user } = renderWithSatin(<Harness onRevoke={onRevoke} />)
    await user.click(screen.getByRole('button', { name: 'Revoke Production CI' }))
    const dialog = screen.getByRole('alertdialog')
    expect(within(dialog).getByRole('button', { name: 'Close' })).toBeTruthy()
    await user.click(within(dialog).getByRole('button', { name: 'Revoke key' }))
    // No close button, and Cancel waits: the outcome belongs to this Dialog.
    expect(within(dialog).queryByRole('button', { name: 'Close' })).toBeNull()
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' })
    expect(cancel.getAttribute('aria-disabled')).toBe('true')
    await user.click(cancel)
    expect(screen.getByRole('alertdialog', { name: 'Revoke “Production CI”?' })).toBeTruthy()

    await act(async () => work.resolve())
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(within(rowOf('Production CI')).getByText('Revoked')).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Revoke Staging bot' }))
    await waitFor(() => expect(statusText()).toContain('Production CI revoked'))
  })

  it('stacks the rows in a list when it is narrow', () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(420)
    renderWithSatin(<Harness />)
    expect(screen.queryByRole('table')).toBeNull()
    const list = screen.getByRole('list', { name: 'API keys' })
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(3)
    expect(items[0].textContent).toContain('Last used 2 hr ago')
    expect(items[0].textContent).toContain('Expires Mar 4, 2027')
    expect(within(items[1]).getByText('Expires in 5 days')).toBeTruthy()
    expect(items[2].textContent).toContain('Never used')
    expect(within(items[0]).getByRole('button', { name: 'Revoke Production CI' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Create key' }).classList.contains('ms-auto')).toBe(true)
  })

  it('ends an item with its dot when a narrow line wraps, so no line starts with one', () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300)
    renderWithSatin(<Harness />)
    const row = within(screen.getByRole('list', { name: 'API keys' })).getAllByRole('listitem')[0]
    const dots = [...row.querySelectorAll('[aria-hidden]')].filter((el) => el.textContent === '·')
    expect(dots).toHaveLength(2)
    for (const dot of dots) {
      // Inside the item before it, after its text, never first in its group.
      expect(dot.previousElementSibling).toBeTruthy()
      expect(dot.nextElementSibling).toBeNull()
    }
    expect(dots[0].parentElement!.textContent).toContain('sat_live_4f2a')
    expect(dots[1].parentElement!.textContent).toContain('Last used 2 hr ago')
  })

  it('puts Create key under the heading when it is very narrow', () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300)
    const { container } = renderWithSatin(<Harness description="Keys let scripts act for Acme." />)
    expect(container.querySelector('[data-slot="api-keys"]')!.getAttribute('data-layout')).toBe('compact')
    expect(screen.getByRole('list', { name: 'API keys' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Create key' }).classList.contains('ms-auto')).toBe(false)
  })

  it('takes its words from labels', async () => {
    const { user } = renderWithSatin(<Harness title={undefined} />, {
      labels: {
        apiKeys: 'Klucze API',
        apiKeysCreate: 'Utwórz klucz',
        apiKeysColumnLastUsed: 'Ostatnio użyty',
        apiKeysRevokeKey: (name) => `Unieważnij ${name}`,
        apiKeysExpiresSoon: (when) => `Wygasa ${when}`,
        apiKeysCreateTitle: 'Nowy klucz API',
        dateLocale: 'pl-PL',
      },
    })
    expect(screen.getByRole('table', { name: 'Klucze API' })).toBeTruthy()
    expect(screen.getByRole('columnheader', { name: 'Ostatnio użyty' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Unieważnij Staging bot' })).toBeTruthy()
    expect(screen.getByText('Wygasa za 5 dni')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Utwórz klucz' }))
    expect(screen.getByRole('dialog', { name: 'Nowy klucz API' })).toBeTruthy()
  })

  it('has no Create key or Revoke without their callbacks', () => {
    renderWithSatin(<ApiKeys keys={KEYS} scopes={SCOPES} now={NOW} />)
    expect(screen.queryByRole('button', { name: 'Create key' })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Revoke/ })).toBeNull()
    expect(screen.getAllByRole('columnheader')).toHaveLength(4)
  })

  it('says so when there are no keys', () => {
    renderWithSatin(<ApiKeys keys={[]} scopes={SCOPES} now={NOW} />)
    expect(screen.getByText('No API keys yet.')).toBeTruthy()
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s, the list and both Dialogs', async (theme) => {
    const { user } = renderWithSatin(<Harness />, { theme })
    await expectNoAxeViolations()
    await user.click(screen.getByRole('button', { name: 'Create key' }))
    await expectNoAxeViolations()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await user.click(screen.getByRole('button', { name: 'Revoke Production CI' }))
    await expectNoAxeViolations()
  })
})
