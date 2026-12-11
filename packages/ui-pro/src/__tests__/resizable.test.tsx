import * as React from 'react'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
  type ResizablePanelGroupProps,
  type ResizableSizes,
  useResizablePanel,
} from '../components/resizable'

/*
 * jsdom has no layout: every group is 1000px square, and its panels get what flex would give
 * them from their style (fixed px first, the rest shared by flex-grow). Limits come from the
 * component's own clamping, which is what these tests check.
 */
const GROUP = 1000
const original = HTMLElement.prototype.getBoundingClientRect
function rect(size: number) {
  return { x: 0, y: 0, top: 0, left: 0, right: size, bottom: size, width: size, height: size, toJSON() {} } as DOMRect
}
function flexOf(el: HTMLElement) {
  const flex = el.style.getPropertyValue('flex') || `${el.style.flexGrow} ${el.style.flexShrink} ${el.style.flexBasis}`
  const fixed = flex.match(/^0 0 ([\d.]+)px/)
  return fixed ? { px: parseFloat(fixed[1]), grow: 0 } : { px: 0, grow: parseFloat(flex) || 0 }
}
beforeAll(() => {
  HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
    if (this.dataset.slot === 'resizable-panel-group') return rect(GROUP)
    if (this.dataset.slot !== 'resizable-panel') return original.call(this)
    const panels = Array.from(this.parentElement!.children).filter(
      (c): c is HTMLElement => c instanceof HTMLElement && c.dataset.slot === 'resizable-panel',
    )
    const all = panels.map(flexOf)
    const fixed = all.reduce((s, p) => s + p.px, 0)
    const grow = all.reduce((s, p) => s + p.grow, 0)
    const own = flexOf(this)
    return rect(own.grow ? ((GROUP - fixed) * own.grow) / grow : own.px)
  }
})
afterAll(() => {
  HTMLElement.prototype.getBoundingClientRect = original
})

function Workspace({
  onCollapsedChange,
  ...props
}: Partial<ResizablePanelGroupProps> & { onCollapsedChange?: (collapsed: boolean) => void }) {
  return (
    <ResizablePanelGroup {...props}>
      <ResizablePanel
        id="nav"
        label="Navigation"
        defaultSize={25}
        minSize={20}
        maxSize={40}
        collapsible
        collapsedSize="48px"
        onCollapsedChange={onCollapsedChange}
      >
        Nav
      </ResizablePanel>
      <ResizableHandle />
      <ResizablePanel id="main" label="Editor" defaultSize={75} minSize={30}>
        Main
      </ResizablePanel>
    </ResizablePanelGroup>
  )
}

const handle = (name = 'Resize Navigation') => screen.getByRole('separator', { name })
const nav = () => document.querySelector<HTMLElement>('[data-panel-id="nav"]')!
const lastSizes = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls.at(-1)?.[0] as ResizableSizes

function pointer(type: string, target: Element, clientX: number, clientY = 0) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX, clientY })
  act(() => {
    target.dispatchEvent(event)
  })
}

describe('Resizable panels', () => {
  it('is a separator with the value, limits and panel of the panel before it', () => {
    renderWithSatin(<Workspace />)
    const h = handle()
    expect(h.getAttribute('aria-orientation')).toBe('vertical')
    expect(h.getAttribute('aria-valuenow')).toBe('25')
    // Collapsible: its least is the 48px rail.
    expect(h.getAttribute('aria-valuemin')).toBe('5')
    expect(h.getAttribute('aria-valuemax')).toBe('40')
    expect(h.getAttribute('aria-controls')).toBe(nav().id)
    expect(h.tabIndex).toBe(0)
  })

  it('moves 1% per arrow, 10% with Shift, and to the limits with Home and End', async () => {
    const onSizesChange = vi.fn()
    const { user } = renderWithSatin(<Workspace onSizesChange={onSizesChange} />)
    await user.tab()
    expect(document.activeElement).toBe(handle())
    await user.keyboard('{ArrowRight}')
    expect(lastSizes(onSizesChange)).toEqual({ nav: 26, main: 74 })
    expect(handle().getAttribute('aria-valuenow')).toBe('26')
    await user.keyboard('{Shift>}{ArrowLeft}{/Shift}')
    expect(handle().getAttribute('aria-valuenow')).toBe('20')
    await user.keyboard('{ArrowLeft}')
    // At its minimum, arrows don't fold it: that's Enter.
    expect(handle().getAttribute('aria-valuenow')).toBe('20')
    await user.keyboard('{End}')
    expect(lastSizes(onSizesChange)).toEqual({ nav: 40, main: 60 })
    await user.keyboard('{Home}')
    expect(lastSizes(onSizesChange)).toEqual({ nav: 20, main: 80 })
  })

  it('flips the arrows right to left', async () => {
    const onSizesChange = vi.fn()
    const { user } = renderWithSatin(<Workspace onSizesChange={onSizesChange} />, { dir: 'rtl' })
    const style = window.getComputedStyle
    const spy = vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
      const cs = style(el, pseudo)
      return new Proxy(cs, { get: (t, k) => (k === 'direction' ? 'rtl' : Reflect.get(t, k)) })
    })
    await user.tab()
    await user.keyboard('{ArrowLeft}')
    expect(lastSizes(onSizesChange)).toEqual({ nav: 26, main: 74 })
    spy.mockRestore()
  })

  it('folds the panel before with Enter and opens it at the size it had', async () => {
    const onCollapsedChange = vi.fn()
    const onSizesChange = vi.fn()
    const { user } = renderWithSatin(<Workspace onSizesChange={onSizesChange} onCollapsedChange={onCollapsedChange} />)
    await user.tab()
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}')
    expect(handle().getAttribute('aria-valuenow')).toBe('35')
    await user.keyboard('{Enter}')
    expect(lastSizes(onSizesChange).nav).toBe('48px')
    expect(nav().hasAttribute('data-collapsed')).toBe(true)
    expect(nav().hasAttribute('inert')).toBe(false)
    expect(onCollapsedChange).toHaveBeenLastCalledWith(true)
    await user.keyboard('{Enter}')
    expect(lastSizes(onSizesChange).nav).toBe(35)
    expect(nav().hasAttribute('data-collapsed')).toBe(false)
    expect(onCollapsedChange).toHaveBeenLastCalledWith(false)
  })

  it('makes a panel folded to 0 inert', async () => {
    const { user } = renderWithSatin(
      <ResizablePanelGroup>
        <ResizablePanel id="files" defaultSize={30} minSize={20} collapsible>
          <button type="button">Inside</button>
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel id="main" defaultSize={70} />
      </ResizablePanelGroup>,
    )
    await user.tab()
    await user.tab()
    await user.keyboard('{Enter}')
    const files = document.querySelector('[data-panel-id="files"]')!
    expect(files.hasAttribute('inert')).toBe(true)
    expect(files.getAttribute('style')).toContain('0 1 0px')
  })

  it('resets both panels to their defaults on double-click', async () => {
    const onSizesChange = vi.fn()
    const { user } = renderWithSatin(<Workspace onSizesChange={onSizesChange} />)
    await user.tab()
    await user.keyboard('{End}')
    expect(handle().getAttribute('aria-valuenow')).toBe('40')
    await user.dblClick(handle())
    expect(lastSizes(onSizesChange)).toEqual({ nav: 25, main: 75 })
    expect(handle().getAttribute('aria-valuenow')).toBe('25')
  })

  it('shows controlled sizes and only moves when the app takes the new ones', async () => {
    const onSizesChange = vi.fn()
    const { user } = renderWithSatin(<Workspace sizes={{ nav: 30, main: 70 }} onSizesChange={onSizesChange} />)
    expect(handle().getAttribute('aria-valuenow')).toBe('30')
    await user.tab()
    await user.keyboard('{ArrowRight}')
    expect(lastSizes(onSizesChange)).toEqual({ nav: 31, main: 69 })
    expect(handle().getAttribute('aria-valuenow')).toBe('30')

    function Owned() {
      const [sizes, setSizes] = React.useState<ResizableSizes>({ nav: 30, main: 70 })
      return <Workspace sizes={sizes} onSizesChange={setSizes} />
    }
    renderWithSatin(<Owned />)
    const owned = screen.getAllByRole('separator')[1]
    await user.click(owned)
    owned.focus()
    await user.keyboard('{ArrowRight}')
    expect(owned.getAttribute('aria-valuenow')).toBe('31')
  })

  it('starts from defaultSizes over the panels’ own', () => {
    renderWithSatin(<Workspace defaultSizes={{ nav: 33, main: 67 }} />)
    expect(handle().getAttribute('aria-valuenow')).toBe('33')
  })

  it('follows a drag and calls onSizesChange once, on release', () => {
    const onSizesChange = vi.fn()
    renderWithSatin(<Workspace onSizesChange={onSizesChange} />)
    const h = handle()
    pointer('pointerdown', h, 250)
    expect(document.documentElement.getAttribute('data-satin-resizing')).toBe('horizontal')
    pointer('pointermove', h, 330)
    pointer('pointermove', h, 350)
    expect(onSizesChange).not.toHaveBeenCalled()
    pointer('pointerup', h, 350)
    expect(onSizesChange).toHaveBeenCalledTimes(1)
    expect(lastSizes(onSizesChange)).toEqual({ nav: 35, main: 65 })
    expect(document.documentElement.hasAttribute('data-satin-resizing')).toBe(false)
    expect(h.getAttribute('aria-valuenow')).toBe('35')
  })

  it('snaps shut past half the minimum and back open past it', async () => {
    const onSizesChange = vi.fn()
    const onCollapsedChange = vi.fn()
    renderWithSatin(<Workspace onSizesChange={onSizesChange} onCollapsedChange={onCollapsedChange} />)
    const h = handle()
    pointer('pointerdown', h, 250)
    pointer('pointermove', h, 120)
    expect(lastSizes(onSizesChange)).toBeUndefined()
    // Under 100px (half of 20%) it has folded already, mid-drag.
    pointer('pointermove', h, 90)
    // Moves are applied once a frame.
    await act(() => new Promise((resolve) => requestAnimationFrame(() => resolve(undefined))))
    expect(nav().hasAttribute('data-collapsed')).toBe(true)
    // The callback waits for the release: the fold isn't committed yet.
    expect(onCollapsedChange).not.toHaveBeenCalled()
    pointer('pointerup', h, 90)
    expect(lastSizes(onSizesChange).nav).toBe('48px')
    expect(onCollapsedChange).toHaveBeenCalledTimes(1)
    expect(onCollapsedChange).toHaveBeenLastCalledWith(true)

    pointer('pointerdown', h, 48)
    pointer('pointermove', h, 160)
    pointer('pointerup', h, 160)
    expect(lastSizes(onSizesChange).nav).toBe(20)
    expect(nav().hasAttribute('data-collapsed')).toBe(false)
  })

  it('calls onCollapsedChange for nothing when a drag folds and opens again, or the app refuses the fold', async () => {
    const frame = () => act(() => new Promise((resolve) => requestAnimationFrame(() => resolve(undefined))))
    const onCollapsedChange = vi.fn()
    const { unmount } = renderWithSatin(<Workspace onCollapsedChange={onCollapsedChange} />)
    let h = handle()
    pointer('pointerdown', h, 250)
    pointer('pointermove', h, 90)
    await frame()
    expect(nav().hasAttribute('data-collapsed')).toBe(true)
    pointer('pointermove', h, 260)
    await frame()
    expect(nav().hasAttribute('data-collapsed')).toBe(false)
    pointer('pointerup', h, 260)
    expect(onCollapsedChange).not.toHaveBeenCalled()
    unmount()

    // Controlled sizes the app doesn't change: the fold shows mid-drag, then goes.
    renderWithSatin(<Workspace sizes={{ nav: 25, main: 75 }} onCollapsedChange={onCollapsedChange} />)
    h = handle()
    pointer('pointerdown', h, 250)
    pointer('pointermove', h, 90)
    await frame()
    expect(nav().hasAttribute('data-collapsed')).toBe(true)
    pointer('pointerup', h, 90)
    expect(nav().hasAttribute('data-collapsed')).toBe(false)
    expect(onCollapsedChange).not.toHaveBeenCalled()
  })

  it('lets content read the fold as it shows, mid-drag', async () => {
    const seen: boolean[] = []
    function Rail() {
      const { collapsed } = useResizablePanel()
      seen.push(collapsed)
      return collapsed ? 'Rail' : 'Full'
    }
    renderWithSatin(
      <ResizablePanelGroup>
        <ResizablePanel id="nav" label="Navigation" defaultSize={25} minSize={20} collapsible collapsedSize="48px">
          <Rail />
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel id="main" defaultSize={75} />
      </ResizablePanelGroup>,
    )
    const h = handle()
    pointer('pointerdown', h, 250)
    pointer('pointermove', h, 90)
    await act(() => new Promise((resolve) => requestAnimationFrame(() => resolve(undefined))))
    expect(nav().textContent).toBe('Rail')
    pointer('pointerup', h, 90)
    expect(nav().textContent).toBe('Rail')
  })

  it('lets go of the page when it unmounts mid-drag', () => {
    const onSizesChange = vi.fn()
    const { unmount } = renderWithSatin(<Workspace onSizesChange={onSizesChange} />)
    const root = document.documentElement
    pointer('pointerdown', handle(), 250)
    pointer('pointermove', handle(), 300)
    expect(root.getAttribute('data-satin-resizing')).toBe('horizontal')
    expect(root.style.getPropertyValue('cursor')).toBe('col-resize')
    unmount()
    expect(root.hasAttribute('data-satin-resizing')).toBe(false)
    expect(root.style.getPropertyValue('cursor')).toBe('')
    expect(root.style.getPropertyValue('user-select')).toBe('')
    expect(onSizesChange).not.toHaveBeenCalled()
  })

  it('lets go of the page when only the dragged handle unmounts', () => {
    function Toggle({ show }: { show: boolean }) {
      return (
        <ResizablePanelGroup>
          <ResizablePanel id="a" label="Files" defaultSize={50} />
          {show && <ResizableHandle />}
          <ResizablePanel id="b" defaultSize={50} />
        </ResizablePanelGroup>
      )
    }
    const { rerender } = renderWithSatin(<Toggle show />)
    pointer('pointerdown', handle('Resize Files'), 500)
    expect(document.documentElement.hasAttribute('data-satin-resizing')).toBe(true)
    rerender(<Toggle show={false} />)
    expect(document.documentElement.hasAttribute('data-satin-resizing')).toBe(false)
  })

  it('resets to the panels’ own defaults on double-click, not defaultSizes', async () => {
    const onSizesChange = vi.fn()
    const { user } = renderWithSatin(<Workspace defaultSizes={{ nav: 33, main: 67 }} onSizesChange={onSizesChange} />)
    expect(handle().getAttribute('aria-valuenow')).toBe('33')
    await user.dblClick(handle())
    expect(lastSizes(onSizesChange)).toEqual({ nav: 25, main: 75 })
  })

  it('holds the panel where it lands until the reset ease lets go', async () => {
    let finish!: () => void
    const animate = vi.fn(() => {
      const finished = new Promise<void>((resolve) => (finish = resolve))
      return { finished, playState: 'running', cancel() {} } as unknown as Animation
    })
    const before = HTMLElement.prototype.animate
    HTMLElement.prototype.animate = animate as unknown as typeof before
    const matchMedia = window.matchMedia
    window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof matchMedia
    try {
      const { user } = renderWithSatin(<Workspace />)
      await user.tab()
      await user.keyboard('{End}')
      await user.dblClick(handle())
      expect(animate).toHaveBeenCalled()
      // Eased in width, so flex lets go of it, and the width it lands at stays after the ease.
      expect(nav().style.getPropertyValue('flex')).toMatch(/^(none|0 0 auto)$/)
      expect(nav().style.getPropertyValue('width')).toBe('250px')
      await act(async () => finish())
      expect(nav().style.getPropertyValue('width')).toBe('')
      expect(nav().style.getPropertyValue('flex')).toBe('25 1 0px')
    } finally {
      HTMLElement.prototype.animate = before
      window.matchMedia = matchMedia
    }
  })

  it('folds the panel after the handle with Enter when the one before doesn’t fold', async () => {
    const onSizesChange = vi.fn()
    const { user } = renderWithSatin(
      <ResizablePanelGroup onSizesChange={onSizesChange}>
        <ResizablePanel id="doc" label="Document" defaultSize={70} />
        <ResizableHandle />
        <ResizablePanel id="chat" defaultSize={30} minSize={20} collapsible>
          <button type="button">Inside</button>
        </ResizablePanel>
      </ResizablePanelGroup>,
    )
    await user.tab()
    await user.keyboard('{Enter}')
    expect(lastSizes(onSizesChange)).toEqual({ doc: 100, chat: 0 })
    expect(document.querySelector('[data-panel-id="chat"]')!.hasAttribute('inert')).toBe(true)
    await user.keyboard('{Enter}')
    expect(lastSizes(onSizesChange)).toEqual({ doc: 70, chat: 30 })
  })

  it('stops its value where the panel after it stops', async () => {
    const { user } = renderWithSatin(
      <ResizablePanelGroup>
        <ResizablePanel id="a" label="Files" defaultSize={50} minSize={10} />
        <ResizableHandle />
        <ResizablePanel id="b" defaultSize={50} minSize={59} maxSize={80} />
      </ResizablePanelGroup>,
    )
    const h = handle('Resize Files')
    expect(h.getAttribute('aria-valuemax')).toBe('41')
    expect(h.getAttribute('aria-valuemin')).toBe('20')
    await user.tab()
    await user.keyboard('{End}')
    expect(h.getAttribute('aria-valuenow')).toBe('41')
  })

  it('makes each panel a stacking context, so a nested handle stays under the outer one', () => {
    renderWithSatin(<Workspace />)
    expect(nav().className).toContain('isolate')
  })

  it('works top to bottom', async () => {
    const onSizesChange = vi.fn()
    const { user } = renderWithSatin(
      <ResizablePanelGroup direction="vertical" onSizesChange={onSizesChange}>
        <ResizablePanel id="query" label="Query" defaultSize={40} minSize={20}>
          Query
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel id="results" defaultSize={60} minSize={20}>
          Results
        </ResizablePanel>
      </ResizablePanelGroup>,
    )
    const h = handle('Resize Query')
    expect(h.getAttribute('aria-orientation')).toBe('horizontal')
    await user.tab()
    await user.keyboard('{ArrowDown}')
    expect(lastSizes(onSizesChange)).toEqual({ query: 41, results: 59 })
    await user.keyboard('{ArrowUp}{ArrowUp}')
    expect(lastSizes(onSizesChange)).toEqual({ query: 39, results: 61 })
  })

  it('takes its words from SatinLabels, or a label of its own', () => {
    renderWithSatin(
      <ResizablePanelGroup>
        <ResizablePanel id="nav" label="Nawigacja" defaultSize={30} />
        <ResizableHandle />
        <ResizablePanel id="doc" defaultSize={40} />
        <ResizableHandle label="Szerokość dokumentu" />
        <ResizablePanel id="chat" defaultSize={30} />
      </ResizablePanelGroup>,
      { labels: { resizePanel: (panel) => `Zmień rozmiar: ${panel}` } },
    )
    expect(screen.getByRole('separator', { name: 'Zmień rozmiar: Nawigacja' })).toBeTruthy()
    expect(screen.getByRole('separator', { name: 'Szerokość dokumentu' })).toBeTruthy()
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    renderWithSatin(<Workspace />, { theme })
    await expectNoAxeViolations()
  })
})
