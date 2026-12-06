import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin, setReducedMotion } from 'satin-test'
import { Button } from '@uisatin/ui/button'
import {
  ConnectApps,
  ConnectAppsContent,
  ConnectAppsFilters,
  ConnectAppsList,
  ConnectAppsSearch,
  ConnectAppsSection,
  type ConnectAppsCategory,
  type ConnectAppsItem,
  type ConnectAppsProps,
} from '../components/connect-apps'

const logo = <svg aria-hidden viewBox="0 0 24 24" />

const categories: ConnectAppsCategory[] = [
  { id: 'productivity', label: 'Productivity' },
  { id: 'mac', label: 'Mac' },
  { id: 'communication', label: 'Communication' },
  { id: 'design', label: 'Design & media' },
  { id: 'dev', label: 'Developer tools' },
]

/** Seven recommended rows (one past the six featured), three on This Mac, one in no section. */
const items: ConnectAppsItem[] = [
  { id: 'drive', name: 'Google Drive', description: 'Find files in Drive', logo, category: 'productivity', section: 'recommended' },
  { id: 'calendar', name: 'Google Calendar', description: 'See your day', logo, category: 'productivity', section: 'recommended' },
  { id: 'gmail', name: 'Gmail', description: 'Search mail', logo, category: 'communication', section: 'recommended' },
  { id: 'notion', name: 'Notion', description: 'Search pages', logo, category: 'productivity', section: 'recommended', status: 'connected' },
  { id: 'discord', name: 'Discord', description: 'Read channels', logo, category: 'communication', section: 'recommended' },
  { id: 'github', name: 'GitHub', description: 'Review pull requests', logo, category: 'dev', section: 'recommended', status: 'connected' },
  { id: 'figma', name: 'Figma', description: 'Inspect designs', logo, category: 'design', section: 'recommended' },
  { id: 'messages', name: 'Messages', description: 'Read and reply to texts', logo, category: 'communication', section: 'this-mac' },
  { id: 'notes', name: 'Notes', description: 'Find and save notes', logo, category: 'mac', section: 'this-mac', kind: 'skill' },
  { id: 'location', name: 'Location', description: 'Find places near you', logo, category: 'mac', section: 'this-mac', action: 'settings' },
  { id: 'linear', name: 'Linear', description: 'Track issues', logo, category: 'dev' },
]
const byId = (id: string) => items.find((item) => item.id === id)!
/** The items with some statuses changed, as an app passes them back. */
const withStatus = (changes: Record<string, ConnectAppsItem['status']>) =>
  items.map((item) => (item.id in changes ? { ...item, status: changes[item.id] } : item))

/** A promise the test settles by hand. */
function deferred() {
  let resolve!: () => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<void>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

/** An onConnect/onDisconnect whose every call waits on a promise the test settles. */
function controlled() {
  const calls: ReturnType<typeof deferred>[] = []
  const fn = vi.fn((_item: ConnectAppsItem) => {
    const d = deferred()
    calls.push(d)
    return d.promise
  })
  /** Settles the latest call and lets React take the update. */
  const settle = async (ok = true) => {
    await act(async () => {
      if (ok) calls[calls.length - 1].resolve()
      else calls[calls.length - 1].reject(new Error('failed'))
    })
  }
  return { fn, calls, settle }
}

const resolved = () => Promise.resolve()

type Props = Partial<ConnectAppsProps>
/** In place (trigger={null}): no dialog to open, the same body. Every render picks its shell. */
const inPlace = (props: Props = {}) => (
  <ConnectApps shell="dialog" trigger={null} items={items} categories={categories} visibleCategoryCount={4} onConnect={resolved} {...props} />
)
const inDialog = (props: Props = {}) => (
  <ConnectApps shell="dialog" items={items} categories={categories} visibleCategoryCount={4} onConnect={resolved} {...props} />
)

type User = ReturnType<typeof renderWithSatin>['user']
const search = () => screen.getByRole('searchbox', { name: 'Search across apps and skills' })
const radio = (name: string) => screen.getByRole('radio', { name })
/** The connected pill: the first radio while anything is connected. */
const pill = () => screen.getByRole('radio', { name: /^\d+ connected/ })
const checkedRadio = () => screen.getAllByRole('radio').find((r) => r.getAttribute('aria-checked') === 'true')
const rowNames = (list: HTMLElement) => within(list).getAllByRole('listitem').map((li) => li.querySelector('.font-medium')!.textContent)
const status = () => document.querySelector('[data-slot="connect-apps-status"]')!
const alert = () => document.querySelector('[data-slot="connect-apps-alert"]')!
const focused = () => document.activeElement as HTMLElement
const describedBy = (el: HTMLElement) => document.getElementById(el.getAttribute('aria-describedby')!)!.textContent
/** Waits a real stretch of time, past the count's 400 ms debounce. */
const pause = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)))

describe('ConnectApps: shells', () => {
  it('opens the dialog shell from its trigger with the search focused, and Escape gives focus back to the trigger', async () => {
    const { user } = renderWithSatin(inDialog())
    expect(screen.queryByRole('dialog')).toBeNull()
    const trigger = screen.getByRole('button', { name: 'Connect apps' })
    expect(trigger.getAttribute('data-slot')).toBe('connect-apps-trigger')
    await user.click(trigger)
    const dialog = screen.getByRole('dialog', { name: 'Connect apps' })
    expect(dialog.hasAttribute('data-connect-apps')).toBe(true)
    expect(dialog.getAttribute('data-shell')).toBe('dialog')
    expect(describedBy(dialog)).toBe('Browse, search and connect apps and skills')
    await waitFor(() => expect(focused()).toBe(search()))
    expect(screen.getByRole('list', { name: 'Recommended for you' })).toBeTruthy()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(focused()).toBe(trigger))
  })

  it('closes from its Close button', async () => {
    const onOpenChange = vi.fn()
    const { user } = renderWithSatin(inDialog({ defaultOpen: true, onOpenChange }))
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(onOpenChange).toHaveBeenLastCalledWith(false)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('renders the sheet shell with the search first in its body and the connected pill in the chips', () => {
    renderWithSatin(<ConnectApps shell="sheet" defaultOpen items={items} categories={categories} onConnect={resolved} />)
    const sheet = screen.getByRole('dialog', { name: 'Connect apps' })
    expect(sheet.getAttribute('data-shell')).toBe('sheet')
    expect(document.querySelector('[data-slot="connect-apps-trigger"]')!.textContent).toBe('Connect apps')
    // No summary row of its own: the body starts with the search.
    expect(sheet.querySelector('[data-slot="connect-apps-header"]')).toBeNull()
    expect(sheet.querySelector('[data-slot="connect-apps-content"]')!.firstElementChild!.getAttribute('data-slot')).toBe('connect-apps-search')
    expect(within(within(sheet).getByRole('radiogroup', { name: 'Categories' })).getAllByRole('radio')[0]).toBe(pill())
  })

  it('focuses the sheet’s panel on open, not the grip’s Close button or the search', async () => {
    renderWithSatin(<ConnectApps shell="sheet" defaultOpen items={items} onConnect={resolved} />)
    const sheet = screen.getByRole('dialog', { name: 'Connect apps' })
    await waitFor(() => expect(focused()).toBe(sheet))
    expect(sheet.tabIndex).toBe(-1)
  })

  it('closed with focus on a row, the sheet still opens with focus on its panel', async () => {
    const { user } = renderWithSatin(<ConnectApps shell="sheet" items={items} categories={categories} onConnect={resolved} />)
    await user.click(screen.getByRole('button', { name: 'Connect apps' }))
    await waitFor(() => expect(focused()).toBe(screen.getByRole('dialog')))
    act(() => screen.getByRole('button', { name: 'Connect Google Drive' }).focus())
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await user.click(screen.getByRole('button', { name: 'Connect apps' }))
    const sheet = await screen.findByRole('dialog')
    await waitFor(() => expect(focused()).toBe(sheet))
    await pause(50)
    expect(focused()).toBe(sheet)
  })

  it('clears a search with Escape and stays open; Escape in the empty search closes', async () => {
    const onQueryChange = vi.fn()
    const onOpenChange = vi.fn()
    const { user } = renderWithSatin(inDialog({ defaultOpen: true, onQueryChange, onOpenChange }))
    await waitFor(() => expect(focused()).toBe(search()))
    await user.type(search(), 'gi')
    await user.keyboard('{Escape}')
    expect((search() as HTMLInputElement).value).toBe('')
    expect(onQueryChange).toHaveBeenLastCalledWith('')
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(focused()).toBe(search())
    await user.keyboard('{Escape}')
    expect(onOpenChange).toHaveBeenLastCalledWith(false)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('clears a search with Escape in the sheet and in place too', async () => {
    const { user, unmount } = renderWithSatin(<ConnectApps shell="sheet" defaultOpen items={items} onConnect={resolved} />)
    await user.type(search(), 'no')
    await user.keyboard('{Escape}')
    expect((search() as HTMLInputElement).value).toBe('')
    expect(screen.getByRole('dialog')).toBeTruthy()
    unmount()
    const inline = renderWithSatin(inPlace())
    await inline.user.type(search(), 'no')
    await inline.user.keyboard('{Escape}')
    expect((search() as HTMLInputElement).value).toBe('')
  })

  it('renders in place with trigger={null}, a region named by its title', () => {
    renderWithSatin(inPlace({ title: 'Integrations' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    const region = screen.getByRole('region', { name: 'Integrations' })
    expect(region.getAttribute('data-slot')).toBe('connect-apps')
    expect(region.hasAttribute('data-connect-apps')).toBe(true)
    expect(region.getAttribute('data-shell')).toBe('inline')
  })

  it('shows the close button in place when onOpenChange is given, and a press calls it with false', async () => {
    const onOpenChange = vi.fn()
    const { user } = renderWithSatin(inPlace({ onOpenChange }))
    const region = screen.getByRole('region', { name: 'Connect apps' })
    const close = within(region).getByRole('button', { name: 'Close' })
    // The Dialog's own button: tertiary, icon-only, top end of the panel.
    expect(close.className).toContain('absolute')
    expect(close.className).toContain('end-[7px]')
    expect(region.querySelector('h2')!.className).toContain('pe-8')
    await user.click(close)
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange).toHaveBeenLastCalledWith(false)
    // The app decides what replaces it; the panel stays until it does.
    expect(screen.getByRole('region', { name: 'Connect apps' })).toBeTruthy()
  })

  it('has no close button in place without onOpenChange, unless closeButton asks for it', () => {
    const { rerender } = renderWithSatin(inPlace())
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull()
    expect(document.querySelector('h2')!.className).not.toContain('pe-8')
    rerender(inPlace({ closeButton: true }))
    expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy()
    rerender(inPlace({ onOpenChange: () => {}, closeButton: false }))
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull()
  })

  it('hides the dialog’s close button with closeButton={false}', () => {
    renderWithSatin(inDialog({ defaultOpen: true, closeButton: false }))
    const dialog = screen.getByRole('dialog', { name: 'Connect apps' })
    expect(within(dialog).queryByRole('button', { name: 'Close' })).toBeNull()
    expect(dialog.querySelector('[data-slot="connect-apps-header"] > div')!.className).not.toContain('pe-8')
  })

  it('takes a trigger of its own, and disables the default one with disabled', async () => {
    const { user, rerender } = renderWithSatin(inDialog({ trigger: <Button>Add apps</Button> }))
    await user.click(screen.getByRole('button', { name: 'Add apps' }))
    expect(screen.getByRole('dialog', { name: 'Connect apps' })).toBeTruthy()
    rerender(inDialog({ disabled: true, open: false }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect((screen.getByRole('button', { name: 'Connect apps' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('passes other props and ref to the panel', () => {
    const ref = React.createRef<HTMLDivElement>()
    renderWithSatin(inPlace({ ref, id: 'apps', className: 'extra' }))
    expect(ref.current!.getAttribute('data-slot')).toBe('connect-apps')
    expect(ref.current!.id).toBe('apps')
    expect(ref.current!.className).toContain('extra')
  })
})

describe('ConnectApps: rendering', () => {
  it('lists the sections, each a named list, with View all only where rows are left out', () => {
    renderWithSatin(inPlace())
    const recommended = screen.getByRole('list', { name: 'Recommended for you' })
    expect(rowNames(recommended)).toEqual(['Google Drive', 'Google Calendar', 'Gmail', 'Notion', 'Discord', 'GitHub'])
    expect(screen.getByRole('button', { name: 'View all, Recommended for you' }).textContent).toBe('View all')
    expect(rowNames(screen.getByRole('list', { name: 'This Mac' }))).toEqual(['Messages', 'Notes', 'Location'])
    expect(screen.queryByRole('button', { name: 'View all, This Mac' })).toBeNull()
    // Items in no known section close the list under "More apps".
    expect(rowNames(screen.getByRole('list', { name: 'More apps' }))).toEqual(['Linear'])
    expect(screen.queryByRole('heading', { name: 'Results' })).toBeNull()
  })

  it('shows each row’s logo hidden, its name, a Skill badge, a muted description and a named action', () => {
    renderWithSatin(inPlace({ onDisconnect: resolved, onOpenSettings: vi.fn() }))
    const notes = screen.getByText('Notes').closest('li')!
    expect(notes.getAttribute('data-kind')).toBe('skill')
    expect(within(notes).getByText('Skill').closest('[data-slot="badge"]')).toBeTruthy()
    expect(within(notes).getByText('Find and save notes').className).toContain('text-text-muted')
    expect(notes.querySelector('[data-slot="connect-apps-logo"]')!.getAttribute('aria-hidden')).toBe('true')
    expect(screen.getByRole('button', { name: 'Connect Google Drive' }).textContent).toBe('Connect')
    expect(screen.getByRole('button', { name: 'Connected, Notion' }).textContent).toContain('Connected')
    expect(screen.getByRole('button', { name: 'Open settings for Location' }).textContent).toBe('Open settings')
    expect(screen.getByText('Google Drive').closest('li')!.getAttribute('data-status')).toBe('disconnected')
    expect(screen.getByText('Notion').closest('li')!.getAttribute('data-status')).toBe('connected')
  })

  it('has no summary in the header, only the title', () => {
    renderWithSatin(inPlace())
    const header = document.querySelector<HTMLElement>('[data-slot="connect-apps-header"]')!
    expect(header.textContent).toBe('Connect apps')
    expect(within(header).queryByRole('button')).toBeNull()
  })

  it('puts the connected pill first among the chips: up to three logos, hidden, "N connected" naming them, then a divider', () => {
    renderWithSatin(inPlace({ items: withStatus({ drive: 'connected', figma: 'connected' }) }))
    const group = screen.getByRole('radiogroup', { name: 'Categories' })
    const radios = within(group).getAllByRole('radio')
    expect(radios[0]).toBe(screen.getByRole('radio', { name: '4 connected: Google Drive, Notion, GitHub, Figma' }))
    expect(radios[0].textContent).toBe('4 connected')
    expect(radios[0].hasAttribute('data-connected')).toBe(true)
    expect(radios[0].getAttribute('aria-checked')).toBe('false')
    expect(radios[0].querySelector('[aria-hidden="true"]')!.children).toHaveLength(3)
    // The divider sits between the pill and All, decorative.
    const divider = radios[0].nextElementSibling!
    expect(divider.getAttribute('data-slot')).toBe('separator')
    expect(divider.getAttribute('data-orientation')).toBe('vertical')
    expect(divider.getAttribute('role')).toBe('none')
    expect(divider.nextElementSibling).toBe(radio('All'))
  })

  it('leaves the pill and the divider out with nothing connected', () => {
    renderWithSatin(inPlace({ items: withStatus({ notion: undefined, github: undefined }) }))
    expect(screen.queryByRole('radio', { name: /connected/ })).toBeNull()
    expect(document.querySelector('[data-slot="connect-apps-filters"] [data-slot="separator"]')).toBeNull()
    expect(screen.getAllByRole('radio')[0]).toBe(radio('All'))
  })

  it('draws rows as cards that fill on hover, like Free’s interactive List rows', () => {
    renderWithSatin(inPlace())
    const row = screen.getByText('Google Drive').closest('li')!
    for (const name of ['rounded-lg', 'border', 'border-border-default', 'px-3', 'hover:bg-bg-hover', 'transition-colors', 'duration-(--duration-fast)', 'ease-(--ease-out)'])
      expect(row.className.split(' ')).toContain(name)
  })

  it('gives the logo tile the card’s edge and no fill of its own, and the pill’s tiles the same edge', () => {
    renderWithSatin(inPlace())
    const tile = screen.getByText('Google Drive').closest('li')!.querySelector('[data-slot="connect-apps-logo"]')!
    const classes = tile.className.split(' ')
    for (const name of ['grid', 'place-items-center', 'border', 'border-border-default', '[&>*]:block']) expect(classes).toContain(name)
    expect(tile.className).not.toMatch(/\bbg-/)
    for (const small of pill().querySelector('[aria-hidden="true"]')!.children) expect(small.className.split(' ')).toContain('border-border-default')
  })

  it('makes Connect a secondary (outline) Button and colours the Connected check green', () => {
    renderWithSatin(inPlace({ onDisconnect: resolved }))
    expect(screen.getByRole('button', { name: 'Connect Google Drive' }).getAttribute('data-variant')).toBe('secondary')
    const connected = screen.getByRole('button', { name: 'Connected, Notion' })
    expect(connected.querySelector('[data-slot="connect-apps-check"]')).toBeTruthy()
    expect(connected.className).toContain('[&_[data-slot=connect-apps-check]]:text-status-green-fg')
  })

  it('takes custom sections in place of the defaults, the rest under More apps', () => {
    renderWithSatin(inPlace({ sections: [{ id: 'this-mac', label: 'On this computer', featuredCount: 2 }] }))
    expect(screen.queryByRole('list', { name: 'Recommended for you' })).toBeNull()
    expect(rowNames(screen.getByRole('list', { name: 'On this computer' }))).toEqual(['Messages', 'Notes'])
    expect(screen.getByRole('button', { name: 'View all, On this computer' })).toBeTruthy()
    // More apps has the default six featured: 8 items, 6 shown.
    expect(rowNames(screen.getByRole('list', { name: 'More apps' }))).toHaveLength(6)
    expect(screen.getByRole('button', { name: 'View all, More apps' })).toBeTruthy()
  })

  it('derives the categories from the items when none are given, labelled with their ids', () => {
    renderWithSatin(<ConnectApps shell="dialog" trigger={null} items={items} onConnect={resolved} />)
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual(['2 connected', 'All', 'productivity', 'communication', 'dev', 'design', 'mac'])
  })

  it('shows skeleton rows while loading and marks the list busy', () => {
    renderWithSatin(inPlace({ loading: true }))
    const results = document.querySelector('[data-slot="connect-apps-results"]')!
    expect(results.getAttribute('aria-busy')).toBe('true')
    expect(results.querySelector('[data-slot="connect-apps-loading"]')).toBeTruthy()
    expect(screen.queryAllByRole('list')).toHaveLength(0)
  })
})

describe('ConnectApps: filter chips', () => {
  it('is a radiogroup with All checked and the only tab stop; arrows, Home and End move focus, Enter and Space pick', async () => {
    const onCategoryChange = vi.fn()
    const { user } = renderWithSatin(inPlace({ onCategoryChange }))
    const group = screen.getByRole('radiogroup', { name: 'Categories' })
    expect(within(group).getAllByRole('radio').map((r) => r.textContent)).toEqual(['2 connected', 'All', 'Productivity', 'Mac', 'Communication'])
    expect(checkedRadio()).toBe(radio('All'))
    expect(within(group).getAllByRole('radio').map((r) => r.tabIndex)).toEqual([-1, 0, -1, -1, -1])

    await user.click(search())
    await user.tab()
    expect(focused()).toBe(radio('All'))
    await user.keyboard('{ArrowRight}')
    expect(focused()).toBe(radio('Productivity'))
    await user.keyboard('{ArrowDown}')
    expect(focused()).toBe(radio('Mac'))
    await user.keyboard('{ArrowUp}')
    expect(focused()).toBe(radio('Productivity'))
    await user.keyboard('{End}')
    expect(focused()).toBe(radio('Communication'))
    // Past the last, round to the first (the connected pill), and back.
    await user.keyboard('{ArrowRight}')
    expect(focused()).toBe(pill())
    await user.keyboard('{ArrowLeft}')
    expect(focused()).toBe(radio('Communication'))
    await user.keyboard('{Home}')
    expect(focused()).toBe(pill())
    await user.keyboard('{ArrowRight}')
    expect(focused()).toBe(radio('All'))
    // Moving focus picks nothing.
    expect(checkedRadio()).toBe(radio('All'))
    expect(onCategoryChange).not.toHaveBeenCalled()

    await user.keyboard('{ArrowRight}{ArrowRight}{Enter}')
    expect(checkedRadio()).toBe(radio('Mac'))
    expect(onCategoryChange).toHaveBeenLastCalledWith('mac')
    expect(rowNames(screen.getByRole('list', { name: 'Results' }))).toEqual(['Notes', 'Location'])
    await user.keyboard('{ArrowRight} ')
    expect(checkedRadio()).toBe(radio('Communication'))
    expect(onCategoryChange).toHaveBeenLastCalledWith('communication')
    expect(within(group).getAllByRole('radio').map((r) => r.tabIndex)).toEqual([-1, -1, -1, -1, 0])
    // Tab comes back to the picked chip.
    await user.click(search())
    await user.tab()
    expect(focused()).toBe(radio('Communication'))
  })

  it('picks a hidden category from More, which takes its name and look; All stays the tab stop', async () => {
    const onCategoryChange = vi.fn()
    const { user } = renderWithSatin(inPlace({ onCategoryChange }))
    const more = screen.getByRole('button', { name: 'More' })
    expect(more.getAttribute('aria-haspopup')).toBe('menu')
    expect(more.hasAttribute('data-selected')).toBe(false)
    await user.click(more)
    const options = await screen.findAllByRole('menuitemradio')
    expect(options.map((o) => o.textContent)).toEqual(['Design & media', 'Developer tools'])
    await user.click(screen.getByRole('menuitemradio', { name: 'Design & media' }))
    expect(onCategoryChange).toHaveBeenLastCalledWith('design')
    const picked = await screen.findByRole('button', { name: 'Design & media selected' })
    expect(picked.hasAttribute('data-selected')).toBe(true)
    expect(picked.hasAttribute('aria-pressed')).toBe(false)
    expect(checkedRadio()).toBeUndefined()
    expect(screen.getAllByRole('radio').map((r) => r.tabIndex)).toEqual([-1, 0, -1, -1, -1])
    expect(rowNames(screen.getByRole('list', { name: 'Results' }))).toEqual(['Figma'])
    // The menu shows the pick.
    await user.click(picked)
    expect((await screen.findByRole('menuitemradio', { name: 'Design & media' })).getAttribute('aria-checked')).toBe('true')
    await user.keyboard('{Escape}')
    // Back to All: More is More again.
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    await user.click(radio('All'))
    expect(screen.getByRole('button', { name: 'More' }).hasAttribute('data-selected')).toBe(false)
  })

  it('makes All the tab stop when the category starts in More', () => {
    renderWithSatin(inPlace({ defaultCategory: 'dev' }))
    expect(screen.getAllByRole('radio').map((r) => r.tabIndex)).toEqual([-1, 0, -1, -1, -1])
    expect(screen.getByRole('button', { name: 'Developer tools selected' })).toBeTruthy()
  })

  it('has no More chip when every category fits', () => {
    renderWithSatin(inPlace({ visibleCategoryCount: 7 }))
    expect(screen.queryByRole('button', { name: 'More' })).toBeNull()
    // The connected pill, All and the five categories.
    expect(screen.getAllByRole('radio')).toHaveLength(7)
  })

  it('opens the More menu under its own end, the chevron turned up while it is open', async () => {
    const { user } = renderWithSatin(inPlace())
    const more = screen.getByRole('button', { name: 'More' })
    const chevron = more.querySelector('svg')!
    expect(chevron.getAttribute('class')).toContain('group-data-[state=open]/chip:rotate-180')
    expect(more.className).toContain('group/chip')
    expect(more.getAttribute('data-state')).toBe('closed')
    await user.click(more)
    const menu = await screen.findByRole('menu')
    expect(menu.getAttribute('data-align')).toBe('end')
    expect(more.getAttribute('data-state')).toBe('open')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(more.getAttribute('data-state')).toBe('closed'))
  })

  it('reads the arrows the other way round in right-to-left', async () => {
    const { user } = renderWithSatin(inPlace(), { dir: 'rtl' })
    // The handler reads the computed direction; jsdom inherits it from dir on <html>.
    expect(getComputedStyle(radio('All')).direction).toBe('rtl')
    await user.click(search())
    await user.tab()
    expect(focused()).toBe(radio('All'))
    await user.keyboard('{ArrowLeft}')
    expect(focused()).toBe(radio('Productivity'))
    await user.keyboard('{ArrowLeft}')
    expect(focused()).toBe(radio('Mac'))
    await user.keyboard('{ArrowRight}')
    expect(focused()).toBe(radio('Productivity'))
    // Down and up keep their order.
    await user.keyboard('{ArrowDown}')
    expect(focused()).toBe(radio('Mac'))
  })
})

describe('ConnectApps: one line of chips', () => {
  // jsdom has no layout: the row and the measuring copy get widths here, and the test runs the
  // ResizeObserver by hand. The copy's gap reads 0 (no stylesheet), so the widths include it.
  let rowWidth = 0
  const widths: Record<string, number> = { lead: 200, c0: 100, c1: 50, c2: 120, more: 60, m0: 130, m1: 80, m2: 130, m3: 130, m4: 130 }
  const observers: { cb: ResizeObserverCallback }[] = []
  function layout(width: number) {
    rowWidth = width
    observers.length = 0
    vi.stubGlobal(
      'ResizeObserver',
      class {
        cb: ResizeObserverCallback
        constructor(cb: ResizeObserverCallback) {
          this.cb = cb
          observers.push(this)
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const key = this.getAttribute('data-m')
      const w = this.getAttribute('data-slot') === 'connect-apps-filters' ? rowWidth : key ? (widths[key] ?? 0) : 0
      return { x: 0, y: 0, top: 0, left: 0, bottom: 0, right: w, width: w, height: 0, toJSON: () => ({}) } as DOMRect
    })
  }
  const resize = (width: number) => {
    rowWidth = width
    act(() => observers.forEach((o) => o.cb([], o as unknown as ResizeObserver)))
  }
  const visible = () => screen.getAllByRole('radio').map((r) => r.textContent)
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('shows as many categories as fit, the rest in More, and follows the row’s width', async () => {
    layout(400)
    const { user } = renderWithSatin(inPlace())
    // 200 + Productivity 100 + More 60 fits 400; Mac would make it 410.
    expect(visible()).toEqual(['2 connected', 'All', 'Productivity'])
    await user.click(screen.getByRole('button', { name: 'More' }))
    expect((await screen.findAllByRole('menuitemradio')).map((o) => o.textContent)).toEqual([
      'Mac',
      'Communication',
      'Design & media',
      'Developer tools',
    ])
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    // Wider: up to visibleCategoryCount, More still holding the rest.
    resize(600)
    expect(visible()).toEqual(['2 connected', 'All', 'Productivity', 'Mac', 'Communication'])
    expect(screen.getByRole('button', { name: 'More' })).toBeTruthy()
    // Narrower than anything: the pill, the divider and All stay.
    resize(100)
    expect(visible()).toEqual(['2 connected', 'All'])
    expect(document.querySelector('[data-slot="connect-apps-filters"] [role="radiogroup"] [data-slot="separator"]')).toBeTruthy()
  })

  it('shows every category with no More when they all fit under the cap', () => {
    layout(2000)
    renderWithSatin(inPlace({ visibleCategoryCount: 7 }))
    expect(visible()).toHaveLength(7)
    expect(screen.queryByRole('button', { name: 'More' })).toBeNull()
  })

  it('moves a pick that no longer fits into More, which takes its name; All becomes the tab stop', async () => {
    layout(600)
    const { user } = renderWithSatin(inPlace())
    await user.click(radio('Communication'))
    expect(screen.getAllByRole('radio').map((r) => r.tabIndex)).toEqual([-1, -1, -1, -1, 0])
    // Narrower: More named "Communication" (130) leaves room for no category.
    resize(400)
    expect(visible()).toEqual(['2 connected', 'All'])
    expect(screen.getByRole('button', { name: 'Communication selected' }).hasAttribute('data-selected')).toBe(true)
    expect(checkedRadio()).toBeUndefined()
    expect(screen.getAllByRole('radio').map((r) => r.tabIndex)).toEqual([-1, 0])
    // Arrows wrap over the radios left.
    await user.click(search())
    await user.tab()
    expect(focused()).toBe(radio('All'))
    await user.keyboard('{End}')
    expect(focused()).toBe(radio('All'))
    await user.keyboard('{ArrowRight}')
    expect(focused()).toBe(pill())
    // Wide again: the pick is a radio, checked and the tab stop.
    resize(600)
    expect(checkedRadio()).toBe(radio('Communication'))
    expect(radio('Communication').tabIndex).toBe(0)
  })

  it('keeps one line in the Sheet too, with no sideways scroll', () => {
    layout(400)
    renderWithSatin(<ConnectApps shell="sheet" defaultOpen items={items} categories={categories} visibleCategoryCount={4} onConnect={resolved} />)
    const group = screen.getByRole('radiogroup', { name: 'Categories' })
    for (const name of ['flex-nowrap', 'overflow-hidden']) expect(group.className.split(' ')).toContain(name)
    expect(document.querySelector('[data-slot="connect-apps-filters"]')!.className).not.toContain('overflow-x-auto')
    expect(visible()).toEqual(['2 connected', 'All', 'Productivity'])
  })

  it('keeps the measuring copy hidden and out of reach', () => {
    renderWithSatin(inPlace())
    const copy = document.querySelector('[data-slot="connect-apps-filters-copy"]')!
    expect(copy.parentElement!.getAttribute('aria-hidden')).toBe('true')
    expect(copy.parentElement!.hasAttribute('inert')).toBe(true)
    // Without layout (the server, jsdom) the row shows up to the cap.
    expect(visible()).toEqual(['2 connected', 'All', 'Productivity', 'Mac', 'Communication'])
  })
})

describe('ConnectApps: search', () => {
  it.each([
    ['the name, trimmed and in any case', '  DRIVE ', ['Google Drive']],
    ['the description', 'reply', ['Messages']],
    ['the category’s label', 'developer', ['GitHub', 'Linear']],
    ['"skill" for skills', 'skill', ['Notes']],
  ])('matches %s', async (_what, query, found) => {
    const { user } = renderWithSatin(inPlace())
    await user.type(search(), query)
    expect(rowNames(screen.getByRole('list', { name: 'Results' }))).toEqual(found)
    expect(screen.queryByRole('list', { name: 'Recommended for you' })).toBeNull()
    // The heading's count.
    expect(screen.getByRole('heading', { name: 'Results' }).nextElementSibling!.textContent).toBe(
      found.length === 1 ? '1 app' : `${found.length} apps`,
    )
  })

  it('finds skills by the translated Skill label too', async () => {
    const { user } = renderWithSatin(inPlace(), { labels: { skill: 'Umiejętność' } })
    await user.type(search(), 'umiejęt')
    expect(rowNames(screen.getByRole('list', { name: 'Results' }))).toEqual(['Notes'])
  })

  it('keeps only what matches both the search and the category, and lists every match with no View all', async () => {
    const { user } = renderWithSatin(inPlace())
    await user.type(search(), 'search')
    expect(rowNames(screen.getByRole('list', { name: 'Results' }))).toEqual(['Gmail', 'Notion'])
    await user.click(radio('Productivity'))
    expect(rowNames(screen.getByRole('list', { name: 'Results' }))).toEqual(['Notion'])
    await user.clear(search())
    expect(rowNames(screen.getByRole('list', { name: 'Results' }))).toEqual(['Google Drive', 'Google Calendar', 'Notion'])
    await user.click(radio('All'))
    // "e" finds more than six rows: Results never holds any back.
    await user.type(search(), 'e')
    expect(rowNames(screen.getByRole('list', { name: 'Results' })).length).toBeGreaterThan(6)
    expect(screen.queryByRole('button', { name: /^View all/ })).toBeNull()
  })

  it('shows the empty state with Clear filters, which empties the search, picks All and focuses the search', async () => {
    const onQueryChange = vi.fn()
    const onCategoryChange = vi.fn()
    const { user } = renderWithSatin(inPlace({ onQueryChange, onCategoryChange, defaultCategory: 'mac' }))
    await user.type(search(), 'zzz')
    expect(screen.queryByRole('list')).toBeNull()
    const empty = document.querySelector<HTMLElement>('[data-slot="connect-apps-empty"]')!
    expect(within(empty).getByText('No results for “zzz”')).toBeTruthy()
    expect(within(empty).getByText('Try another search or category.')).toBeTruthy()
    await user.click(within(empty).getByRole('button', { name: 'Clear filters' }))
    expect((search() as HTMLInputElement).value).toBe('')
    expect(checkedRadio()).toBe(radio('All'))
    expect(onQueryChange).toHaveBeenLastCalledWith('')
    expect(onCategoryChange).toHaveBeenLastCalledWith('all')
    expect(focused()).toBe(search())
    expect(screen.getByRole('list', { name: 'Recommended for you' })).toBeTruthy()
  })

  it('titles the empty state "No apps found" when only the filter finds nothing', () => {
    renderWithSatin(inPlace({ items: withStatus({ notion: undefined, github: undefined }), defaultCategory: 'connected' }))
    expect(screen.getByText('No apps found')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeTruthy()
  })

  it('shows the empty state without Clear filters when there are no items at all', () => {
    renderWithSatin(inPlace({ items: [] }))
    expect(screen.getByText('No apps found')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull()
  })

  it('reads the count out politely once the search settles, and not again when it hasn’t changed', async () => {
    const { user } = renderWithSatin(inPlace())
    const region = status()
    expect(region.getAttribute('role')).toBe('status')
    expect(region.getAttribute('aria-live')).toBe('polite')
    // Nothing read on mount.
    expect(region.textContent).toBe('')
    let said = 0
    const observer = new MutationObserver((records) => records.forEach((r) => (said += r.addedNodes.length)))
    observer.observe(region, { childList: true })

    await user.type(search(), 'goo')
    // Debounced: typing alone says nothing yet.
    expect(region.textContent).toBe('')
    await waitFor(() => expect(region.textContent).toBe('2 apps'))
    expect(said).toBe(1)
    // A different search with the same count is not read again.
    await user.type(search(), 'gle')
    await pause(600)
    expect(region.textContent).toBe('2 apps')
    expect(said).toBe(1)
    // Nothing found is.
    await user.type(search(), 'zzz')
    await waitFor(() => expect(region.textContent).toBe('No apps found'))
    expect(said).toBe(2)
    observer.disconnect()
  })

  it('reads the count when a chip changes the filter', async () => {
    const { user } = renderWithSatin(inPlace())
    await user.click(radio('Mac'))
    await waitFor(() => expect(status().textContent).toBe('2 apps'))
  })
})

describe('ConnectApps: the "/" shortcut', () => {
  it('focuses the search from elsewhere in the panel, without typing the slash', async () => {
    const { user } = renderWithSatin(inPlace())
    act(() => radio('All').focus())
    await user.keyboard('/')
    expect(focused()).toBe(search())
    expect((search() as HTMLInputElement).value).toBe('')
    expect(search().getAttribute('aria-keyshortcuts')).toBe('/')
  })

  it('types a slash inside the search and other text fields', async () => {
    const { user } = renderWithSatin(inPlace({ toolbarAction: <input aria-label="Note" /> }))
    await user.type(search(), 'a/b')
    expect((search() as HTMLInputElement).value).toBe('a/b')
    const note = screen.getByRole('textbox', { name: 'Note' })
    await user.type(note, '/')
    expect(focused()).toBe(note)
    expect((note as HTMLInputElement).value).toBe('/')
  })

  it('leaves menus alone', async () => {
    const { user } = renderWithSatin(inPlace())
    await user.click(screen.getByRole('button', { name: 'More' }))
    await screen.findAllByRole('menuitemradio')
    await user.keyboard('/')
    expect(focused().closest('[role="menu"]')).toBeTruthy()
  })

  it('does nothing with searchShortcut={false} or with a modifier', async () => {
    const { user, rerender } = renderWithSatin(inPlace({ searchShortcut: false }))
    expect(search().hasAttribute('aria-keyshortcuts')).toBe(false)
    act(() => radio('All').focus())
    await user.keyboard('/')
    expect(focused()).toBe(radio('All'))
    rerender(inPlace())
    await user.keyboard('{Control>}/{/Control}')
    expect(focused()).toBe(radio('All'))
  })

  it('works in the open dialog and never while it is closed', async () => {
    const { user } = renderWithSatin(inDialog())
    const trigger = screen.getByRole('button', { name: 'Connect apps' })
    act(() => trigger.focus())
    await user.keyboard('/')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(focused()).toBe(trigger)
    await user.click(trigger)
    await waitFor(() => expect(focused()).toBe(search()))
    act(() => radio('Mac').focus())
    await user.keyboard('/')
    expect(focused()).toBe(search())
  })
})

describe('ConnectApps: connecting', () => {
  it('goes Connect → Connecting (busy, clicks ignored, focus kept) → Connected, announced, with the summary following', async () => {
    const connect = controlled()
    const { user } = renderWithSatin(inPlace({ onConnect: connect.fn, onDisconnect: resolved }))
    const button = screen.getByRole('button', { name: 'Connect Google Drive' })
    await user.click(button)
    expect(connect.fn).toHaveBeenCalledWith(byId('drive'))
    expect(button.getAttribute('aria-busy')).toBe('true')
    expect(screen.getByRole('button', { name: 'Connecting Google Drive' })).toBe(button)
    expect(button.closest('li')!.getAttribute('data-status')).toBe('connecting')
    await user.click(button)
    expect(connect.fn).toHaveBeenCalledTimes(1)
    expect(focused()).toBe(button)

    await connect.settle()
    const trigger = screen.getByRole('button', { name: 'Connected, Google Drive' })
    expect(focused()).toBe(trigger)
    expect(trigger.closest('li')!.getAttribute('data-status')).toBe('connected')
    expect(pill().getAttribute('aria-label')).toBe('3 connected: Google Drive, Notion, GitHub')
    expect(status().textContent).toBe('Connected Google Drive')
  })

  it('disconnects from the Connected menu: busy menu button, then Connect again with focus on it, announced', async () => {
    const disconnect = controlled()
    const { user } = renderWithSatin(inPlace({ onDisconnect: disconnect.fn }))
    const trigger = screen.getByRole('button', { name: 'Connected, Notion' })
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu')
    await user.click(trigger)
    await user.click(await screen.findByRole('menuitem', { name: 'Disconnect' }))
    expect(disconnect.fn).toHaveBeenCalledWith(byId('notion'))
    const busy = await screen.findByRole('button', { name: 'Disconnecting Notion' })
    expect(busy.getAttribute('aria-busy')).toBe('true')
    await waitFor(() => expect(focused()).toBe(busy))
    // A spinning menu button doesn't open.
    await user.click(busy)
    expect(screen.queryByRole('menu')).toBeNull()
    // Still counted while it disconnects.
    expect(pill().textContent).toBe('2 connected')

    await disconnect.settle()
    const connect = screen.getByRole('button', { name: 'Connect Notion' })
    expect(focused()).toBe(connect)
    expect(pill().getAttribute('aria-label')).toBe('1 connected: GitHub')
    expect(status().textContent).toBe('Disconnected Notion')
    expect(disconnect.fn).toHaveBeenCalledTimes(1)
  })

  it('shows Retry after a failed connect, says why, and Retry connects the same item again', async () => {
    const connect = controlled()
    const { user } = renderWithSatin(inPlace({ onConnect: connect.fn, onDisconnect: resolved }))
    const button = screen.getByRole('button', { name: 'Connect Google Drive' })
    await user.click(button)
    await connect.settle(false)

    const retry = screen.getByRole('button', { name: 'Retry connecting Google Drive' })
    expect(retry).toBe(button)
    expect(retry.textContent).toBe('Retry')
    expect(focused()).toBe(retry)
    expect(retry.closest('li')!.getAttribute('data-status')).toBe('error')
    expect(describedBy(retry)).toBe('Couldn’t connect Google Drive')
    expect(alert().getAttribute('aria-live')).toBe('assertive')
    expect(alert().textContent).toBe('Couldn’t connect Google Drive')
    // The description gives way to the failure.
    expect(screen.queryByText('Find files in Drive')).toBeNull()

    await user.click(retry)
    expect(connect.fn).toHaveBeenCalledTimes(2)
    expect(connect.fn).toHaveBeenLastCalledWith(byId('drive'))
    expect(screen.getByRole('button', { name: 'Connecting Google Drive' }).getAttribute('aria-busy')).toBe('true')
    await connect.settle()
    expect(focused()).toBe(screen.getByRole('button', { name: 'Connected, Google Drive' }))
    expect(screen.getByText('Find files in Drive')).toBeTruthy()
  })

  it('shows Retry after a failed disconnect, and Retry disconnects again', async () => {
    const connect = vi.fn(resolved)
    const disconnect = controlled()
    const { user } = renderWithSatin(inPlace({ onConnect: connect, onDisconnect: disconnect.fn }))
    await user.click(screen.getByRole('button', { name: 'Connected, Notion' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Disconnect' }))
    await waitFor(() => expect(focused()).toBe(screen.getByRole('button', { name: 'Disconnecting Notion' })))
    await disconnect.settle(false)

    const retry = screen.getByRole('button', { name: 'Retry disconnecting Notion' })
    expect(alert().textContent).toBe('Couldn’t disconnect Notion')
    expect(describedBy(retry)).toBe('Couldn’t disconnect Notion')
    // Still connected as far as anyone can tell.
    expect(pill().textContent).toBe('2 connected')
    await waitFor(() => expect(focused()).toBe(retry))

    await user.click(retry)
    expect(disconnect.fn).toHaveBeenCalledTimes(2)
    expect(disconnect.fn).toHaveBeenLastCalledWith(byId('notion'))
    expect(connect).not.toHaveBeenCalled()
    // The Retry button spins, not the menu.
    expect(screen.getByRole('button', { name: 'Disconnecting Notion' })).toBe(retry)
    await disconnect.settle()
    expect(focused()).toBe(screen.getByRole('button', { name: 'Connect Notion' }))
  })

  it('treats an onConnect that throws as a failure', async () => {
    const { user } = renderWithSatin(
      inPlace({
        onConnect: () => {
          throw new Error('no')
        },
      }),
    )
    await user.click(screen.getByRole('button', { name: 'Connect Gmail' }))
    expect(await screen.findByRole('button', { name: 'Retry connecting Gmail' })).toBeTruthy()
  })

  it('lets the app’s status win once it changes mid-flight', async () => {
    const connect = controlled()
    const props = { onConnect: connect.fn, onDisconnect: resolved }
    const { user, rerender } = renderWithSatin(inPlace(props))
    await user.click(screen.getByRole('button', { name: 'Connect Google Drive' }))
    expect(screen.getByRole('button', { name: 'Connecting Google Drive' })).toBeTruthy()
    // The app says it's connected before the promise settles.
    rerender(inPlace({ ...props, items: withStatus({ drive: 'connected' }) }))
    expect(screen.getByRole('button', { name: 'Connected, Google Drive' })).toBeTruthy()
    await connect.settle()
    expect(screen.getByRole('button', { name: 'Connected, Google Drive' })).toBeTruthy()
    // And nothing of the component's own is left to override the app later.
    rerender(inPlace({ ...props, items: withStatus({ drive: 'disconnected' }) }))
    expect(screen.getByRole('button', { name: 'Connect Google Drive' })).toBeTruthy()
  })

  it('lets the app’s status win over a settled result as soon as it changes', async () => {
    const connect = controlled()
    const props = { onConnect: connect.fn, onDisconnect: resolved }
    const { user, rerender } = renderWithSatin(inPlace(props))
    await user.click(screen.getByRole('button', { name: 'Connect Gmail' }))
    await connect.settle()
    expect(screen.getByRole('button', { name: 'Connected, Gmail' })).toBeTruthy()
    rerender(inPlace({ ...props, items: withStatus({ gmail: 'error' }) }))
    expect(screen.getByRole('button', { name: 'Retry connecting Gmail' })).toBeTruthy()
    // The settled result is gone for good: when the app says disconnected, it is.
    rerender(inPlace({ ...props, items: withStatus({ gmail: 'disconnected' }) }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Connect Gmail' })).toBeTruthy())
  })

  it('drops its own result when the app set the same status inside onConnect, so a later disconnected wins', async () => {
    const gate = deferred()
    let setList!: (list: ConnectAppsItem[]) => void
    function App() {
      const [list, set] = React.useState(items)
      setList = set
      // The app updates its items just before its promise resolves, as a store would.
      return inPlace({ items: list, onDisconnect: resolved, onConnect: (item) => gate.promise.then(() => set(withStatus({ [item.id]: 'connected' }))) })
    }
    const { user } = renderWithSatin(<App />)
    await user.click(screen.getByRole('button', { name: 'Connect Gmail' }))
    await act(async () => gate.resolve())
    expect(screen.getByRole('button', { name: 'Connected, Gmail' })).toBeTruthy()
    act(() => setList(withStatus({ gmail: 'disconnected' })))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Connect Gmail' })).toBeTruthy())
  })

  it('keeps a failed disconnect a disconnect when the app reports the error too', async () => {
    const disconnect = controlled()
    const props = { onDisconnect: disconnect.fn }
    const { user, rerender } = renderWithSatin(inPlace(props))
    await user.click(screen.getByRole('button', { name: 'Connected, Notion' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Disconnect' }))
    await waitFor(() => expect(focused()).toBe(screen.getByRole('button', { name: 'Disconnecting Notion' })))
    // The app reports the error before the promise rejects.
    rerender(inPlace({ ...props, items: withStatus({ notion: 'error' }) }))
    await disconnect.settle(false)
    const retry = screen.getByRole('button', { name: 'Retry disconnecting Notion' })
    expect(describedBy(retry)).toBe('Couldn’t disconnect Notion')
    await user.click(retry)
    expect(disconnect.fn).toHaveBeenCalledTimes(2)
  })

  it('keeps a failed disconnect a disconnect when the app sets error inside onDisconnect', async () => {
    const gate = deferred()
    const onConnect = vi.fn(resolved)
    function App() {
      const [list, set] = React.useState(items)
      return inPlace({
        items: list,
        onConnect,
        onDisconnect: (item) =>
          gate.promise.then(() => {
            set(withStatus({ [item.id]: 'error' }))
            throw new Error('failed')
          }),
      })
    }
    const { user } = renderWithSatin(<App />)
    await user.click(screen.getByRole('button', { name: 'Connected, Notion' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Disconnect' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Disconnecting Notion' })).toBeTruthy())
    await act(async () => gate.resolve())
    await waitFor(() => expect(screen.getByRole('button', { name: 'Retry disconnecting Notion' })).toBeTruthy())
    expect(onConnect).not.toHaveBeenCalled()
  })

  it('shows Retry for an error the app reports, and Retry connects', async () => {
    const connect = vi.fn(resolved)
    const errored = withStatus({ discord: 'error' })
    const { user } = renderWithSatin(inPlace({ onConnect: connect, items: errored }))
    const retry = screen.getByRole('button', { name: 'Retry connecting Discord' })
    expect(describedBy(retry)).toBe('Couldn’t connect Discord')
    await user.click(retry)
    expect(connect).toHaveBeenCalledWith(errored.find((i) => i.id === 'discord'))
  })

  it('shows a busy Connect for a status of connecting from the app', () => {
    renderWithSatin(inPlace({ items: withStatus({ figma: 'connecting' }), defaultExpandedSections: ['recommended'] }))
    expect(screen.getByRole('button', { name: 'Connecting Figma' }).getAttribute('aria-busy')).toBe('true')
  })

  it('runs onOpenSettings from a settings row', async () => {
    const onOpenSettings = vi.fn()
    const { user } = renderWithSatin(inPlace({ onOpenSettings }))
    await user.click(screen.getByRole('button', { name: 'Open settings for Location' }))
    expect(onOpenSettings).toHaveBeenCalledWith(byId('location'))
  })

  it('runs onManage from the menu, as a link when the item has an href', async () => {
    const onManage = vi.fn()
    const linked = items.map((item) => (item.id === 'github' ? { ...item, href: '/settings/github' } : item))
    const { user } = renderWithSatin(inPlace({ items: linked, onManage, onDisconnect: resolved }))
    await user.click(screen.getByRole('button', { name: 'Connected, Notion' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Manage' }))
    expect(onManage).toHaveBeenCalledWith(byId('notion'))
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    await user.click(screen.getByRole('button', { name: 'Connected, GitHub' }))
    const link = await screen.findByRole('menuitem', { name: 'Manage' })
    expect(link.tagName).toBe('A')
    expect(link.getAttribute('href')).toBe('/settings/github')
    expect(screen.getByRole('menuitem', { name: 'Disconnect' })).toBeTruthy()
  })

  it('shows Connected as plain text when there is nothing to do with it', () => {
    renderWithSatin(inPlace())
    expect(screen.queryByRole('button', { name: 'Connected, Notion' })).toBeNull()
    const row = screen.getByText('Notion').closest('li')!
    expect(within(row).getByText('Connected')).toBeTruthy()
    expect(within(row).queryByRole('button')).toBeNull()
  })

  it('leaves Disconnect out without onDisconnect', async () => {
    const { user } = renderWithSatin(inPlace({ onManage: vi.fn() }))
    await user.click(screen.getByRole('button', { name: 'Connected, Notion' }))
    await screen.findByRole('menuitem', { name: 'Manage' })
    expect(screen.queryByRole('menuitem', { name: 'Disconnect' })).toBeNull()
  })
})

describe('ConnectApps: composed body', () => {
  const compose = (body: React.ReactNode, props: Props = {}) => (
    <ConnectApps shell="dialog" trigger={null} items={items} categories={categories} visibleCategoryCount={4} onConnect={resolved} {...props}>
      <ConnectAppsContent>{body}</ConnectAppsContent>
    </ConnectApps>
  )

  it('filters with ConnectAppsList: the search and the chips narrow it, Clear filters included', async () => {
    const ref = React.createRef<HTMLDivElement>()
    const { user } = renderWithSatin(
      compose(
        <>
          <ConnectAppsSearch />
          <ConnectAppsFilters />
          <ConnectAppsList ref={ref} className="extra" />
        </>,
      ),
    )
    expect(ref.current!.getAttribute('data-slot')).toBe('connect-apps-results')
    expect(ref.current!.className).toContain('extra')
    expect(screen.getByRole('list', { name: 'Recommended for you' })).toBeTruthy()
    await user.type(search(), 'google')
    expect(rowNames(screen.getByRole('list', { name: 'Results' }))).toEqual(['Google Drive', 'Google Calendar'])
    await user.click(radio('Mac'))
    expect(screen.getByText('No results for “google”')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(screen.getByRole('list', { name: 'Recommended for you' })).toBeTruthy()
  })

  it('lists a ConnectAppsSection whole, whatever the search', () => {
    renderWithSatin(compose(<ConnectAppsSection section={{ id: 'this-mac', label: 'This Mac' }} />, { defaultQuery: 'google' }))
    expect(rowNames(screen.getByRole('list', { name: 'This Mac' }))).toEqual(['Messages', 'Notes', 'Location'])
  })
})

describe('ConnectApps: the Connected filter', () => {
  it('turns on from the pill: checked, the tab stop, the connected rows, onConnectedClick first', async () => {
    const onConnectedClick = vi.fn()
    const onCategoryChange = vi.fn()
    const { user } = renderWithSatin(inPlace({ onConnectedClick, onCategoryChange, onDisconnect: resolved }))
    await user.click(pill())
    expect(onConnectedClick).toHaveBeenCalledTimes(1)
    expect(onConnectedClick.mock.calls[0][0].type).toBe('click')
    expect(onCategoryChange).toHaveBeenLastCalledWith('connected')
    expect(checkedRadio()).toBe(pill())
    expect(pill().hasAttribute('data-selected')).toBe(true)
    expect(screen.getAllByRole('radio').map((r) => r.tabIndex)).toEqual([0, -1, -1, -1, -1])
    expect(rowNames(screen.getByRole('list', { name: 'Results' }))).toEqual(['Notion', 'GitHub'])
    await waitFor(() => expect(status().textContent).toBe('2 apps'))
    // All turns it off; the pill stays while anything is connected.
    await user.click(radio('All'))
    expect(checkedRadio()).toBe(radio('All'))
    expect(pill().getAttribute('aria-checked')).toBe('false')
  })

  it('picks the pill from the keyboard too', async () => {
    const onConnectedClick = vi.fn()
    const { user } = renderWithSatin(inPlace({ onConnectedClick }))
    act(() => radio('All').focus())
    await user.keyboard('{ArrowLeft}')
    expect(focused()).toBe(pill())
    await user.keyboard('{Enter}')
    expect(onConnectedClick).toHaveBeenCalledTimes(1)
    expect(checkedRadio()).toBe(pill())
  })

  it('stays off when onConnectedClick calls preventDefault', async () => {
    const onCategoryChange = vi.fn()
    const { user } = renderWithSatin(inPlace({ onCategoryChange, onConnectedClick: (event) => event.preventDefault() }))
    await user.click(pill())
    expect(onCategoryChange).not.toHaveBeenCalled()
    expect(checkedRadio()).toBe(radio('All'))
  })

  it('is cleared by Clear filters', async () => {
    const { user } = renderWithSatin(inPlace({ defaultCategory: 'connected', defaultQuery: 'zzz' }))
    expect(checkedRadio()).toBe(pill())
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(checkedRadio()).toBe(radio('All'))
  })

  it('keeps the picked pill at "0 connected" until another chip is picked, then drops it and the divider', async () => {
    const { user } = renderWithSatin(inPlace({ items: withStatus({ notion: undefined, github: undefined }), defaultCategory: 'connected' }))
    expect(pill().textContent).toBe('0 connected')
    expect(pill().getAttribute('aria-label')).toBe('0 connected')
    expect(checkedRadio()).toBe(pill())
    expect(pill().tabIndex).toBe(0)
    expect(pill().querySelector('[aria-hidden="true"]')).toBeNull()
    await user.click(radio('All'))
    expect(screen.queryByRole('radio', { name: /connected/ })).toBeNull()
    expect(document.querySelector('[data-slot="connect-apps-filters"] [data-slot="separator"]')).toBeNull()
  })

  /** Disconnects a row through its menu and waits until it's gone. */
  async function disconnectRow(user: User, name: string, disconnect: ReturnType<typeof controlled>) {
    await user.click(screen.getByRole('button', { name: `Connected, ${name}` }))
    await user.click(await screen.findByRole('menuitem', { name: 'Disconnect' }))
    await waitFor(() => expect(focused()).toBe(screen.getByRole('button', { name: `Disconnecting ${name}` })))
    await disconnect.settle()
    await waitFor(() => expect(screen.queryByText(name)).toBeNull())
  }

  it('moves focus to the next row when Disconnect removes one, else the previous, else the search', async () => {
    const disconnect = controlled()
    const { user } = renderWithSatin(inPlace({ items: withStatus({ figma: 'connected' }), defaultCategory: 'connected', onDisconnect: disconnect.fn }))
    expect(rowNames(screen.getByRole('list', { name: 'Results' }))).toEqual(['Notion', 'GitHub', 'Figma'])
    await disconnectRow(user, 'GitHub', disconnect)
    await waitFor(() => expect(focused()).toBe(screen.getByRole('button', { name: 'Connected, Figma' })))
    await disconnectRow(user, 'Figma', disconnect)
    await waitFor(() => expect(focused()).toBe(screen.getByRole('button', { name: 'Connected, Notion' })))
    await disconnectRow(user, 'Notion', disconnect)
    await waitFor(() => expect(focused()).toBe(search()))
    expect(screen.getByText('No apps found')).toBeTruthy()
    // The pill stays picked, at 0, so the chips keep their tab stop.
    expect(checkedRadio()).toBe(pill())
    expect(pill().textContent).toBe('0 connected')
  })

  it('moves focus on even when Disconnect settles before the menu hands focus back', async () => {
    const { user } = renderWithSatin(inPlace({ items: withStatus({ figma: 'connected' }), defaultCategory: 'connected', onDisconnect: resolved }))
    await user.click(screen.getByRole('button', { name: 'Connected, GitHub' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Disconnect' }))
    await waitFor(() => expect(screen.queryByText('GitHub')).toBeNull())
    await waitFor(() => expect(focused()).toBe(screen.getByRole('button', { name: 'Connected, Figma' })))
  })
})

describe('ConnectApps: View all', () => {
  it('shows the rest of the section, reports it, and focuses the first new row', async () => {
    const onExpandedChange = vi.fn()
    const { user } = renderWithSatin(inPlace({ onExpandedChange }))
    await user.click(screen.getByRole('button', { name: 'View all, Recommended for you' }))
    expect(onExpandedChange).toHaveBeenCalledWith(['recommended'])
    const list = screen.getByRole('list', { name: 'Recommended for you' })
    expect(rowNames(list)).toHaveLength(7)
    expect(screen.queryByRole('button', { name: 'View all, Recommended for you' })).toBeNull()
    expect(focused()).toBe(screen.getByRole('button', { name: 'Connect Figma' }))
    // The new row fades in; the ones already there don't.
    const rows = within(list).getAllByRole('listitem')
    expect(rows.map((row) => row.hasAttribute('data-reveal'))).toEqual([false, false, false, false, false, false, true])
  })

  it('keeps the search and the category apart, and stays expanded after them', async () => {
    const { user } = renderWithSatin(inPlace())
    await user.click(screen.getByRole('button', { name: 'View all, Recommended for you' }))
    await user.type(search(), 'g')
    expect(screen.getByRole('list', { name: 'Results' })).toBeTruthy()
    await user.clear(search())
    expect(rowNames(screen.getByRole('list', { name: 'Recommended for you' }))).toHaveLength(7)
  })

  it('adds no fade under reduced motion, and still expands', async () => {
    setReducedMotion(true)
    const { user } = renderWithSatin(inPlace())
    await user.click(screen.getByRole('button', { name: 'View all, Recommended for you' }))
    const list = screen.getByRole('list', { name: 'Recommended for you' })
    expect(rowNames(list)).toHaveLength(7)
    expect(list.querySelector('[data-reveal]')).toBeNull()
    expect(focused()).toBe(screen.getByRole('button', { name: 'Connect Figma' }))
  })

  it('updates at once under reduced motion: rows connect and the count is read', async () => {
    setReducedMotion(true)
    const { user } = renderWithSatin(inPlace({ onDisconnect: resolved }))
    await user.click(screen.getByRole('button', { name: 'Connect Gmail' }))
    expect(await screen.findByRole('button', { name: 'Connected, Gmail' })).toBeTruthy()
    await user.type(search(), 'gmail')
    await waitFor(() => expect(status().textContent).toBe('1 app'))
  })

  it('starts expanded from defaultExpandedSections', () => {
    renderWithSatin(inPlace({ defaultExpandedSections: ['recommended'] }))
    expect(rowNames(screen.getByRole('list', { name: 'Recommended for you' }))).toHaveLength(7)
    expect(screen.queryByRole('button', { name: /^View all/ })).toBeNull()
  })

  it('follows expandedSections when controlled', async () => {
    const onExpandedChange = vi.fn()
    const { user, rerender } = renderWithSatin(inPlace({ expandedSections: [], onExpandedChange }))
    await user.click(screen.getByRole('button', { name: 'View all, Recommended for you' }))
    expect(onExpandedChange).toHaveBeenCalledWith(['recommended'])
    expect(rowNames(screen.getByRole('list', { name: 'Recommended for you' }))).toHaveLength(6)
    rerender(inPlace({ expandedSections: ['recommended'], onExpandedChange }))
    expect(rowNames(screen.getByRole('list', { name: 'Recommended for you' }))).toHaveLength(7)
  })
})

describe('ConnectApps: controlled and uncontrolled', () => {
  it('follows open when controlled', async () => {
    const onOpenChange = vi.fn()
    const { user, rerender } = renderWithSatin(inDialog({ open: false, onOpenChange }))
    await user.click(screen.getByRole('button', { name: 'Connect apps' }))
    expect(onOpenChange).toHaveBeenLastCalledWith(true)
    expect(screen.queryByRole('dialog')).toBeNull()
    rerender(inDialog({ open: true, onOpenChange }))
    expect(screen.getByRole('dialog', { name: 'Connect apps' })).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(onOpenChange).toHaveBeenLastCalledWith(false)
    expect(screen.getByRole('dialog', { name: 'Connect apps' })).toBeTruthy()
    rerender(inDialog({ open: false, onOpenChange }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('starts open with defaultOpen', () => {
    renderWithSatin(inDialog({ defaultOpen: true }))
    expect(screen.getByRole('dialog', { name: 'Connect apps' })).toBeTruthy()
  })

  it('follows query when controlled', async () => {
    const onQueryChange = vi.fn()
    const { user, rerender } = renderWithSatin(inPlace({ query: 'notion', onQueryChange }))
    expect((search() as HTMLInputElement).value).toBe('notion')
    expect(rowNames(screen.getByRole('list', { name: 'Results' }))).toEqual(['Notion'])
    await user.type(search(), 'x')
    expect(onQueryChange).toHaveBeenLastCalledWith('notionx')
    expect((search() as HTMLInputElement).value).toBe('notion')
    rerender(inPlace({ query: 'git', onQueryChange }))
    expect(rowNames(screen.getByRole('list', { name: 'Results' }))).toEqual(['GitHub'])
  })

  it('starts from defaultQuery', async () => {
    const { user } = renderWithSatin(inPlace({ defaultQuery: 'figma' }))
    expect(rowNames(screen.getByRole('list', { name: 'Results' }))).toEqual(['Figma'])
    await user.clear(search())
    expect(screen.getByRole('list', { name: 'Recommended for you' })).toBeTruthy()
  })

  it('follows category when controlled', async () => {
    const onCategoryChange = vi.fn()
    const { user, rerender } = renderWithSatin(inPlace({ category: 'all', onCategoryChange }))
    await user.click(radio('Mac'))
    expect(onCategoryChange).toHaveBeenLastCalledWith('mac')
    expect(checkedRadio()).toBe(radio('All'))
    rerender(inPlace({ category: 'mac', onCategoryChange }))
    expect(checkedRadio()).toBe(radio('Mac'))
    // Picking the current one again reports nothing.
    onCategoryChange.mockClear()
    await user.click(radio('Mac'))
    expect(onCategoryChange).not.toHaveBeenCalled()
  })

  it('starts from defaultCategory', () => {
    renderWithSatin(inPlace({ defaultCategory: 'communication' }))
    expect(checkedRadio()).toBe(radio('Communication'))
    expect(rowNames(screen.getByRole('list', { name: 'Results' }))).toEqual(['Gmail', 'Discord', 'Messages'])
  })
})

describe('ConnectApps: labels', () => {
  it('says everything through SatinLabels', async () => {
    const { user } = renderWithSatin(inDialog({ onDisconnect: () => Promise.reject(new Error('no')) }), {
      labels: {
        connectApps: 'Połącz aplikacje',
        connectAppsDescription: 'Przeglądaj i łącz aplikacje',
        searchAppsAndSkills: 'Szukaj aplikacji i umiejętności',
        categories: 'Kategorie',
        allCategories: 'Wszystkie',
        moreCategories: 'Więcej',
        recommendedForYou: 'Polecane',
        thisMac: 'Ten Mac',
        otherApps: 'Inne aplikacje',
        viewAll: 'Pokaż wszystkie',
        viewAllIn: (section) => `Pokaż wszystkie, ${section}`,
        connectedCount: (n) => `Połączone: ${n}`,
        connectedSummary: (n, names) => `Połączone: ${n} (${names.join(', ')})`,
        connect: 'Połącz',
        connectItem: (name) => `Połącz ${name}`,
        connectedItem: (name) => `Połączono, ${name}`,
        disconnect: 'Rozłącz',
        retry: 'Ponów',
        retryDisconnecting: (name) => `Ponów rozłączanie ${name}`,
        disconnectFailed: (name) => `Nie udało się rozłączyć ${name}`,
        openSettingsFor: (name) => `Otwórz ustawienia ${name}`,
        skill: 'Umiejętność',
        results: 'Wyniki',
        resultsCount: (n) => `${n} aplikacji`,
        noResultsFor: (q) => `Brak wyników dla „${q}”`,
        clearFilters: 'Wyczyść filtry',
        close: 'Zamknij',
      },
    })
    await user.click(screen.getByRole('button', { name: 'Połącz aplikacje' }))
    const dialog = screen.getByRole('dialog', { name: 'Połącz aplikacje' })
    expect(describedBy(dialog)).toBe('Przeglądaj i łącz aplikacje')
    expect(screen.getByRole('button', { name: 'Zamknij' })).toBeTruthy()
    expect(screen.getByRole('radiogroup', { name: 'Kategorie' })).toBeTruthy()
    expect(radio('Wszystkie')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Więcej' })).toBeTruthy()
    expect(screen.getByRole('list', { name: 'Polecane' })).toBeTruthy()
    expect(screen.getByRole('list', { name: 'Ten Mac' })).toBeTruthy()
    expect(screen.getByRole('list', { name: 'Inne aplikacje' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Pokaż wszystkie, Polecane' }).textContent).toBe('Pokaż wszystkie')
    expect(screen.getByRole('radio', { name: 'Połączone: 2 (Notion, GitHub)' }).textContent).toBe('Połączone: 2')
    expect(screen.getByRole('button', { name: 'Połącz Gmail' }).textContent).toBe('Połącz')
    expect(screen.getByRole('button', { name: 'Otwórz ustawienia Location' })).toBeTruthy()
    expect(screen.getByText('Umiejętność')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Połączono, Notion' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Rozłącz' }))
    const retry = await screen.findByRole('button', { name: 'Ponów rozłączanie Notion' })
    expect(retry.textContent).toBe('Ponów')
    expect(alert().textContent).toBe('Nie udało się rozłączyć Notion')

    await user.type(screen.getByRole('searchbox', { name: 'Szukaj aplikacji i umiejętności' }), 'umiej')
    expect(screen.getByRole('heading', { name: 'Wyniki' }).nextElementSibling!.textContent).toBe('1 aplikacji')
    await user.type(screen.getByRole('searchbox'), 'zzz')
    expect(screen.getByText('Brak wyników dla „umiejzzz”')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Wyczyść filtry' })).toBeTruthy()
  })
})

describe('ConnectApps: axe', () => {
  const scenarios: [string, (user: User) => Promise<void>, () => React.ReactElement][] = [
    ['the open dialog', async () => {}, () => inDialog({ defaultOpen: true, onDisconnect: resolved, toolbarAction: <Button>Templates</Button> })],
    ['the sheet', async () => {}, () => <ConnectApps shell="sheet" defaultOpen items={items} categories={categories} visibleCategoryCount={4} onConnect={resolved} />],
    [
      'an open Connected menu',
      async (user) => {
        await user.click(screen.getByRole('button', { name: 'Connected, Notion' }))
        await screen.findByRole('menuitem', { name: 'Disconnect' })
      },
      () => inDialog({ defaultOpen: true, onDisconnect: resolved, onManage: vi.fn() }),
    ],
    ['the empty state', async () => {}, () => inDialog({ defaultOpen: true, defaultQuery: 'zzz' })],
    ['loading', async () => {}, () => inDialog({ defaultOpen: true, loading: true })],
    [
      'a row after a failure',
      async (user) => {
        await user.click(screen.getByRole('button', { name: 'Connect Gmail' }))
        await screen.findByRole('button', { name: 'Retry connecting Gmail' })
      },
      () => inDialog({ defaultOpen: true, onConnect: () => Promise.reject(new Error('no')) }),
    ],
  ]

  describe.each(['light', 'dark'] as const)('%s', (theme) => {
    it.each(scenarios)('has no violations on %s', async (_name, setup, ui) => {
      const { user } = renderWithSatin(ui(), { theme })
      await setup(user)
      await expectNoAxeViolations()
    })

    it('has no violations in place', async () => {
      renderWithSatin(inPlace({ onDisconnect: resolved, onOpenChange: () => {} }), { theme })
      await expectNoAxeViolations()
    })
  })
})
