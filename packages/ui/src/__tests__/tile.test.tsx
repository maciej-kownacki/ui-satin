import { describe, expect, it, vi } from 'vitest'
import type * as React from 'react'
import { screen } from '@testing-library/react'
import { RssFeed } from 'iconoir-react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { Badge } from '../components/badge'
import { Tile } from '../components/tile'

const card = (props: Partial<React.ComponentProps<typeof Tile>> = {}) => (
  <Tile
    icon={<RssFeed />}
    title="Changelog feed"
    description="New posts from the product blog, read every hour."
    badge={<Badge tone="amber">Marketing</Badge>}
    {...props}
  />
)

describe('Tile', () => {
  it('renders the icon, badge, title and description in a div', () => {
    const { container } = renderWithSatin(card())
    const root = container.querySelector('[data-slot="tile"]')!
    expect(root.tagName).toBe('DIV')
    expect(root.querySelector('[data-slot="tile-icon"]')!.getAttribute('aria-hidden')).toBe('true')
    expect(root.querySelector('[data-slot="tile-title"]')!.textContent).toBe('Changelog feed')
    expect(root.querySelector('[data-slot="tile-description"]')!.textContent).toBe('New posts from the product blog, read every hour.')
    expect(root.querySelector('[data-slot="tile-badge"]')!.textContent).toBe('Marketing')
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('paints the icon with a gradient defined inside the card', () => {
    const { container } = renderWithSatin(card())
    const tile = container.querySelector<HTMLElement>('[data-slot="tile-icon"]')!
    const gradient = tile.querySelector('linearGradient')!
    expect(gradient.id).toMatch(/^[a-zA-Z0-9_-]+$/)
    expect(tile.style.getPropertyValue('--tile-stroke')).toBe(`url(#${gradient.id})`)
  })

  it('gives each card its own gradient id', () => {
    const { container } = renderWithSatin(
      <>
        {card()}
        {card({ title: 'Release notes' })}
      </>,
    )
    const ids = [...container.querySelectorAll('linearGradient')].map((g) => g.id)
    expect(new Set(ids).size).toBe(2)
  })

  it('leaves out the badge and description when not given', () => {
    const { container } = renderWithSatin(card({ badge: undefined, description: undefined }))
    expect(container.querySelector('[data-slot="tile-badge"]')).toBeNull()
    expect(container.querySelector('[data-slot="tile-description"]')).toBeNull()
  })

  it('with href is one link named by its title and described by the badge and description', () => {
    renderWithSatin(card({ href: '/sources/changelog' }))
    const link = screen.getByRole('link', { name: 'Changelog feed' })
    expect(link.getAttribute('href')).toBe('/sources/changelog')
    const described = link.getAttribute('aria-describedby')!.split(' ').map((id) => document.getElementById(id)!.textContent)
    expect(described).toEqual(['Marketing', 'New posts from the product blog, read every hour.'])
  })

  it('adds a safe rel to a link that opens a new tab, unless one is given', () => {
    const { rerender } = renderWithSatin(card({ href: '/x', target: '_blank' }))
    expect(screen.getByRole('link').getAttribute('rel')).toBe('noopener noreferrer')
    rerender(card({ href: '/x', target: '_blank', rel: 'noopener' }))
    expect(screen.getByRole('link').getAttribute('rel')).toBe('noopener')
  })

  it('passes className and other props through', () => {
    const { container } = renderWithSatin(card({ className: 'w-full', 'aria-label': 'Source' } as never))
    const root = container.querySelector('[data-slot="tile"]')!
    expect(root.className).toContain('w-full')
    expect(root.className).not.toContain('w-[252px]')
  })

  it('has no axe violations, static or as a link in a list', async () => {
    const { container } = renderWithSatin(
      <ul aria-label="Sources">
        <li>{card()}</li>
        <li>{card({ title: 'Release notes', href: '/sources/releases' })}</li>
      </ul>,
    )
    await expectNoAxeViolations(container)
  })
})

describe('Tile icons', () => {
  it('paints currentColor fills with the gradient and leaves stroke="none" alone', () => {
    const { container } = renderWithSatin(
      <Tile
        title="Feed"
        icon={
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path data-box stroke="none" d="M0 0h24v24H0z" />
            <path data-line d="M5 5h14" />
            <circle data-dot cx="12" cy="18" r="1" fill="currentColor" />
          </svg>
        }
      />,
    )
    expect(container.querySelector('[data-slot="tile-icon"]')!.className).toContain('text-text-default')
    expect(container.querySelector('[data-box]')!.getAttribute('stroke')).toBe('none')
  })

  it('forwards a ref to the root, div or link', () => {
    const div = { current: null as HTMLElement | null }
    const a = { current: null as HTMLElement | null }
    renderWithSatin(
      <>
        <Tile ref={div} icon={<RssFeed />} title="One" />
        <Tile ref={a} icon={<RssFeed />} title="Two" href="/two" />
      </>,
    )
    expect(div.current?.tagName).toBe('DIV')
    expect(a.current?.tagName).toBe('A')
  })
})

describe('Tile states', () => {
  it('with onClick is one button named by its title and runs it', async () => {
    const onClick = vi.fn()
    const { user } = renderWithSatin(card({ onClick }))
    const button = screen.getByRole('button', { name: 'Changelog feed' })
    expect(button.getAttribute('type')).toBe('button')
    await user.click(button)
    button.focus()
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    expect(onClick).toHaveBeenCalledTimes(3)
  })

  it('has hover and pressed styles only when it is a link or a button', () => {
    const { container } = renderWithSatin(
      <>
        {card()}
        {card({ title: 'Link', href: '/x' })}
        {card({ title: 'Button', onClick: () => {} })}
      </>,
    )
    const [plain, link, button] = [...container.querySelectorAll('[data-slot="tile"]')]
    expect(plain.className).not.toContain('satin-pressed')
    for (const el of [link, button]) {
      expect(el.className).toContain('satin-hover:border-border-strong')
      expect(el.className).toContain('satin-hover:bg-component-tile-bg-hover')
      expect(el.className).toContain('satin-pressed:bg-bg-muted')
      expect(el.className).toContain('satin-pressed:scale-[0.98]')
    }
  })

  it('a link wins over onClick', () => {
    renderWithSatin(card({ href: '/x', onClick: () => {} }))
    expect(screen.getByRole('link')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })
})
