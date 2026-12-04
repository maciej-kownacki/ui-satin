import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { ConnectApps, type ConnectAppsItem } from '../components/connect-apps'

const logo = <svg aria-hidden viewBox="0 0 24 24" />
const items: ConnectAppsItem[] = [
  { id: 'drive', name: 'Google Drive', description: 'Find files', logo, category: 'productivity', section: 'recommended' },
  { id: 'notion', name: 'Notion', description: 'Search pages', logo, category: 'productivity', section: 'recommended', status: 'connected' },
  { id: 'notes', name: 'Notes', description: 'Find and save notes', logo, category: 'mac', section: 'this-mac', kind: 'skill' },
  { id: 'location', name: 'Location', description: 'Find places near you', logo, category: 'mac', section: 'this-mac', action: 'settings' },
]
const connect = () => new Promise<void>((resolve) => setTimeout(resolve, 10))

// jsdom's matchMedia answers no to min-width, so every test picks its shell.
describe('ConnectApps (smoke)', () => {
  it('opens the dialog shell from its trigger with the search focused', async () => {
    const { user } = renderWithSatin(<ConnectApps shell="dialog" items={items} onConnect={connect} />)
    await user.click(screen.getByRole('button', { name: 'Connect apps' }))
    const dialog = screen.getByRole('dialog', { name: 'Connect apps' })
    expect(dialog.hasAttribute('data-connect-apps')).toBe(true)
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('searchbox', { name: 'Search across apps and skills' })))
    expect(screen.getByRole('list', { name: 'Recommended for you' })).toBeTruthy()
  })

  it('renders the sheet shell', () => {
    renderWithSatin(<ConnectApps shell="sheet" defaultOpen items={items} onConnect={connect} />)
    const sheet = screen.getByRole('dialog', { name: 'Connect apps' })
    expect(sheet.getAttribute('data-shell')).toBe('sheet')
    expect(screen.getByRole('radiogroup', { name: 'Categories' })).toBeTruthy()
  })

  it('renders in place with trigger={null}', () => {
    renderWithSatin(<ConnectApps trigger={null} items={items} onConnect={connect} onDisconnect={connect} />)
    expect(screen.queryByRole('dialog')).toBeNull()
    const region = screen.getByRole('region', { name: 'Connect apps' })
    expect(region.getAttribute('data-slot')).toBe('connect-apps')
    expect(screen.getByRole('button', { name: 'Connect Google Drive' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Connected, Notion' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Open settings for Location' })).toBeTruthy()
  })

  it.each(['light', 'dark'] as const)('has no axe violations in place, %s', async (theme) => {
    renderWithSatin(<ConnectApps trigger={null} items={items} onConnect={connect} onDisconnect={connect} />, { theme })
    await expectNoAxeViolations()
  })
})
