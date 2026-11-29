import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin, setReducedMotion } from 'satin-test'
import { useHoverGlide, type HoverGlideOptions } from '../components/hover-glide'

const LABELS = ['One', 'Two', 'Three']

/** Three 36px rows, 40px apart, in a container 10px wider than them on each side. */
function List({ labels = LABELS, glide = true, ...options }: HoverGlideOptions & { labels?: string[]; glide?: boolean }) {
  const containerRef = React.useRef<HTMLDivElement>(null)
  const { ref } = useHoverGlide(containerRef, '[data-row]', options)
  return (
    <div ref={containerRef} data-testid="list" className="relative isolate">
      {glide && <span ref={ref} aria-hidden="true" data-testid="glide" className="pointer-events-none absolute top-0 left-0" />}
      <ul aria-label="Starters">
        {labels.map((label) => (
          <li key={label} className="relative">
            <button type="button" data-row={LABELS.indexOf(label)}>
              {label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

// jsdom has no layout: rows sit 40px apart, the container wraps them with 10px to spare. `scroll`
// moves everything up as a scroller around the list would; `listTop` moves only the container's
// top edge; `glide` is the span's own box on screen.
const layout = { scroll: 0, listTop: -10, glide: new DOMRect(0, 0, 0, 0) }
function mockRects() {
  layout.scroll = 0
  layout.listTop = -10
  layout.glide = new DOMRect(0, 0, 0, 0)
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const row = this.getAttribute('data-row')
    if (row != null) return new DOMRect(0, Number(row) * 40 - layout.scroll, 200, 36)
    if (this.getAttribute('data-testid') === 'list') return new DOMRect(-10, layout.listTop - layout.scroll, 220, 130 - layout.listTop)
    if (this.getAttribute('data-testid') === 'glide') return layout.glide
    return new DOMRect(0, 0, 0, 0)
  })
}

/** The browser's answer for focus a click moved: jsdom has no focus-visible heuristics. */
function mockMouseFocus() {
  const matches = Element.prototype.matches
  vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) {
    return selector === ':focus-visible' ? false : matches.call(this, selector)
  })
}

const glide = () => screen.getByTestId('glide')
const row = (name: string) => screen.getByRole('button', { name })
type AnimateSpy = ReturnType<typeof vi.fn<(frames: Keyframe[], options?: KeyframeAnimationOptions) => Animation>>
/** The glide's runs, not its fades. */
const moves = (animate: AnimateSpy) => animate.mock.calls.filter(([frames]) => Array.isArray(frames) && 'transform' in frames[0])
const fades = (animate: AnimateSpy) => animate.mock.calls.filter(([frames]) => Array.isArray(frames) && 'opacity' in frames[0])
const FADE = { duration: 150, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }

describe('useHoverGlide', () => {
  let animate: AnimateSpy
  beforeEach(() => {
    mockRects()
    animate = vi.spyOn(Element.prototype, 'animate') as unknown as AnimateSpy
  })
  afterEach(() => vi.restoreAllMocks())

  it('appears on the row the pointer moves onto', () => {
    renderWithSatin(<List />)
    expect(glide().style.opacity).toBe('0')
    fireEvent.pointerMove(row('One'), { clientX: 100, clientY: 18 })
    expect(glide().style.opacity).toBe('1')
    expect(glide().style.transform).toBe('translate(10px, 10px)')
    expect(glide().style.width).toBe('200px')
    expect(glide().style.height).toBe('36px')
    // Jumps into place and fades in, no glide.
    expect(moves(animate)).toHaveLength(0)
    expect(animate).toHaveBeenCalledWith([{ opacity: 0 }, { opacity: 1 }], FADE)
    expect(row('One').hasAttribute('data-glide-current')).toBe(true)
  })

  it('appears on pointerover too, as on a move', () => {
    renderWithSatin(<List />)
    fireEvent.pointerOver(row('Two'), { clientX: 100, clientY: 58 })
    expect(glide().style.opacity).toBe('1')
    expect(glide().style.transform).toBe('translate(10px, 50px)')
  })

  it('ignores a touch', () => {
    renderWithSatin(<List />)
    fireEvent.pointerMove(row('One'), { clientX: 100, clientY: 18, pointerType: 'touch' })
    fireEvent.pointerOver(row('One'), { clientX: 100, clientY: 18, pointerType: 'touch' })
    expect(glide().style.opacity).toBe('0')
    expect(glide().style.transform).toBe('')
    expect(animate).not.toHaveBeenCalled()
  })

  it('glides between rows over 300 ms on the sliding pill’s curve', () => {
    renderWithSatin(<List />)
    fireEvent.pointerMove(row('One'), { clientX: 100, clientY: 18 })
    // On screen where it was put: on row One, the container's padding edge at -10.
    layout.glide = new DOMRect(0, 0, 200, 36)
    fireEvent.pointerMove(row('Two'), { clientX: 100, clientY: 58 })
    const [[frames, options]] = moves(animate)
    expect(options).toEqual({ duration: 300, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' })
    expect(frames[0]).toEqual({ transform: 'translate(10px, 10px)', width: '200px', height: '36px' })
    expect(frames.at(-1)).toEqual({ transform: 'translate(10px, 50px)', width: '200px', height: '36px' })
    expect(glide().style.transform).toBe('translate(10px, 50px)')
    expect(row('One').hasAttribute('data-glide-current')).toBe(false)
    expect(row('Two').hasAttribute('data-glide-current')).toBe(true)
  })

  it('carries on from where it is on screen when it retargets mid-glide', () => {
    renderWithSatin(<List />)
    fireEvent.pointerMove(row('One'), { clientX: 100, clientY: 18 })
    layout.glide = new DOMRect(0, 0, 200, 36)
    fireEvent.pointerMove(row('Two'), { clientX: 100, clientY: 58 })
    // Halfway between One and Two when the pointer reaches Three.
    layout.glide = new DOMRect(0, 23, 200, 36)
    fireEvent.pointerMove(row('Three'), { clientX: 100, clientY: 98 })
    const [, [frames]] = moves(animate)
    expect(frames[0]).toEqual({ transform: 'translate(10px, 33px)', width: '200px', height: '36px' })
    expect(frames.at(-1)).toEqual({ transform: 'translate(10px, 90px)', width: '200px', height: '36px' })
  })

  it('leans towards the pointer on a transition, no further than the container', () => {
    renderWithSatin(<List />)
    // The pointer at the row's right end and bottom edge: 4px across, 2px down.
    fireEvent.pointerMove(row('Two'), { clientX: 200, clientY: 76 })
    expect(glide().style.translate).toBe('4px 2px')
    expect(glide().style.transition).toBe('translate 300ms cubic-bezier(0.32, 0.72, 0, 1)')
  })

  it('clamps the lean to the container where a row touches its edge', () => {
    // The container's top is row One's top: no room above it.
    layout.listTop = 0
    renderWithSatin(<List />)
    fireEvent.pointerMove(row('One'), { clientX: 200, clientY: 0 })
    // 4px across and 0 down, not 2px up ('4px 0px' reads back as '4px').
    expect(glide().style.translate).toBe('4px')
  })

  it('doesn’t lean with lean: false', () => {
    renderWithSatin(<List lean={false} />)
    fireEvent.pointerMove(row('Two'), { clientX: 200, clientY: 76 })
    expect(glide().style.opacity).toBe('1')
    expect(glide().style.translate).toBe('')
  })

  it('holds in the gap between rows', () => {
    renderWithSatin(<List />)
    fireEvent.pointerMove(row('One'), { clientX: 100, clientY: 18 })
    fireEvent.pointerMove(screen.getByTestId('list'))
    fireEvent.pointerMove(screen.getByRole('list'))
    expect(glide().style.opacity).toBe('1')
    expect(glide().style.transform).toBe('translate(10px, 10px)')
  })

  it('fades out when the pointer leaves', () => {
    renderWithSatin(<List />)
    fireEvent.pointerMove(row('One'), { clientX: 100, clientY: 18 })
    animate.mockClear()
    fireEvent.pointerLeave(screen.getByTestId('list'))
    expect(glide().style.opacity).toBe('0')
    expect(glide().style.translate).toBe('0px')
    expect(fades(animate)).toEqual([[[{ opacity: 1 }, { opacity: 0 }], FADE]])
    expect(row('One').hasAttribute('data-glide-current')).toBe(false)
  })

  it('moves to the row scrolled under a resting pointer, at once', () => {
    renderWithSatin(<List />)
    fireEvent.pointerMove(row('One'), { clientX: 100, clientY: 18 })
    // The content scrolls 40px: row Two is under the pointer now.
    layout.scroll = 40
    const under = vi.fn(() => row('Two'))
    Object.defineProperty(document, 'elementFromPoint', { value: under, configurable: true })
    try {
      fireEvent.scroll(document)
      expect(under).toHaveBeenCalledWith(100, 18)
      expect(glide().style.transform).toBe('translate(10px, 50px)')
      expect(row('Two').hasAttribute('data-glide-current')).toBe(true)
      expect(moves(animate)).toHaveLength(0)
      // Scrolled on until no row is under it: gone.
      under.mockReturnValue(screen.getByTestId('list') as HTMLButtonElement)
      fireEvent.scroll(document)
      expect(glide().style.opacity).toBe('0')
    } finally {
      delete (document as { elementFromPoint?: unknown }).elementFromPoint
    }
  })

  it('stays on a row with keyboard focus when the pointer leaves', async () => {
    const { user } = renderWithSatin(<List />)
    await user.tab()
    fireEvent.pointerMove(row('One'), { clientX: 100, clientY: 18 })
    fireEvent.pointerLeave(screen.getByTestId('list'))
    expect(glide().style.opacity).toBe('1')
    expect(glide().style.transform).toBe('translate(10px, 10px)')
    expect(row('One').hasAttribute('data-glide-current')).toBe(true)
  })

  it('stays put when focus leaves while the pointer is over the list', () => {
    // Focus a click moved into the list and a script moved out: no keyboard move either way.
    mockMouseFocus()
    renderWithSatin(
      <>
        <List />
        <button type="button">After</button>
      </>,
    )
    fireEvent.pointerMove(row('Two'), { clientX: 100, clientY: 58 })
    act(() => row('One').focus())
    act(() => screen.getByRole('button', { name: 'After' }).focus())
    expect(glide().style.opacity).toBe('1')
    expect(row('Two').hasAttribute('data-glide-current')).toBe(true)
  })

  it('hides when its row is removed', async () => {
    const { rerender } = renderWithSatin(<List />)
    fireEvent.pointerMove(row('Two'), { clientX: 100, clientY: 58 })
    rerender(<List labels={['One', 'Three']} />)
    await act(async () => {})
    expect(glide().style.opacity).toBe('0')
  })

  it('shows no keyboard move for focus a click moved', () => {
    mockMouseFocus()
    renderWithSatin(<List />)
    act(() => row('Two').focus())
    expect(glide().style.opacity).toBe('0')
    expect(glide().style.transform).toBe('')
    // Hovering One, a click on Two leaves the highlight with the pointer.
    fireEvent.pointerMove(row('One'), { clientX: 100, clientY: 18 })
    act(() => row('Three').focus())
    expect(glide().style.transform).toBe('translate(10px, 10px)')
    expect(row('One').hasAttribute('data-glide-current')).toBe(true)
  })

  it('removes its listeners and cancels its animations when it goes', () => {
    const cancels: ReturnType<typeof vi.fn>[] = []
    animate.mockImplementation(() => {
      const cancel = vi.fn()
      cancels.push(cancel)
      return { cancel } as unknown as Animation
    })
    const { rerender } = renderWithSatin(<List />)
    fireEvent.pointerMove(row('One'), { clientX: 100, clientY: 18 })
    layout.glide = new DOMRect(0, 0, 200, 36)
    fireEvent.pointerMove(row('Two'), { clientX: 100, clientY: 58 })
    // The fade in and the glide are running.
    expect(cancels).toHaveLength(2)
    expect(cancels.every((c) => c.mock.calls.length === 0)).toBe(true)
    // The span goes while the list stays: the hook lets go of it.
    rerender(<List glide={false} />)
    expect(cancels.every((c) => c.mock.calls.length === 1)).toBe(true)
    expect(row('Two').hasAttribute('data-glide-current')).toBe(false)
    animate.mockClear()
    fireEvent.pointerMove(row('Three'), { clientX: 100, clientY: 98 })
    fireEvent.pointerOver(row('One'), { clientX: 100, clientY: 18 })
    fireEvent.pointerLeave(screen.getByTestId('list'))
    fireEvent.scroll(document)
    act(() => row('One').focus())
    expect(animate).not.toHaveBeenCalled()
    expect(row('Three').hasAttribute('data-glide-current')).toBe(false)
  })

  it('moves at once with keyboard focus', async () => {
    const { user } = renderWithSatin(<List />)
    await user.tab()
    expect(glide().style.opacity).toBe('1')
    expect(glide().style.transform).toBe('translate(10px, 10px)')
    await user.tab()
    expect(glide().style.transform).toBe('translate(10px, 50px)')
    expect(animate).not.toHaveBeenCalled()
    await user.tab()
    await user.tab()
    // Focus left the list: gone.
    expect(glide().style.opacity).toBe('0')
  })

  it('jumps and doesn’t lean under reduced motion', () => {
    setReducedMotion(true)
    renderWithSatin(<List />)
    fireEvent.pointerMove(row('One'), { clientX: 200, clientY: 36 })
    fireEvent.pointerMove(row('Two'), { clientX: 200, clientY: 76 })
    expect(glide().style.transform).toBe('translate(10px, 50px)')
    fireEvent.pointerLeave(screen.getByTestId('list'))
    expect(animate).not.toHaveBeenCalled()
    expect(glide().style.translate).toBe('')
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    renderWithSatin(<List />, { theme })
    fireEvent.pointerMove(row('One'), { clientX: 100, clientY: 18 })
    await expectNoAxeViolations()
  })
})
