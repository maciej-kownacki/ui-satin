import { describe, expect, it, vi } from 'vitest'
import type * as React from 'react'
import { fireEvent, screen } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { Notification, NotificationStack } from '../components/notification'
import { RelativeTime } from '../components/relative-time'

const row = (props: Partial<React.ComponentProps<typeof Notification>> = {}) => (
  <Notification
    variant="plain"
    title="Maya Chen replied to your comment"
    description="Looks good, ship it on Thursday."
    time={<time dateTime="2026-11-16T09:40">9:40 AM</time>}
    {...props}
  />
)

const describedBy = (el: HTMLElement) =>
  el
    .getAttribute('aria-describedby')!
    .split(' ')
    .map((id) => document.getElementById(id)!)

describe('Notification', () => {
  it('is an article named by its title, with no link or button of its own', () => {
    renderWithSatin(<Notification title="Report ready" description="Q3 revenue" />)
    expect(screen.getByRole('article', { name: 'Report ready' })).toBeTruthy()
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('with href makes the title a link described by the dot, description and time', async () => {
    const onClick = vi.fn((e: React.MouseEvent) => e.preventDefault())
    const { user } = renderWithSatin(row({ href: '/inbox/42', unread: true, onClick }))
    const link = screen.getByRole('link', { name: 'Maya Chen replied to your comment' })
    expect(link.getAttribute('href')).toBe('/inbox/42')
    expect(link.getAttribute('data-slot')).toBe('notification-target')
    const parts = describedBy(link)
    expect(parts[0].getAttribute('aria-label')).toBe('Unread')
    expect(parts.slice(1).map((p) => p.textContent)).toEqual(['Looks good, ship it on Thursday.', '9:40 AM'])
    await user.click(link)
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onClick.mock.calls[0][0].target).toBe(link)
  })

  it('with onClick and no href makes the title a button that answers to Enter and Space', async () => {
    const onClick = vi.fn()
    const { user } = renderWithSatin(row({ onClick }))
    const button = screen.getByRole('button', { name: 'Maya Chen replied to your comment' })
    expect(button.getAttribute('data-slot')).toBe('notification-target')
    expect(screen.getByRole('article').getAttribute('aria-labelledby')).toBe(button.parentElement!.id)
    await user.tab()
    expect(document.activeElement).toBe(button)
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    expect(onClick).toHaveBeenCalledTimes(2)
    expect(onClick.mock.calls[0][0].target).toBe(button)
  })

  it('keeps presses on the close button and the actions away from onClick', async () => {
    const onClick = vi.fn()
    const onDismiss = vi.fn()
    const onMore = vi.fn()
    const { user } = renderWithSatin(
      row({
        onClick,
        onDismiss,
        actions: (
          <button type="button" onClick={onMore}>
            More options
          </button>
        ),
      }),
    )
    await user.click(screen.getByRole('button', { name: 'More options' }))
    await user.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(onMore).toHaveBeenCalledTimes(1)
    expect(onDismiss).toHaveBeenCalledTimes(1)
    expect(onClick).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'More options' }).closest('[data-slot="notification-actions"]')).toBeTruthy()
  })

  it('names the unread dot, keeps a hidden one when read, and draws none when not given', () => {
    const { rerender } = renderWithSatin(row({ unread: true, onClick: () => {}, media: <span data-testid="media" /> }))
    const unread = screen.getByRole('img', { name: 'Unread' })
    // After the time, on the title row, 8px wide; not on the picture, where it reads as presence.
    expect(screen.getByTestId('media').closest('[data-slot="notification-media"]')!.contains(unread)).toBe(false)
    expect(screen.getByText('9:40 AM').closest('[data-slot="notification-time"]')!.compareDocumentPosition(unread) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(unread.className).toContain('size-2')
    expect(unread.className).not.toContain('size-4')
    expect(document.querySelector('[data-slot="notification-title"]')!.className).toContain('text-text-default')

    rerender(row({ unread: false, onClick: () => {} }))
    expect(screen.queryByRole('img', { name: 'Unread' })).toBeNull()
    const dot = document.querySelector('[data-slot="dot"]')!
    expect(dot.getAttribute('aria-hidden')).toBe('true')
    expect(dot.className).toContain('opacity-0')
    // Read: the title steps back.
    expect(document.querySelector('[data-slot="notification-title"]')!.className).toContain('text-text-muted')
    expect(describedBy(screen.getByRole('button')).map((p) => p.textContent)).toEqual(['Looks good, ship it on Thursday.', '9:40 AM'])

    rerender(row({ onClick: () => {} }))
    expect(document.querySelector('[data-slot="dot"]')).toBeNull()
  })

  it('says its words through SatinLabels', () => {
    renderWithSatin(row({ unread: true, onDismiss: () => {} }), { labels: { unread: 'Nieprzeczytane', dismiss: 'Odrzuć' } })
    expect(screen.getByRole('img', { name: 'Nieprzeczytane' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Odrzuć' })).toBeTruthy()
  })

  it('puts the close button in the plain row\'s end cluster and on the corner of a card', () => {
    const { container, rerender } = renderWithSatin(row({ onDismiss: () => {} }))
    const dismiss = () => container.querySelector('[data-slot="notification-dismiss"]')!
    // In the row's cluster; on a card, a child of the article itself.
    expect(dismiss().parentElement!.getAttribute('data-slot')).toBe('notification-controls')
    rerender(row({ variant: 'card', onDismiss: () => {} }))
    expect(dismiss().parentElement!.getAttribute('data-slot')).toBe('notification')
  })

  it('lays a plain row\'s actions and close button over the end of the row, out of the title row\'s width', () => {
    const more = (
      <button type="button" aria-label="More options">
        ⋯
      </button>
    )
    const { container, rerender } = renderWithSatin(row({ onClick: () => {}, onDismiss: () => {}, actions: more }))
    const controls = () => container.querySelector<HTMLElement>('[data-slot="notification-controls"]')!
    // One cluster, actions then close, outside the measured content row, positioned over it.
    expect(controls().querySelector('[data-slot="notification-actions"]')!.nextElementSibling!.getAttribute('data-slot')).toBe('notification-dismiss')
    // Laid over the row: notification.css hides it until hover, keyboard focus or an open menu.
    expect(controls().hasAttribute('data-overlay')).toBe(true)
    expect(controls().parentElement!.contains(screen.getByText('Looks good, ship it on Thursday.'))).toBe(true)
    expect(controls().previousElementSibling!.contains(screen.getByText('Looks good, ship it on Thursday.'))).toBe(true)
    // Always shown, it takes its place in the row instead.
    rerender(row({ onClick: () => {}, onDismiss: () => {}, actions: more, dismissVisibility: 'always' }))
    expect(controls().hasAttribute('data-overlay')).toBe(false)
    expect(controls().previousElementSibling!.textContent).toContain('Looks good, ship it on Thursday.')
  })

  it('names the close button with dismissLabel', () => {
    renderWithSatin(row({ onDismiss: () => {}, dismissLabel: 'Archive' }))
    expect(screen.getByRole('button', { name: 'Archive' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Dismiss' })).toBeNull()
  })

  it('ignores stacked on a plain row', () => {
    const { container } = renderWithSatin(row({ stacked: 2 }))
    expect(container.querySelector('[data-slot="notification-behind"]')).toBeNull()
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    renderWithSatin(
      <div>
        <Notification title="Report ready" description="Q3 revenue" badge="Docs" onDismiss={() => {}} stacked={1} />
        <ul>
          <li>
            {row({
              href: '/inbox/42',
              unread: true,
              time: <RelativeTime at={new Date()} />,
              actions: (
                <button type="button" aria-label="More options">
                  ⋯
                </button>
              ),
              onDismiss: () => {},
            })}
          </li>
          <li>{row({ title: 'Interview moved', onClick: () => {}, unread: false })}</li>
        </ul>
      </div>,
      { theme },
    )
    await expectNoAxeViolations()
  })
})

describe('NotificationStack', () => {
  const stack = (onClick: () => void, onDismiss = () => {}) => (
    <NotificationStack>
      <Notification key="a" title="Contract signed" onClick={onClick} onDismiss={onDismiss} />
      <Notification key="b" title="Interview moved" onClick={() => {}} />
    </NotificationStack>
  )

  it('unfolds on the first tap without pressing the front card, then lets it be pressed', () => {
    const onClick = vi.fn()
    const { container } = renderWithSatin(stack(onClick))
    const root = container.querySelector('[data-slot="notification-stack"]')!
    const front = screen.getByRole('button', { name: 'Contract signed' })
    // A pointer click has a click count (detail 1).
    fireEvent.click(front, { detail: 1 })
    expect(root.hasAttribute('data-expanded')).toBe(true)
    expect(onClick).not.toHaveBeenCalled()
    fireEvent.click(front, { detail: 1 })
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('lets a click with no pointer (keyboard, screen reader) reach the folded front card', () => {
    const onClick = vi.fn()
    renderWithSatin(stack(onClick))
    fireEvent.click(screen.getByRole('button', { name: 'Contract signed' }), { detail: 0 })
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('runs its own onClickCapture as well as yours', () => {
    const onClickCapture = vi.fn()
    const onClick = vi.fn()
    const { container } = renderWithSatin(
      <NotificationStack onClickCapture={onClickCapture}>
        <Notification key="a" title="Contract signed" onClick={onClick} />
        <Notification key="b" title="Interview moved" onClick={() => {}} />
      </NotificationStack>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Contract signed' }), { detail: 1 })
    expect(onClickCapture).toHaveBeenCalledTimes(1)
    expect(onClick).not.toHaveBeenCalled()
    expect(container.querySelector('[data-slot="notification-stack"]')!.hasAttribute('data-expanded')).toBe(true)
  })

  it('lets the close button work while folded, without unfolding', () => {
    const onDismiss = vi.fn()
    const { container } = renderWithSatin(stack(() => {}, onDismiss))
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }), { detail: 1 })
    expect(onDismiss).toHaveBeenCalledTimes(1)
    expect(container.querySelector('[data-slot="notification-stack"]')!.hasAttribute('data-expanded')).toBe(false)
  })

  it('passes a tap straight to a lone card, which has nothing to unfold', () => {
    const onClick = vi.fn()
    renderWithSatin(
      <NotificationStack>
        <Notification key="a" title="Contract signed" onClick={onClick} />
      </NotificationStack>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Contract signed' }))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    renderWithSatin(stack(() => {}), { theme })
    await expectNoAxeViolations()
  })
})
