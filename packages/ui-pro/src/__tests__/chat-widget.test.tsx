import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, within } from '@testing-library/react'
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
const dialog = () => screen.getByRole('dialog')
/** The window's name: "New chat", or the prompt that started the thread. */
const named = /^(New chat|Review my pipeline)$/
const field = () => screen.getByRole('textbox', { name: 'Message' })
const live = () => document.querySelector('[data-slot="chat-widget-live"]')!
const windowEl = () => document.querySelector<HTMLElement>('[data-slot="chat-widget-window"]')!

afterEach(() => {
  setReducedMotion(false)
  vi.useRealTimers()
})

/** Timers, the clock and animation frames under the test's control, so StreamingText writes on cue. */
const fakeFrames = () =>
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame'],
  })
/** Lets `ms` pass a frame at a time. */
const play = async (ms: number) => {
  for (let t = 0; t < ms; t += 16) await act(async () => void vi.advanceTimersByTime(16))
}

/**
 * An app answering as an agent does: the question and a working reply on send, then the reply
 * streaming in a few words at a time, then done right after the last chunk, long before
 * StreamingText has written it all out.
 */
function Agent({ reply, onStop }: { reply: string; onStop?: () => void }) {
  const [messages, setMessages] = React.useState<ChatWidgetMessage[]>([])
  const timers = React.useRef<ReturnType<typeof setTimeout>[]>([])
  const patch = (change: (m: ChatWidgetMessage) => Partial<ChatWidgetMessage>) =>
    setMessages((list) => list.map((m) => (m.id === 'a1' ? { ...m, ...change(m) } : m)))
  const send = (text: string) => {
    setMessages([
      { id: 'u1', role: 'user', text },
      { id: 'a1', role: 'assistant', text: '', status: 'working', startedAt: Date.now() },
    ])
    let t = 1000
    const at = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms))
    at(t, () => patch(() => ({ status: 'streaming' })))
    for (const word of reply.split(/(?<=\s)/)) {
      t += 30
      at(t, () => patch((m) => ({ text: m.text + word })))
    }
    at(t + 60, () => patch(() => ({ status: 'done', timestamp: 'Just now' })))
  }
  const stop = () => {
    timers.current.forEach(clearTimeout)
    patch(() => ({ status: 'done', timestamp: 'Just now' }))
    onStop?.()
  }
  return <ChatWidget defaultOpen starters={starters} messages={messages} onSend={send} onStop={stop} />
}

/** Element.prototype.animate, recorded; `finish` settles a run's `finished`. */
function recordAnimate() {
  const runs: { el: Element; frames: Keyframe[]; options: KeyframeAnimationOptions; finish: () => void }[] = []
  const was = Element.prototype.animate
  Element.prototype.animate = vi.fn(function (this: Element, frames: Keyframe[], options: KeyframeAnimationOptions) {
    let done!: () => void
    const finished = new Promise<void>((resolve) => (done = resolve))
    runs.push({ el: this, frames, options, finish: () => done() })
    return { playState: 'running', finished, cancel: () => {} } as unknown as Animation
  }) as unknown as typeof Element.prototype.animate
  return { runs, restore: () => (Element.prototype.animate = was) }
}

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

  it('takes its title from the prompt that started the thread, unless the app gives one', () => {
    const { rerender } = renderWithSatin(<ChatWidget defaultOpen />)
    expect(screen.getByRole('dialog', { name: 'New chat' })).toBeTruthy()
    rerender(<ChatWidget defaultOpen messages={[{ id: 'u1', role: 'user', text: 'Review my pipeline' }]} />)
    expect(screen.getByRole('dialog', { name: 'Review my pipeline' })).toBeTruthy()
    rerender(<ChatWidget defaultOpen title="Pipeline" messages={[{ id: 'u1', role: 'user', text: 'Review my pipeline' }]} />)
    expect(screen.getByRole('dialog', { name: 'Pipeline' })).toBeTruthy()
  })

  it('minimises to a pill with restore and Close, and restores', async () => {
    const onViewChange = vi.fn()
    const { user } = renderWithSatin(<Chat initial={thread} onViewChange={onViewChange} />)
    await user.click(launcher())
    await user.click(screen.getByRole('button', { name: 'Minimise' }))
    expect(onViewChange).toHaveBeenLastCalledWith('minimized')
    expect(screen.queryByRole('dialog')).toBeNull()
    const pill = screen.getByRole('group', { name: named })
    const restore = within(pill).getByRole('button', { name: named })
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
    await user.click(within(screen.getByRole('group', { name: named })).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('group', { name: named })).toBeNull()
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

  it('moves focus to the field when a starter is sent, as the list goes', async () => {
    const { user } = renderWithSatin(<Agent reply={answer} />)
    await user.click(screen.getByRole('button', { name: 'Review my pipeline' }))
    expect(screen.queryByRole('list', { name: 'Suggestions' })).toBeNull()
    expect(document.activeElement).toBe(field())
  })

  it('does not replay the open animation after minimise and restore, or full screen and back', async () => {
    const { user } = renderWithSatin(<Chat />)
    await user.click(launcher())
    expect(windowEl().hasAttribute('data-enter')).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Minimise' }))
    await user.click(within(screen.getByRole('group', { name: named })).getByRole('button', { name: named }))
    expect(windowEl().hasAttribute('data-enter')).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Close' }))
    await user.click(launcher())
    expect(windowEl().hasAttribute('data-enter')).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Full screen' }))
    await user.click(screen.getByRole('button', { name: 'Exit full screen' }))
    expect(windowEl().hasAttribute('data-enter')).toBe(false)
  })

  it('ends the open animation when it is cancelled', async () => {
    const { user } = renderWithSatin(<Chat />)
    await user.click(launcher())
    expect(windowEl().hasAttribute('data-enter')).toBe(true)
    act(() => {
      windowEl().dispatchEvent(new Event('animationcancel'))
    })
    expect(windowEl().hasAttribute('data-enter')).toBe(false)
  })

  it('stands in the middle of its box with no launcher, when asked', () => {
    renderWithSatin(<ChatWidget defaultOpen placement="center" trigger={false} starters={starters} />)
    expect(document.querySelector('[data-slot="chat-widget-trigger"]')).toBeNull()
    expect(document.querySelector('[data-slot="chat-widget"]')?.getAttribute('data-placement')).toBe('center')
    // Its corner is half the room the default window leaves, from the box's bottom-end corner.
    expect(windowEl().style.insetInlineEnd).not.toBe('')
    expect(windowEl().style.insetBlockEnd).not.toBe('')
    expect(dialog()).toBeTruthy()
  })

  it('folds into the pill with transform and opacity, and keeps the panel on top until it is gone', async () => {
    const runs: { el: Element; frames: Keyframe[]; options: KeyframeAnimationOptions; finish: () => void }[] = []
    const animate = vi.fn(function (this: Element, frames: Keyframe[], options: KeyframeAnimationOptions) {
      let done!: () => void
      const finished = new Promise<void>((resolve) => (done = resolve))
      const a = { playState: 'running', finished, cancel: () => {} } as unknown as Animation
      runs.push({ el: this, frames, options, finish: () => done() })
      return a
    })
    const was = Element.prototype.animate
    Element.prototype.animate = animate as unknown as typeof Element.prototype.animate
    // The panel 480 × 600, the pill 200 × 40.
    const sizes = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return this.dataset.slot === 'chat-widget-panel' ? new DOMRect(0, 0, 480, 600) : new DOMRect(280, 560, 200, 40)
    })
    try {
      renderWithSatin(<Chat defaultOpen />)
      fireEvent.click(screen.getByRole('button', { name: 'Minimise' }))
      const panel = document.querySelector('[data-slot="chat-widget-panel"]') as HTMLElement
      expect(panel.hidden).toBe(false)
      expect(panel.getAttribute('aria-hidden')).toBe('true')
      expect(runs.map((r) => Object.keys(r.frames.at(-1)!).join())).toEqual(['transform', 'opacity', 'opacity'])
      expect(runs.every((r) => r.options.duration === 200)).toBe(true)
      expect(runs[0].options.easing).toBe('cubic-bezier(0.23, 1, 0.32, 1)')
      // It never reads as a small window: a slight shrink, and gone before half the time.
      expect(runs[0].frames.at(-1)!.transform).toBe('scale(0.96)')
      expect(runs[1].frames[1]).toMatchObject({ opacity: 0, offset: 0.45 })
      // Scaled about the pill's centre, never resized.
      expect(runs.flatMap((r) => r.frames).some((f) => 'width' in f || 'height' in f)).toBe(false)
      await act(async () => {
        runs.forEach((r) => r.finish())
        await Promise.resolve()
      })
      expect(panel.hidden).toBe(true)
    } finally {
      Element.prototype.animate = was
      sizes.mockRestore()
    }
  })

  it('grows back out of the pill from scale(0.96) on restore, fading in over 150 ms', async () => {
    const rec = recordAnimate()
    const sizes = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return this.dataset.slot === 'chat-widget-panel' ? new DOMRect(0, 0, 480, 600) : new DOMRect(280, 560, 200, 40)
    })
    try {
      renderWithSatin(<Chat defaultOpen />)
      fireEvent.click(screen.getByRole('button', { name: 'Minimise' }))
      await act(async () => {
        rec.runs.forEach((r) => r.finish())
        await Promise.resolve()
      })
      rec.runs.length = 0
      fireEvent.click(within(screen.getByRole('group', { name: named })).getByRole('button', { name: named }))
      const panel = document.querySelector('[data-slot="chat-widget-panel"]')
      const [grow, fade] = rec.runs.filter((r) => r.el === panel)
      expect(grow.frames[0].transform).toBe('scale(0.96)')
      expect(grow.frames.at(-1)!.transform).toBe('scale(1)')
      expect(grow.options.duration).toBe(250)
      expect(fade.options.duration).toBe(150)
      // The starters were on screen before: they don't rise again.
      expect(rec.runs.some((r) => r.el.closest('[data-slot="chat-widget-starters"]'))).toBe(false)
    } finally {
      rec.restore()
      sizes.mockRestore()
    }
  })

  it('brings the starters in one after another when they come back after New chat, and when the window opens on them', async () => {
    const rec = recordAnimate()
    try {
      const { user } = renderWithSatin(<Chat initial={thread} />)
      await user.click(launcher())
      rec.runs.length = 0
      await user.click(screen.getByRole('button', { name: 'Start a new chat' }))
      const delays = () => {
        const welcome = document.querySelector('[data-slot="chat-widget-welcome"]')
        const rows = [...document.querySelectorAll('[data-slot="chat-widget-starter-list"] > li')]
        return [welcome, ...rows].map((el) => rec.runs.filter((r) => r.el === el).map((r) => r.options.delay))
      }
      // Each gets its fade and its rise, at the same delay.
      expect(delays()).toEqual([
        [0, 0],
        [35, 35],
        [70, 70],
      ])
      // The glide's highlight is not part of it.
      expect(rec.runs.some((r) => (r.el as HTMLElement).dataset?.slot === 'chat-widget-starter-glide')).toBe(false)

      // Closed and opened again from the launcher, the same.
      await user.click(screen.getByRole('button', { name: 'Close' }))
      rec.runs.length = 0
      await user.click(launcher())
      expect(delays()).toEqual([
        [0, 0],
        [35, 35],
        [70, 70],
      ])
    } finally {
      rec.restore()
    }
  })

  it('staggers turns that arrive together, 35 ms apart, and leaves the ones already there', () => {
    const rec = recordAnimate()
    try {
      const { rerender } = renderWithSatin(<ChatWidget defaultOpen messages={thread} />)
      const turns = () => [...document.querySelectorAll('[data-slot="chat-widget-turn"]')]
      expect(rec.runs.filter((r) => turns().includes(r.el))).toHaveLength(0)
      rerender(
        <ChatWidget
          defaultOpen
          messages={[...thread, { id: 'u2', role: 'user', text: 'And Acme?' }, { id: 'a2', role: 'assistant', text: '', status: 'working' }]}
        />,
      )
      const [, , u2, a2] = turns()
      const of = (el: Element) => rec.runs.filter((r) => r.el === el)
      expect(of(u2).map((r) => r.options.delay)).toEqual([0, 0])
      expect(of(a2).map((r) => r.options.delay)).toEqual([35, 35])
      // A fade with blur over 150 ms, a 4px rise over 250 ms.
      expect(of(u2).map((r) => r.options.duration)).toEqual([150, 250])
      expect(of(u2)[0].frames[0]).toEqual({ opacity: 0, filter: 'blur(2px)' })
      expect(of(u2)[1].frames[0]).toEqual({ transform: 'translateY(4px)' })
      expect(rec.runs.filter((r) => turns().slice(0, 2).includes(r.el))).toHaveLength(0)
    } finally {
      rec.restore()
    }
  })

  it('brings a new title in when it changes, keeping the window’s name', () => {
    const rec = recordAnimate()
    try {
      const { rerender } = renderWithSatin(<ChatWidget defaultOpen />)
      const heading = () => screen.getByRole('heading', { level: 2 })
      expect(rec.runs.some((r) => r.el === heading())).toBe(false)
      rerender(<ChatWidget defaultOpen messages={[{ id: 'u1', role: 'user', text: 'Review my pipeline' }]} />)
      expect(screen.getByRole('dialog', { name: named }).getAttribute('aria-labelledby')).toBe(heading().id)
      expect(heading().textContent).toBe('Review my pipeline')
      const own = rec.runs.filter((r) => r.el === heading())
      expect(own.map((r) => r.frames[0])).toEqual([{ opacity: 0 }, { transform: 'translateY(4px)' }])
      expect(own.map((r) => r.options.duration)).toEqual([150, 250])
    } finally {
      rec.restore()
    }
  })

  it('grows into full screen and back with translate and scale, never width or height', () => {
    const runs: { el: Element; frames: Keyframe[]; options: KeyframeAnimationOptions }[] = []
    const animate = vi.fn(function (this: Element, frames: Keyframe[], options: KeyframeAnimationOptions) {
      runs.push({ el: this, frames, options })
      return { playState: 'running', finished: new Promise(() => {}), cancel: () => {} } as unknown as Animation
    })
    const was = Element.prototype.animate
    Element.prototype.animate = animate as unknown as typeof Element.prototype.animate
    // The panel: 480 × 600 at (400, 100) in the default view, 1000 × 700 at (8, 8) full screen.
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const full = this.closest('[data-view="fullscreen"]') != null
      return (full ? new DOMRect(8, 8, 1000, 700) : new DOMRect(400, 100, 480, 600)) as DOMRect
    })
    try {
      renderWithSatin(<Chat defaultOpen />)
      fireEvent.click(screen.getByRole('button', { name: 'Full screen' }))
      const panel = document.querySelector('[data-slot="chat-widget-panel"]')
      const grow = runs.find((r) => r.el === panel)!
      expect(grow.frames[0].transform).toBe('translate(392px, 92px) scale(0.48, 0.8571428571428571)')
      expect(grow.frames[1].transform).toBe('none')
      expect(grow.options).toMatchObject({ duration: 250, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })
      // The content fades in once the box is nearly there.
      expect(runs.filter((r) => r.el.parentElement === panel).every((r) => r.frames[1].offset === 0.4)).toBe(true)
      runs.length = 0
      fireEvent.click(screen.getByRole('button', { name: 'Exit full screen' }))
      const shrink = runs.find((r) => r.el === panel)!
      expect(shrink.frames[0].transform).toBe('translate(-392px, -92px) scale(2.0833333333333335, 1.1666666666666667)')
      expect(shrink.options.duration).toBe(200)
      expect(runs.flatMap((r) => r.frames).some((f) => 'width' in f || 'height' in f)).toBe(false)
    } finally {
      Element.prototype.animate = was
      rect.mockRestore()
    }
  })

  it('shuts a header tooltip when the window changes, and opens none for focus it moved itself', async () => {
    const { user } = renderWithSatin(<Chat defaultOpen />)
    const full = screen.getByRole('button', { name: 'Full screen' })
    // Keyboard focus shows it.
    full.focus()
    await user.keyboard('{Shift>}{Tab}{/Shift}{Tab}')
    expect(document.activeElement).toBe(full)
    expect((await screen.findByRole('tooltip')).textContent).toContain('Full screen')
    await user.keyboard('{Enter}')
    expect(windowEl().getAttribute('data-view')).toBe('fullscreen')
    expect(screen.queryByRole('tooltip')).toBeNull()
    // Restoring from the pill puts focus on Minimise by script: no tooltip.
    const matches = Element.prototype.matches
    const spy = vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) {
      return selector === ':focus-visible' ? false : matches.call(this, selector)
    })
    try {
      await user.keyboard('{Escape}')
      await user.click(screen.getByRole('button', { name: 'Minimise' }))
      await user.click(document.querySelector('[data-slot="chat-widget-restore"]') as HTMLElement)
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Minimise' }))
      await act(async () => {
        await new Promise((r) => setTimeout(r, 400))
      })
      expect(screen.queryByRole('tooltip')).toBeNull()
    } finally {
      spy.mockRestore()
    }
  })

  it('folds at once under reduced motion', () => {
    setReducedMotion(true)
    const animate = vi.fn()
    const was = Element.prototype.animate
    Element.prototype.animate = animate as unknown as typeof Element.prototype.animate
    try {
      renderWithSatin(<Chat defaultOpen />)
      fireEvent.click(screen.getByRole('button', { name: 'Minimise' }))
      expect(animate).not.toHaveBeenCalled()
      expect((document.querySelector('[data-slot="chat-widget-panel"]') as HTMLElement).hidden).toBe(true)
      fireEvent.click(document.querySelector('[data-slot="chat-widget-restore"]') as HTMLElement)
      fireEvent.click(screen.getByRole('button', { name: 'Full screen' }))
      expect(animate).not.toHaveBeenCalled()
    } finally {
      Element.prototype.animate = was
    }
  })

  it('moves focus only for the change it asked for, when a parent controls it and refuses', async () => {
    const Stubborn = ({ messages }: { messages: ChatWidgetMessage[] }) => (
      <ChatWidget open onOpenChange={() => {}} starters={starters} messages={messages} />
    )
    const { user, rerender } = renderWithSatin(<Stubborn messages={[]} />)
    await user.click(within(dialog()).getByRole('button', { name: 'Close' }))
    expect(dialog()).toBeTruthy()
    // A later render for another reason (a message arrives) leaves focus where the reader put it.
    field().focus()
    rerender(<Stubborn messages={thread} />)
    expect(document.activeElement).toBe(field())
  })

  it('keeps the reader’s place in the thread across minimise and restore', async () => {
    const { user } = renderWithSatin(<Chat initial={thread} defaultOpen />)
    const thread0 = screen.getByRole('group', { name: 'Conversation' })
    Object.defineProperty(thread0, 'scrollHeight', { configurable: true, value: 1000 })
    Object.defineProperty(thread0, 'clientHeight', { configurable: true, value: 200 })
    thread0.scrollTop = 300
    fireEvent.scroll(thread0)
    await user.click(screen.getByRole('button', { name: 'Minimise' }))
    // display: none resets it in a browser.
    thread0.scrollTop = 0
    await user.click(within(screen.getByRole('group', { name: named })).getByRole('button', { name: named }))
    expect(thread0.scrollTop).toBe(300)

    // Following the newest words when it was put away: back at the bottom.
    thread0.scrollTop = 800
    fireEvent.scroll(thread0)
    await user.click(screen.getByRole('button', { name: 'Close' }))
    thread0.scrollTop = 0
    await user.click(launcher())
    expect(thread0.scrollTop).toBe(1000)
  })

  it('holds the thread still while the reader opens the thinking steps, and follows again on a new question', async () => {
    const { user, rerender } = renderWithSatin(<ChatWidget defaultOpen messages={thread} />)
    const thread0 = screen.getByRole('group', { name: 'Conversation' })
    Object.defineProperty(thread0, 'scrollHeight', { configurable: true, value: 1000 })
    Object.defineProperty(thread0, 'clientHeight', { configurable: true, value: 200 })
    thread0.scrollTop = 800
    fireEvent.scroll(thread0)
    await user.click(screen.getByRole('button', { name: /Thought for 12s/ }))
    // The list grows below; the thread does not chase the bottom.
    thread0.scrollTop = 500
    rerender(<ChatWidget defaultOpen messages={[...thread, { id: 'a2', role: 'assistant', text: 'One more thing.' }]} />)
    expect(thread0.scrollTop).toBe(500)
    expect(document.querySelector<HTMLElement>('[data-slot="chat-widget-turns"]')!.style.minHeight).not.toBe('')

    rerender(
      <ChatWidget
        defaultOpen
        messages={[...thread, { id: 'a2', role: 'assistant', text: 'One more thing.' }, { id: 'u2', role: 'user', text: 'And Acme?' }]}
      />,
    )
    expect(thread0.scrollTop).toBe(1000)
    expect(document.querySelector<HTMLElement>('[data-slot="chat-widget-turns"]')!.style.minHeight).toBe('')
  })

  it('puts one sliding highlight under the starters, which take over from their own hover fill', () => {
    renderWithSatin(<ChatWidget defaultOpen starters={starters} />)
    const area = document.querySelector('[data-slot="chat-widget-starter-glide-area"]')!
    expect(area).not.toBeNull()
    expect(area.querySelector('[data-slot="chat-widget-starter-glide"]')?.getAttribute('aria-hidden')).toBe('true')
    // The glide is ready once mounted: the rows drop their own fill and follow it for their lines.
    const starter = screen.getByRole('button', { name: 'Review my pipeline' })
    expect(starter.className).not.toContain('hover:bg-bg-hover')
    expect(starter.closest('li')!.className).toContain('has-[[data-glide-current]]:border-b-transparent')
    expect(starter.closest('li')!.className).not.toContain('hover:border-b-transparent')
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

  it('shows an artifact under the reply only once the text is written, and says only the text', async () => {
    setReducedMotion(true)
    const user1: ChatWidgetMessage = { id: 'u1', role: 'user', text: 'Review my pipeline' }
    const artifact = <table aria-label="Deals that moved" />
    const reply = (status: ChatWidgetMessage['status'], text: string): ChatWidgetMessage[] => [
      user1,
      { id: 'a1', role: 'assistant', status, text, timestamp: 'Just now', artifact },
    ]
    const slot = () => document.querySelector('[data-slot="chat-widget-artifact"]')
    const { rerender } = renderWithSatin(<ChatWidget defaultOpen messages={reply('working', '')} />)
    expect(slot()).toBeNull()
    rerender(<ChatWidget defaultOpen messages={reply('streaming', 'Three deals')} />)
    expect(slot()).toBeNull()
    expect(screen.queryByRole('table', { name: 'Deals that moved' })).toBeNull()

    rerender(<ChatWidget defaultOpen messages={reply('done', answer)} />)
    await screen.findByRole('button', { name: 'Copy' })
    expect(screen.getByRole('table', { name: 'Deals that moved' })).toBeTruthy()
    // Under the text, above the actions.
    const answerEl = document.querySelector('[data-slot="chat-widget-answer"]')!
    expect([...answerEl.children].map((c) => c.getAttribute('data-slot'))).toEqual(['message', 'chat-widget-artifact', 'chat-widget-message-actions'])
    expect(live().textContent).toBe(answer)
  })

  it('shows the artifact of a reply that arrives finished at once, without a fade', () => {
    const done: ChatWidgetMessage[] = [thread[0], { ...thread[1], artifact: <table aria-label="Deals that moved" /> }]
    renderWithSatin(<ChatWidget defaultOpen messages={done} />)
    expect(screen.getByRole('table', { name: 'Deals that moved' })).toBeTruthy()
    expect(document.querySelector('[data-slot="chat-widget-artifact"]')!.className).not.toContain('animate-')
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

  it('says the whole answer once it is written out, with motion on', async () => {
    fakeFrames()
    renderWithSatin(<Agent reply={answer} />)
    const changes: string[] = []
    new MutationObserver(() => changes.push(live().textContent ?? '')).observe(live(), { childList: true })
    fireEvent.click(screen.getByRole('button', { name: 'Review my pipeline' }))
    await play(100)
    expect(live().textContent).toBe('Replying…')
    // Done arrives while most of the answer is still to be written out: Stop stays, nothing said yet.
    await play(1000 + 30 * 13 + 100)
    expect(document.querySelector('[data-slot="streaming-text"]')?.getAttribute('aria-busy')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Copy' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Stop' })).toBeTruthy()
    expect(live().textContent).toBe('Replying…')

    await play(1500)
    expect(screen.getByRole('button', { name: 'Copy' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Send' })).toBeTruthy()
    expect(live().textContent).toBe(answer)
    // Each announcement is a node of its own, added to the region.
    expect(changes).toEqual(['Replying…', answer])
  })

  it('shows the rest at once when Stop is pressed while the answer is still writing out', async () => {
    fakeFrames()
    const onStop = vi.fn()
    renderWithSatin(<Agent reply={answer} onStop={onStop} />)
    fireEvent.click(screen.getByRole('button', { name: 'Review my pipeline' }))
    await play(1000 + 30 * 13 + 100)
    expect(screen.queryByRole('button', { name: 'Copy' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }))
    await play(16)
    // The app had finished: nothing to stop there, the answer is whole.
    expect(onStop).not.toHaveBeenCalled()
    expect(document.querySelector('[data-slot="streaming-text"]')).toBeNull()
    expect(document.querySelector('[data-slot="chat-widget-answer"]')?.textContent).toContain(answer)
    expect(screen.getByRole('button', { name: 'Copy' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Send' })).toBeTruthy()
    expect(live().textContent).toBe(answer)
  })

  it('stops a streaming answer: onStop, "Answer stopped", what arrived shown at once', async () => {
    fakeFrames()
    const onStop = vi.fn()
    renderWithSatin(<Agent reply={answer} onStop={onStop} />)
    fireEvent.click(screen.getByRole('button', { name: 'Review my pipeline' }))
    await play(1000 + 30 * 4)
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }))
    await play(16)
    expect(onStop).toHaveBeenCalledTimes(1)
    expect(document.querySelector('[data-slot="streaming-text"]')).toBeNull()
    expect(screen.getByRole('button', { name: 'Copy' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Send' })).toBeTruthy()
    await play(500)
    expect(live().textContent).toBe('Answer stopped')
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
    expect(screen.getByRole('group', { name: named })).toBeTruthy()
    await expectNoAxeViolations()
  })
})
