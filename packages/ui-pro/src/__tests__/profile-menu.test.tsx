import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { Badge } from '@uisatin/ui/badge'
import { Button } from '@uisatin/ui/button'
import { SatinLabels } from '@uisatin/ui/labels'
import { ProfileMenu, ProfileMenuItem, type ProfileMenuProps, type ProfileMenuTheme } from '../components/profile-menu'

const tips = ['Press ⌘K to search', 'Press C to create a task', 'Press ? for every shortcut']

function Menu(props: Partial<ProfileMenuProps> & { onSignOut?: () => void }) {
  const { onSignOut, ...rest } = props
  const [theme, setTheme] = React.useState<ProfileMenuTheme>('light')
  return (
    <ProfileMenu
      trigger={<Button>Account</Button>}
      aria-label="Your account"
      user={{ name: 'Rajesh Kumar', email: 'rajesh@satin.dev' }}
      workspaces={[
        { id: 'company', name: 'Company inc', badges: <Badge size="sm">Trial</Badge> },
        { id: 'designed', name: 'Designed' },
      ]}
      theme={theme}
      onThemeChange={setTheme}
      tips={tips}
      {...rest}
    >
      <ProfileMenuItem label="Help centre" />
      <ProfileMenuItem label="Sign out" onSelect={onSignOut} />
    </ProfileMenu>
  )
}

const tipText = () => document.querySelector('[data-slot="profile-menu-tip"]')!.textContent
/** The bar's CSS animation ends. jsdom has no AnimationEvent, so React listens for the prefixed name there. */
const fillBar = (bar: HTMLElement) =>
  act(() => {
    fireEvent.animationEnd(bar)
    bar.dispatchEvent(new Event('webkitAnimationEnd', { bubbles: true }))
  })
const progress = () => document.querySelector<HTMLElement>('[data-slot="profile-menu-tips-progress"]')!

describe('ProfileMenu', () => {
  it('shows the person, the workspaces, the theme, the rows and the tips, split by rules', async () => {
    const { user } = renderWithSatin(<Menu />)
    await user.click(screen.getByRole('button', { name: 'Account' }))
    const menu = screen.getByRole('menu')
    expect(menu.textContent).toContain('Rajesh Kumar')
    expect(menu.textContent).toContain('rajesh@satin.dev')
    // Initials stand in for a picture.
    expect(menu.querySelector('[data-slot="profile-menu-user"]')!.textContent).toContain('RK')
    expect(screen.getByRole('group', { name: 'Workspaces' })).toBeTruthy()
    expect(screen.getAllByRole('menuitem').map((i) => i.textContent)).toEqual([
      'Company incTrial',
      'Designed',
      'Help centre',
      'Sign out',
      '',
      '',
    ])
    expect(screen.getAllByRole('separator')).toHaveLength(3)
    expect(screen.getByRole('group', { name: 'Tips' })).toBeTruthy()
    expect(tipText()).toBe('1/3 tipsPress ⌘K to search')
    expect(menu.hasAttribute('data-profile-menu')).toBe(true)
  })

  it('leaves out the sections it isn’t given, and the rules with them', async () => {
    const { user } = renderWithSatin(<Menu workspaces={undefined} onThemeChange={undefined} tips={undefined} />)
    await user.click(screen.getByRole('button', { name: 'Account' }))
    expect(screen.queryByRole('group', { name: 'Workspaces' })).toBeNull()
    expect(screen.queryByRole('menuitemradio')).toBeNull()
    expect(screen.queryByRole('group', { name: 'Tips' })).toBeNull()
    expect(screen.getAllByRole('separator')).toHaveLength(1)
  })

  it('runs onWorkspaceSelect and a row’s onSelect, closing the menu', async () => {
    const onWorkspaceSelect = vi.fn()
    const onSignOut = vi.fn()
    const { user } = renderWithSatin(<Menu onWorkspaceSelect={onWorkspaceSelect} onSignOut={onSignOut} />)
    await user.click(screen.getByRole('button', { name: 'Account' }))
    await user.click(screen.getByRole('menuitem', { name: /Designed/ }))
    expect(onWorkspaceSelect).toHaveBeenCalledWith('designed')
    expect(screen.queryByRole('menu')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Account' }))
    await user.click(screen.getByRole('menuitem', { name: 'Sign out' }))
    expect(onSignOut).toHaveBeenCalledTimes(1)
  })

  it('picks a theme from menu radio items reached with the arrows, and stays open', async () => {
    const { user } = renderWithSatin(<Menu tips={undefined} />)
    await user.click(screen.getByRole('button', { name: 'Account' }))
    expect(screen.getByRole('group', { name: 'Theme' })).toBeTruthy()
    const light = screen.getByRole('menuitemradio', { name: 'Light' })
    const dark = screen.getByRole('menuitemradio', { name: 'Dark' })
    expect(light.getAttribute('aria-checked')).toBe('true')
    // Company inc, Designed, Light, Dark.
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}')
    expect(document.activeElement).toBe(dark)
    await user.keyboard('{Enter}')
    expect(screen.getByRole('menu')).toBeTruthy()
    expect(dark.getAttribute('aria-checked')).toBe('true')
    expect(light.getAttribute('aria-checked')).toBe('false')
  })

  it('moves between tips with previous and next, round the ends, keeping the menu open', async () => {
    const { user } = renderWithSatin(<Menu />)
    await user.click(screen.getByRole('button', { name: 'Account' }))
    await user.click(screen.getByRole('menuitem', { name: 'Next tip' }))
    expect(screen.getByRole('menu')).toBeTruthy()
    expect(tipText()).toBe('2/3 tipsPress C to create a task')
    await user.click(screen.getByRole('menuitem', { name: 'Previous tip' }))
    await user.click(screen.getByRole('menuitem', { name: 'Previous tip' }))
    expect(tipText()).toBe('3/3 tipsPress ? for every shortcut')
  })

  it('goes on to the next tip when the bar has filled, and stops the bar on hover and focus', async () => {
    const { user } = renderWithSatin(<Menu tipInterval={4000} />)
    await user.click(screen.getByRole('button', { name: 'Account' }))
    const bar = progress()
    expect(bar.className).toContain('satin-profile-tip')
    expect(bar.style.animationDuration).toBe('4000ms')
    expect(bar.dataset.state).toBe('running')
    // Changing on its own, the tip isn't announced.
    expect(document.querySelector('[data-slot="profile-menu-tip"]')!.parentElement!.getAttribute('aria-live')).toBe('off')
    fillBar(bar)
    expect(tipText()).toBe('2/3 tipsPress C to create a task')

    const banner = screen.getByRole('group', { name: 'Tips' })
    fireEvent.pointerEnter(banner)
    expect(progress().dataset.state).toBe('paused')
    expect(progress().style.animationPlayState).toBe('paused')
    fireEvent.pointerLeave(banner)
    expect(progress().dataset.state).toBe('running')

    act(() => screen.getByRole('menuitem', { name: 'Next tip' }).focus())
    expect(progress().dataset.state).toBe('paused')
    expect(document.querySelector('[data-slot="profile-menu-tip"]')!.parentElement!.getAttribute('aria-live')).toBe('polite')
  })

  it('under reduced motion doesn’t change tips on its own; the bar shows how far through you are', async () => {
    const matchMedia = window.matchMedia
    window.matchMedia = ((query: string) => ({
      matches: query.includes('reduce'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia
    try {
      const { user } = renderWithSatin(<Menu />)
      await user.click(screen.getByRole('button', { name: 'Account' }))
      const bar = progress()
      expect(bar.className).not.toContain('satin-profile-tip')
      expect(bar.dataset.state).toBe('still')
      expect(bar.style.transform).toMatch(/^scaleX\(0\.3333/)
      await user.click(screen.getByRole('menuitem', { name: 'Next tip' }))
      expect(progress().style.transform).toMatch(/^scaleX\(0\.6666/)
    } finally {
      window.matchMedia = matchMedia
    }
  })

  it('one tip has no count, no buttons and no bar', async () => {
    const { user } = renderWithSatin(<Menu tips={['Press ⌘K to search']} />)
    await user.click(screen.getByRole('button', { name: 'Account' }))
    expect(tipText()).toBe('Press ⌘K to search')
    expect(screen.queryByRole('menuitem', { name: 'Next tip' })).toBeNull()
    expect(document.querySelector('[data-slot="profile-menu-tips-track"]')).toBeNull()
  })

  it('hides the tips with the close button, leaving focus in the menu', async () => {
    function Dismissable() {
      const [show, setShow] = React.useState(true)
      return <Menu tips={show ? tips : undefined} onTipsDismiss={() => setShow(false)} />
    }
    const { user } = renderWithSatin(<Dismissable />)
    await user.click(screen.getByRole('button', { name: 'Account' }))
    await user.click(screen.getByRole('menuitem', { name: 'Hide tips' }))
    expect(screen.queryByRole('group', { name: 'Tips' })).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('menu'))
  })

  it('takes its words from SatinLabels', async () => {
    const { user } = renderWithSatin(
      <SatinLabels labels={{ profileWorkspaces: 'Obszary', profileTipCount: (i: number, n: number) => `Wskazówka ${i} z ${n}`, profileNextTip: 'Dalej' }}>
        <Menu />
      </SatinLabels>,
    )
    await user.click(screen.getByRole('button', { name: 'Account' }))
    expect(screen.getByRole('group', { name: 'Obszary' })).toBeTruthy()
    expect(tipText()).toContain('Wskazówka 1 z 3')
    expect(screen.getByRole('menuitem', { name: 'Dalej' })).toBeTruthy()
  })

  it('has no axe violations', async () => {
    const { user, container } = renderWithSatin(<Menu />)
    await user.click(screen.getByRole('button', { name: 'Account' }))
    await expectNoAxeViolations(container.ownerDocument.body)
  })
})
