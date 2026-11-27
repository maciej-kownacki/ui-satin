import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { GraphUp, Mail } from 'iconoir-react'
import { expectNoAxeViolations, renderWithSatin, setReducedMotion } from 'satin-test'
import { ChatWidget, type ChatWidgetMessage, type ChatWidgetProps, type ChatWidgetStarter } from '../components/chat-widget'

const starters: ChatWidgetStarter[] = [
  { id: 'pipeline', label: 'Review my pipeline', icon: <GraphUp /> },
  { id: 'email', label: 'Draft an outreach email', icon: <Mail />, prompt: 'Draft an outreach email to Acme' },
]

const answer = 'Three deals need attention this week. Acme has gone quiet for nine days.'
const thread: ChatWidgetMessage[] = [
  { id: 'u1', role: 'user', text: 'Review my pipeline' },
  {
    id: 'a1',
    role: 'assistant',
    text: answer,
    steps: [{ label: 'Read 12 open deals' }],
    thinkingLabel: 'Thought for 12s',
    timestamp: 'Just now',
  },
]

/** The widget with its messages in state, as an app holds them; New chat clears them. */
function Chat({ initial = [], onNewChat, ...props }: Partial<ChatWidgetProps> & { initial?: ChatWidgetMessage[] }) {
  const [messages, setMessages] = React.useState(initial)
  return (
    <ChatWidget
      starters={starters}
      messages={messages}
      onNewChat={() => {
        setMessages([])
        onNewChat?.()
      }}
      {...props}
    />
  )
}

const launcher = () => screen.getByRole('button', { name: 'New chat', expanded: false }) as HTMLElement
const dialog = () => screen.getByRole('dialog', { name: 'New chat' })
const field = () => screen.getByRole('textbox', { name: 'Message' })
const live = () => document.querySelector('[data-slot="chat-widget-live"]')!
const windowEl = () => document.querySelector<HTMLElement>('[data-slot="chat-widget-window"]')!

afterEach(() => {
  setReducedMotion(false)
})

describe('ChatWidget', () => {
  it('opens and closes from the launcher, which says so with aria-expanded', async () => {
    const { user } = renderWithSatin(<Chat />)
    const trigger = launcher()
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.getAttribute('aria-controls')).toBe(dialog().id)
    expect(dialog().getAttribute('aria-modal')).toBeNull()
    expect(document.activeElement).toBe(field())
    await user.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('returns focus to the launcher when Close is pressed', async () => {
    const { user } = renderWithSatin(<Chat />)
    await user.click(launcher())
    await user.click(within(dialog()).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(launcher())
  })

  it('closes with Escape in the default view, and leaves full screen with it', async () => {
    const { user } = renderWithSatin(<Chat />)
    await user.click(launcher())
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(launcher())

    await user.click(launcher())
    await user.click(screen.getByRole('button', { name: 'Full screen' }))
    expect(dialog().getAttribute('aria-modal')).toBe('true')
    field().focus()
    await user.keyboard('{Escape}')
    expect(dialog().getAttribute('aria-modal')).toBeNull()
    expect(windowEl().getAttribute('data-view')).toBe('default')
  })

  it('minimises to a pill with restore and Close, and restores', async () => {
    const onViewChange = vi.fn()
    const { user } = renderWithSatin(<Chat initial={thread} onViewChange={onViewChange} />)
    await user.click(launcher())
    await user.click(screen.getByRole('button', { name: 'Minimise' }))
    expect(onViewChange).toHaveBeenLastCalledWith('minimized')
    expect(screen.queryByRole('dialog')).toBeNull()
    const pill = screen.getByRole('group', { name: 'New chat' })
    const restore = within(pill).getByRole('button', { name: 'New chat' })
    expect(restore.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(restore)
    // The conversation stays in the DOM, out of reach, so its answers never replay.
    expect(screen.queryByText(answer)).not.toBeNull()
    expect(screen.queryByRole('group', { name: 'Conversation' })).toBeNull()
    expect(within(pill).getByRole('button', { name: 'Close' })).toBeTruthy()

    await user.click(restore)
    expect(onViewChange).toHaveBeenLastCalledWith('default')
    expect(dialog()).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Minimise' }))
  })

  it('closes from the pill and returns focus to the launcher', async () => {
    const { user } = renderWithSatin(<Chat />)
    await user.click(launcher())
    await user.click(screen.getByRole('button', { name: 'Minimise' }))
    await user.click(within(screen.getByRole('group', { name: 'New chat' })).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('group', { name: 'New chat' })).toBeNull()
    expect(document.activeElement).toBe(launcher())
  })

  it('restores from the launcher while minimised, rather than closing', async () => {
    const { user } = renderWithSatin(<Chat />)
    await user.click(launcher())
    await user.click(screen.getByRole('button', { name: 'Minimise' }))
    const trigger = document.querySelector<HTMLElement>('[data-slot="chat-widget"] > button')!
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    await user.click(trigger)
    expect(dialog()).toBeTruthy()
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
  })

  it('goes full screen as a modal that keeps focus inside, and Exit full screen leaves', async () => {
    const { user } = renderWithSatin(<Chat initial={thread} />)
    await user.click(launcher())
    await user.click(screen.getByRole('button', { name: 'Full screen' }))
    const modal = dialog()
    expect(modal.getAttribute('aria-modal')).toBe('true')
    // No resize or move handles in full screen.
    expect(screen.queryByRole('separator')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Move chat' })).toBeNull()

    const first = screen.getByRole('button', { name: 'Start a new chat' })
    first.focus()
    await user.tab({ shift: true })
    expect(modal.contains(document.activeElement)).toBe(true)
    expect(document.activeElement).not.toBe(first)
    for (let i = 0; i < 25; i++) {
      await user.tab()
      expect(modal.contains(document.activeElement)).toBe(true)
    }

    await user.click(screen.getByRole('button', { name: 'Exit full screen' }))
    expect(dialog().getAttribute('aria-modal')).toBeNull()
    expect(screen.getByRole('separator', { name: 'Resize chat' })).toBeTruthy()
  })

  it('starts a new chat from the pencil: starters back, onNewChat, focus in the field', async () => {
    const onNewChat = vi.fn()
    const { user } = renderWithSatin(<Chat initial={thread} onNewChat={onNewChat} defaultOpen />)
    expect(screen.queryByRole('list', { name: 'Suggestions' })).toBeNull()
    expect(field().getAttribute('placeholder')).toBe('Ask a follow-up')
    await user.click(screen.getByRole('button', { name: 'Start a new chat' }))
    expect(onNewChat).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('list', { name: 'Suggestions' })).toBeTruthy()
    expect(screen.getByText('Where should we start?')).toBeTruthy()
    expect(document.activeElement).toBe(field())
    expect(field().getAttribute('placeholder')).toBe('Ask anything')
    expect((screen.getByRole('button', { name: 'Start a new chat' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('sends a starter’s prompt with its id, and the field’s text', async () => {
    const onSend = vi.fn()
    const { user } = renderWithSatin(<Chat onSend={onSend} defaultOpen />)
    await user.click(screen.getByRole('button', { name: 'Draft an outreach email' }))
    expect(onSend).toHaveBeenLastCalledWith('Draft an outreach email to Acme', { starterId: 'email' })
    await user.click(screen.getByRole('button', { name: 'Review my pipeline' }))
    expect(onSend).toHaveBeenLastCalledWith('Review my pipeline', { starterId: 'pipeline' })
    await user.type(field(), 'Who should I call first?{Enter}')
    expect(onSend).toHaveBeenLastCalledWith('Who should I call first?', {})
  })

  it('resizes from the keyboard: arrows, Shift, Home and End', async () => {
    const onWidthChange = vi.fn()
    const { user } = renderWithSatin(<Chat defaultOpen onWidthChange={onWidthChange} />)
    const edge = screen.getByRole('separator', { name: 'Resize chat' })
    expect(edge.getAttribute('aria-orientation')).toBe('vertical')
    expect(edge.getAttribute('aria-controls')).toBe(dialog().id)
    expect(edge.getAttribute('aria-valuenow')).toBe('480')
    expect(edge.getAttribute('aria-valuemin')).toBe('360')
    expect(edge.getAttribute('aria-valuemax')).toBe('720')
    edge.focus()
    await user.keyboard('{ArrowLeft}')
    expect(edge.getAttribute('aria-valuenow')).toBe('496')
    expect(edge.getAttribute('aria-valuetext')).toBe('496 pixels wide')
    await user.keyboard('{Shift>}{ArrowLeft}{/Shift}')
    expect(edge.getAttribute('aria-valuenow')).toBe('560')
    await user.keyboard('{ArrowRight}')
    expect(edge.getAttribute('aria-valuenow')).toBe('544')
    await user.keyboard('{Home}')
    expect(edge.getAttribute('aria-valuenow')).toBe('360')
    await user.keyboard('{End}')
    expect(edge.getAttribute('aria-valuenow')).toBe('720')
    expect(onWidthChange).toHaveBeenLastCalledWith(720)
    await user.keyboard('{ArrowLeft}')
    expect(edge.getAttribute('aria-valuenow')).toBe('720')
  })

  it('widens with the arrow pointing outward in right-to-left', async () => {
    const { user } = renderWithSatin(<Chat defaultOpen />, { dir: 'rtl' })
    const edge = screen.getByRole('separator', { name: 'Resize chat' })
    edge.focus()
    await user.keyboard('{ArrowRight}')
    expect(edge.getAttribute('aria-valuenow')).toBe('496')
    await user.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(edge.getAttribute('aria-valuenow')).toBe('464')
  })

  it('steps through min, default and max on a click without a drag', async () => {
    const { user } = renderWithSatin(<Chat defaultOpen />)
    const edge = screen.getByRole('separator', { name: 'Resize chat' })
    await user.click(edge)
    expect(edge.getAttribute('aria-valuenow')).toBe('720')
    await user.click(edge)
    expect(edge.getAttribute('aria-valuenow')).toBe('360')
    await user.click(edge)
    expect(edge.getAttribute('aria-valuenow')).toBe('480')
  })

  it('moves from the keyboard with the title’s handle, staying inside its box', async () => {
    const { user } = renderWithSatin(<Chat defaultOpen />)
    const handle = screen.getByRole('button', { name: 'Move chat' })
    expect(handle.getAttribute('aria-describedby')).toBeTruthy()
    expect(document.getElementById(handle.getAttribute('aria-describedby')!)?.textContent).toBe('Use the arrow keys to move it')
    handle.focus()
    await user.keyboard('{ArrowLeft}')
    expect(windowEl().style.translate).toBe('-16px')
    await user.keyboard('{Shift>}{ArrowUp}{/Shift}')
    expect(windowEl().style.translate).toBe('-16px -64px')
    // Never past the box's inline-end edge: the root sits 24px from it.
    await user.keyboard('{Shift>}{ArrowRight}{ArrowRight}{/Shift}')
    expect(windowEl().style.translate).toBe('24px -64px')
  })

  it('streams a reply, then shows its actions once it is written', async () => {
    setReducedMotion(true)
    const user1: ChatWidgetMessage = { id: 'u1', role: 'user', text: 'Review my pipeline' }
    const reply = (status: ChatWidgetMessage['status'], text: string): ChatWidgetMessage[] => [
      user1,
      { id: 'a1', role: 'assistant', status, text, timestamp: 'Just now' },
    ]
    const { rerender } = renderWithSatin(<ChatWidget defaultOpen messages={reply('streaming', 'Three deals')} />)
    expect(document.querySelector('[data-slot="streaming-text"]')).not.toBeNull()
    expect(screen.queryByRole('button', { name: 'Copy' })).toBeNull()
    expect(document.querySelector('[data-slot="message-actions"]')).not.toBeNull()

    rerender(<ChatWidget defaultOpen messages={reply('done', answer)} />)
    expect(await screen.findByRole('button', { name: 'Copy' })).toBeTruthy()
    expect(document.querySelector('[data-slot="streaming-text"]')?.textContent).toBe(answer)
  })

  it('shows a reply that arrives finished as plain text, with its actions, and says nothing', () => {
    renderWithSatin(<ChatWidget defaultOpen messages={thread} />)
    expect(document.querySelector('[data-slot="streaming-text"]')).toBeNull()
    expect(screen.getByText(answer)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Thought for 12s' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Copy' })).toBeTruthy()
    expect(live().textContent).toBe('')
  })

  it('says "Replying…" when an answer starts, then the whole answer once', async () => {
    setReducedMotion(true)
    const user1: ChatWidgetMessage = { id: 'u1', role: 'user', text: 'Review my pipeline' }
    const { rerender } = renderWithSatin(<ChatWidget defaultOpen messages={[user1]} />)
    expect(live().getAttribute('role')).toBe('status')
    expect(live().textContent).toBe('')

    rerender(<ChatWidget defaultOpen messages={[user1, { id: 'a1', role: 'assistant', status: 'working', text: '', workingLabel: 'Reading deals…' }]} />)
    expect(live().textContent).toBe('Replying…')
    const loading = document.querySelector('[data-slot="chat-widget-working"]')!
    expect(loading.getAttribute('aria-live')).toBe('off')
    expect(loading.textContent).toContain('Reading deals…')

    rerender(<ChatWidget defaultOpen messages={[user1, { id: 'a1', role: 'assistant', status: 'streaming', text: 'Three deals' }]} />)
    expect(live().textContent).toBe('Replying…')

    rerender(<ChatWidget defaultOpen messages={[user1, { id: 'a1', role: 'assistant', status: 'done', text: answer }]} />)
    await screen.findByRole('button', { name: 'Copy' })
    expect(live().textContent).toBe(answer)

    const user2: ChatWidgetMessage = { id: 'u2', role: 'user', text: 'Thanks' }
    rerender(<ChatWidget defaultOpen messages={[user1, { id: 'a1', role: 'assistant', status: 'done', text: answer }, user2]} />)
    expect(live().textContent).toBe(answer)
  })

  it('turns Send into Stop while an answer works; Stop calls onStop and says so', async () => {
    const onStop = vi.fn()
    const working: ChatWidgetMessage[] = [
      { id: 'u1', role: 'user', text: 'Review my pipeline' },
      { id: 'a1', role: 'assistant', status: 'working', text: '', startedAt: Date.now() },
    ]
    const { user } = renderWithSatin(<ChatWidget defaultOpen messages={working} onStop={onStop} />)
    expect(screen.queryByRole('button', { name: 'Send' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Stop' }))
    expect(onStop).toHaveBeenCalledTimes(1)
    expect(live().textContent).toBe('Answer stopped')
  })

  it('takes its words from labels', async () => {
    const { user } = renderWithSatin(<Chat />, {
      labels: { chatLauncher: 'Nowy czat', chatTitle: 'Czat', chatClose: 'Zamknij', chatResize: 'Zmień szerokość', chatWidth: (px) => `${px} pikseli` },
    })
    await user.click(screen.getByRole('button', { name: 'Nowy czat' }))
    const window = screen.getByRole('dialog', { name: 'Czat' })
    expect(within(window).getByRole('button', { name: 'Zamknij' })).toBeTruthy()
    expect(within(window).getByRole('separator', { name: 'Zmień szerokość' }).getAttribute('aria-valuetext')).toBe('480 pikseli')
  })

  it.each(['light', 'dark'] as const)('has no axe violations open with messages, in %s', async (theme) => {
    renderWithSatin(<ChatWidget defaultOpen starters={starters} messages={thread} />, { theme })
    await expectNoAxeViolations()
  })

  it.each(['light', 'dark'] as const)('has no axe violations on the starters, in %s', async (theme) => {
    renderWithSatin(<ChatWidget defaultOpen starters={starters} />, { theme })
    await expectNoAxeViolations()
  })

  it.each(['light', 'dark'] as const)('has no axe violations minimised, in %s', async (theme) => {
    renderWithSatin(<ChatWidget defaultOpen defaultView="minimized" messages={thread} />, { theme })
    expect(screen.getByRole('group', { name: 'New chat' })).toBeTruthy()
    await expectNoAxeViolations()
  })
})
