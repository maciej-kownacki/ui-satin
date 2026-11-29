import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithSatin, setReducedMotion } from 'satin-test'
import { Thinking, type ThinkingStep } from '../components/thinking'

const steps: ThinkingStep[] = [{ label: 'Read 12 open deals' }, { type: 'text', text: 'Acme went quiet.' }, { type: 'more', label: '+5 more' }]

/** Element.prototype.animate, recorded. */
function recordAnimate() {
  const runs: { el: Element; frames: Keyframe[]; options: KeyframeAnimationOptions }[] = []
  const was = Element.prototype.animate
  Element.prototype.animate = vi.fn(function (this: Element, frames: Keyframe[], options: KeyframeAnimationOptions) {
    runs.push({ el: this, frames, options })
    return { finished: Promise.resolve(), cancel() {}, finish() {} } as unknown as Animation
  }) as unknown as typeof Element.prototype.animate
  return { runs, restore: () => (Element.prototype.animate = was) }
}

const header = () => screen.getByRole('button', { name: /Thought for 5s/ })
const rows = () => Array.from(document.querySelectorAll('[data-slot="thinking"] ol > li'))

afterEach(() => setReducedMotion(false))

describe('Thinking', () => {
  it('brings its steps in one after another when opened, transform and opacity only', async () => {
    const rec = recordAnimate()
    try {
      const { user } = renderWithSatin(<Thinking label="Thought for 5s" steps={steps} />)
      expect(rec.runs).toHaveLength(0)
      await user.click(header())
      expect(header().getAttribute('aria-expanded')).toBe('true')
      const li = rows()
      for (const [i, row] of li.entries()) {
        const own = rec.runs.filter((r) => r.el === row)
        expect(own.map((r) => Object.keys(r.frames[0]).join())).toEqual(['opacity', 'transform'])
        expect(own.map((r) => r.options.duration)).toEqual([150, 250])
        expect(own.every((r) => r.options.delay === i * 35 && r.options.fill === 'backwards')).toBe(true)
        expect(own[1].frames[0].transform).toBe('translateY(-2px)')
      }
      expect(rec.runs).toHaveLength(li.length * 2)
      // Folding has none.
      rec.runs.length = 0
      await user.click(header())
      expect(rec.runs).toHaveLength(0)
    } finally {
      rec.restore()
    }
  })

  it('does not animate the steps when it starts expanded', () => {
    const rec = recordAnimate()
    try {
      renderWithSatin(<Thinking state="expanded" label="Thought for 5s" steps={steps} />)
      expect(header().getAttribute('aria-expanded')).toBe('true')
      expect(rec.runs).toHaveLength(0)
    } finally {
      rec.restore()
    }
  })

  it('opens at once under reduced motion', async () => {
    setReducedMotion(true)
    const rec = recordAnimate()
    try {
      const { user } = renderWithSatin(<Thinking label="Thought for 5s" steps={steps} />)
      await user.click(header())
      expect(header().getAttribute('aria-expanded')).toBe('true')
      expect(rec.runs).toHaveLength(0)
    } finally {
      rec.restore()
    }
  })
})
