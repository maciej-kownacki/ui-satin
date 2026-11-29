import * as React from 'react'
import { createPortal } from 'react-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, within } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin, setReducedMotion } from 'satin-test'
import { Input } from '@uisatin/ui/input'
import { KbdArrowLeft, KbdArrowRight } from '@uisatin/ui/kbd'
import { ReviewQueue, type ReviewQueueDecisions, type ReviewQueueProps } from '../components/review-queue'

type Email = { id: string; to: string; subject: string }
const emails: Email[] = [
  { id: 'anna', to: 'Anna Kowalska', subject: 'Great meeting you at the fair' },
  { id: 'jonas', to: 'Jonas Weber', subject: 'The samples you asked for' },
  { id: 'lea', to: 'Léa Martin', subject: 'Pricing for 500 units' },
]

/** The queue as the docs wire it: each item a card with its subject and a reply field. */
function Queue(props: Partial<ReviewQueueProps<Email>>) {
  const [items, setItems] = React.useState(emails)
  return (
    <ReviewQueue
      title="Trade fair follow-ups"
      items={items}
      itemLabel={(e) => e.to}
      renderItem={(e) => (
        <article>
          <p>{e.subject}</p>
          <Input label="Note" name="note" />
        </article>
      )}
      renderEditor={(e) => <Input label="Subject" name="subject" defaultValue={e.subject} />}
      onEdit={(e, values) => setItems((all) => all.map((x) => (x.id === e.id ? { ...x, subject: String(values?.subject) } : x)))}
      {...props}
    />
  )
}

const status = () => screen.getByRole('status')
const item = () => screen.getByRole('group', { name: /of 3$/ })
const bar = () => screen.getByRole('progressbar', { name: 'Reviewed' })
const button = (name: string) => screen.getByRole('button', { name })
/** The names in the summary's list, top to bottom. */
const listed = (list: HTMLElement) => within(list).getAllByRole('listitem').map((li) => li.querySelector('[data-slot="item-title"]')?.textContent)
/** A glyph's path, to tell the arrows apart. */
const pathOf = (glyph: React.ReactElement) => render(glyph).container.querySelector('path')?.getAttribute('d')
/** The paths of the ← → hint's keys, in the order they are in the page. */
const hintPaths = () => [...document.querySelectorAll('[data-slot="kbd-hint"] [data-slot="kbd"] path')].map((p) => p.getAttribute('d'))

afterEach(() => {
  setReducedMotion(false)
  // @ts-expect-error: put jsdom back as it was
  delete HTMLElement.prototype.animate
  // @ts-expect-error: put jsdom back as it was
  delete HTMLElement.prototype.getAnimations
})

describe('ReviewQueue', () => {
  it('shows the first item, its place and how many are reviewed', () => {
    renderWithSatin(<Queue />)
    expect(screen.getByRole('region', { name: 'Trade fair follow-ups' })).toBeTruthy()
    expect(item().getAttribute('aria-label')).toBe('Anna Kowalska, 1 of 3')
    expect(screen.getByText('1 of 3')).toBeTruthy()
    expect(bar().getAttribute('aria-valuetext')).toBe('0 of 3 reviewed')
    // ‹ › and Approve name their keys; Skip and Edit have none.
    expect(button('Previous item').getAttribute('aria-keyshortcuts')).toBe('ArrowLeft')
    expect(button('Next item').getAttribute('aria-keyshortcuts')).toBe('ArrowRight')
    expect(button('Approve').getAttribute('aria-keyshortcuts')).toBe('Enter')
    expect(button('Skip').hasAttribute('aria-keyshortcuts')).toBe(false)
    expect(button('Edit').hasAttribute('aria-keyshortcuts')).toBe(false)
    expect(document.querySelector('[data-slot="kbd-hint"]')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('moves with ← and → and reads out the new place', async () => {
    const { user } = renderWithSatin(<Queue />)
    button('Skip').focus()
    await user.keyboard('{ArrowLeft}')
    expect(item().getAttribute('aria-label')).toBe('Anna Kowalska, 1 of 3')
    await user.keyboard('{ArrowRight}')
    expect(item().getAttribute('aria-label')).toBe('Jonas Weber, 2 of 3')
    expect(status().textContent).toBe('Jonas Weber, 2 of 3')
    expect(document.activeElement).toBe(button('Skip'))
    await user.keyboard('{ArrowLeft}')
    expect(status().textContent).toBe('Anna Kowalska, 1 of 3')
    // From the item, focus goes along to the new one, which reads its own name and place.
    item().focus()
    await user.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(item())
    expect(item().getAttribute('aria-label')).toBe('Jonas Weber, 2 of 3')
    // ‹ and › do the same.
    await user.click(button('Next item'))
    expect(item().getAttribute('aria-label')).toBe('Léa Martin, 3 of 3')
  })

  it('mirrors the arrows right to left', async () => {
    const left = pathOf(<KbdArrowLeft />)
    const right = pathOf(<KbdArrowRight />)
    const { user } = renderWithSatin(<Queue style={{ direction: 'rtl' }} />)
    expect(button('Previous item').getAttribute('aria-keyshortcuts')).toBe('ArrowRight')
    expect(button('Next item').getAttribute('aria-keyshortcuts')).toBe('ArrowLeft')
    // The hint's row runs from the right, so → comes first in the page and it reads ← → on screen.
    expect(hintPaths()).toEqual([right, left])
    item().focus()
    await user.keyboard('{ArrowLeft}')
    expect(item().getAttribute('aria-label')).toBe('Jonas Weber, 2 of 3')
    await user.keyboard('{ArrowRight}')
    expect(item().getAttribute('aria-label')).toBe('Anna Kowalska, 1 of 3')
  })

  it('slides the next item in as DecisionCard’s questions do: from the end side, back from the start side, the summary too, not under reduced motion', async () => {
    const calls: { el: Element; keyframes: Keyframe[] }[] = []
    HTMLElement.prototype.animate = function animate(this: HTMLElement, keyframes: Keyframe[]) {
      calls.push({ el: this, keyframes })
      return { finished: Promise.resolve(), cancel: () => {} }
    } as unknown as HTMLElement['animate']
    HTMLElement.prototype.getAnimations = () => []
    /** Where each slide started the element it moved (jsdom has no width: just the 24px gap). */
    const starts = (el: Element) => calls.filter((c) => c.el === el && 'transform' in c.keyframes[0]).map((c) => c.keyframes[0].transform)
    const { user } = renderWithSatin(<Queue defaultDecisions={{ lea: 'skipped' }} />)
    expect(calls).toHaveLength(0)
    item().focus()
    await user.keyboard('{ArrowRight}')
    expect(starts(item())).toEqual(['translate3d(24px, 0, 0)'])
    // A copy of the old item leaves the other way, hidden from screen readers.
    const copy = calls.find((c) => c.el.hasAttribute('data-step-copy'))!
    expect(copy.el.getAttribute('aria-label')).toBe('Anna Kowalska, 1 of 3')
    expect(copy.el.getAttribute('aria-hidden')).toBe('true')
    expect(copy.keyframes.at(-1)).toMatchObject({ transform: 'translate3d(-24px, 0, 0)' })
    await user.keyboard('{ArrowLeft}')
    expect(starts(item())).toEqual(['translate3d(-24px, 0, 0)'])
    // The last decision brings the summary in from the end side; Review skipped brings the item
    // back from the start side.
    await user.keyboard('{Enter}')
    await user.keyboard('{Enter}')
    const summary = screen.getByRole('region', { name: 'All reviewed' })
    expect(starts(summary)).toEqual(['translate3d(24px, 0, 0)'])
    await user.click(within(summary).getByRole('button', { name: 'Review skipped' }))
    expect(item().getAttribute('aria-label')).toBe('Léa Martin, 3 of 3')
    expect(starts(item())).toEqual(['translate3d(-24px, 0, 0)'])

    setReducedMotion(true)
    const before = calls.length
    await user.click(button('Previous item'))
    expect(item().getAttribute('aria-label')).toBe('Jonas Weber, 2 of 3')
    expect(calls).toHaveLength(before)
  })

  it('keeps the left arrow first in the hint left to right', () => {
    const left = pathOf(<KbdArrowLeft />)
    const right = pathOf(<KbdArrowRight />)
    renderWithSatin(<Queue />)
    expect(hintPaths()).toEqual([left, right])
  })

  it('keeps the stage box from item to item, so a slide cut short carries on', async () => {
    const { user } = renderWithSatin(<Queue />)
    const box = item().parentElement
    expect(box?.getAttribute('data-slot')).toBe('review-queue-stage')
    item().focus()
    await user.keyboard('{ArrowRight}')
    expect(item().getAttribute('aria-label')).toBe('Jonas Weber, 2 of 3')
    expect(item().parentElement).toBe(box)
  })

  it('approves with Enter from the item, moving on and saying what happened', async () => {
    const onApprove = vi.fn()
    const onSkip = vi.fn()
    const { user } = renderWithSatin(<Queue onApprove={onApprove} onSkip={onSkip} />)
    item().focus()
    await user.keyboard('{Enter}')
    expect(onApprove).toHaveBeenCalledWith(emails[0])
    // Focus was on the item, so it lands on the new one, which reads its own name and place.
    expect(document.activeElement).toBe(item())
    expect(item().getAttribute('aria-label')).toBe('Jonas Weber, 2 of 3')
    expect(status().textContent).toBe('Approved')
    expect(bar().getAttribute('aria-valuetext')).toBe('1 of 3 reviewed')
    await user.click(button('Skip'))
    expect(onSkip).toHaveBeenCalledWith(emails[1])
    expect(status().textContent).toBe('Skipped. Léa Martin, 3 of 3')
  })

  it('leaves Enter to a focused button: Skip skips, Approve approves once', async () => {
    const onApprove = vi.fn()
    const onSkip = vi.fn()
    const { user } = renderWithSatin(<Queue onApprove={onApprove} onSkip={onSkip} />)
    button('Skip').focus()
    await user.keyboard('{Enter}')
    expect(onSkip).toHaveBeenCalledWith(emails[0])
    expect(onApprove).not.toHaveBeenCalled()
    expect(item().getAttribute('aria-label')).toBe('Jonas Weber, 2 of 3')
    button('Approve').focus()
    await user.keyboard('{Enter}')
    expect(onApprove).toHaveBeenCalledTimes(1)
    expect(onApprove).toHaveBeenCalledWith(emails[1])
  })

  it('approves once when Enter is held, on the item or on Approve', async () => {
    const onApprove = vi.fn()
    const { user } = renderWithSatin(<Queue onApprove={onApprove} />)
    item().focus()
    await user.keyboard('{Enter>3/}')
    expect(onApprove).toHaveBeenCalledTimes(1)
    expect(item().getAttribute('aria-label')).toBe('Jonas Weber, 2 of 3')
    button('Approve').focus()
    await user.keyboard('{Enter>3/}')
    expect(onApprove).toHaveBeenCalledTimes(2)
    expect(onApprove).toHaveBeenLastCalledWith(emails[1])
    expect(item().getAttribute('aria-label')).toBe('Léa Martin, 3 of 3')
  })

  it('leaves Shift+Enter alone', async () => {
    const onApprove = vi.fn()
    const { user } = renderWithSatin(<Queue onApprove={onApprove} />)
    item().focus()
    await user.keyboard('{Shift>}{Enter}{/Shift}')
    expect(onApprove).not.toHaveBeenCalled()
    expect(item().getAttribute('aria-label')).toBe('Anna Kowalska, 1 of 3')
  })

  it('approves with Enter only from the item or the queue, not from something focusable inside the item', async () => {
    const onApprove = vi.fn()
    const { user } = renderWithSatin(
      <Queue
        onApprove={onApprove}
        renderItem={(e) => (
          <div tabIndex={0} data-testid="card">
            {e.subject}
          </div>
        )}
      />,
    )
    screen.getByTestId('card').focus()
    await user.keyboard('{Enter}')
    expect(onApprove).not.toHaveBeenCalled()
    expect(item().getAttribute('aria-label')).toBe('Anna Kowalska, 1 of 3')
    screen.getByRole('region', { name: 'Trade fair follow-ups' }).focus()
    await user.keyboard('{Enter}')
    expect(onApprove).toHaveBeenCalledWith(emails[0])
  })

  it('leaves the keys alone in a portal opened from inside the item (a menu, a popover)', async () => {
    const onApprove = vi.fn()
    const onDecisionsChange = vi.fn()
    const { user } = renderWithSatin(
      <Queue
        onApprove={onApprove}
        onDecisionsChange={onDecisionsChange}
        renderItem={(e) => (
          <article>
            <p>{e.subject}</p>
            {createPortal(<button type="button">More</button>, document.body)}
          </article>
        )}
      />,
    )
    // In the page it sits outside the queue; React still sends its keys up through it.
    expect(screen.getByRole('region', { name: 'Trade fair follow-ups' }).contains(button('More'))).toBe(false)
    button('More').focus()
    await user.keyboard('{ArrowRight}{Enter}')
    expect(item().getAttribute('aria-label')).toBe('Anna Kowalska, 1 of 3')
    expect(onApprove).not.toHaveBeenCalled()
    expect(onDecisionsChange).not.toHaveBeenCalled()
    expect(bar().getAttribute('aria-valuetext')).toBe('0 of 3 reviewed')
  })

  it('stays on the item while the editor is open, even when the Sheet is not modal', async () => {
    const onApprove = vi.fn()
    const onSkip = vi.fn()
    const { user } = renderWithSatin(<Queue editing onApprove={onApprove} onSkip={onSkip} sheetProps={{ modal: false }} />)
    expect(screen.getByRole('dialog', { name: 'Edit' })).toBeTruthy()
    item().focus()
    await user.keyboard('{ArrowRight}{Enter}')
    await user.click(button('Next item'))
    await user.click(button('Skip'))
    await user.click(button('Approve'))
    expect(item().getAttribute('aria-label')).toBe('Anna Kowalska, 1 of 3')
    expect(onApprove).not.toHaveBeenCalled()
    expect(onSkip).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog', { name: 'Edit' })).toBeTruthy()
  })

  it('leaves the keys alone in a field', async () => {
    const onApprove = vi.fn()
    const { user } = renderWithSatin(<Queue onApprove={onApprove} />)
    await user.click(screen.getByRole('textbox', { name: 'Note' }))
    await user.keyboard('ab{ArrowRight}{ArrowLeft}{Enter}')
    expect(onApprove).not.toHaveBeenCalled()
    expect(item().getAttribute('aria-label')).toBe('Anna Kowalska, 1 of 3')
    expect((screen.getByRole('textbox', { name: 'Note' }) as HTMLInputElement).value).toBe('ab')
  })

  it('ends with a summary of what was approved and skipped, filtered by a toggle, with focus on it, and takes the skipped round again', async () => {
    const { user } = renderWithSatin(<Queue />)
    item().focus()
    await user.keyboard('{Enter}')
    await user.click(button('Skip'))
    await user.click(button('Approve'))
    const summary = screen.getByRole('region', { name: 'All reviewed' })
    expect(document.activeElement).toBe(within(summary).getByText('All reviewed'))
    expect(status().textContent).toBe('All reviewed. 2 approved, 1 skipped')
    expect(bar().getAttribute('aria-valuetext')).toBe('3 of 3 reviewed')
    // One list, Approved first; the toggle over it switches to Skipped.
    expect(within(summary).getAllByRole('list')).toHaveLength(1)
    expect(within(summary).getByRole('radio', { name: 'Approved 2' }).getAttribute('aria-checked')).toBe('true')
    expect(listed(within(summary).getByRole('list', { name: 'Approved' }))).toEqual(['Anna Kowalska', 'Léa Martin'])
    await user.click(within(summary).getByRole('radio', { name: 'Skipped 1' }))
    expect(within(summary).getByRole('radio', { name: 'Skipped 1' }).getAttribute('aria-checked')).toBe('true')
    expect(listed(within(summary).getByRole('list', { name: 'Skipped' }))).toEqual(['Jonas Weber'])
    // And back with the keyboard: an arrow moves between the two (not the queue), Enter picks.
    await user.keyboard('{ArrowLeft}')
    expect(document.activeElement).toBe(within(summary).getByRole('radio', { name: 'Approved 2' }))
    await user.keyboard('{Enter}')
    expect(listed(within(summary).getByRole('list', { name: 'Approved' }))).toEqual(['Anna Kowalska', 'Léa Martin'])
    expect(screen.queryByRole('group', { name: /of 3$/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull()

    await user.click(within(summary).getByRole('button', { name: 'Review skipped' }))
    expect(item().getAttribute('aria-label')).toBe('Jonas Weber, 2 of 3')
    expect(document.activeElement).toBe(item())
    expect(bar().getAttribute('aria-valuetext')).toBe('2 of 3 reviewed')
  })

  it('shows itemMedia beside each name, hidden from screen readers, and opens on Skipped when nothing was approved', async () => {
    const { user } = renderWithSatin(<Queue itemMedia={(e) => <span data-testid="avatar">{e.to.slice(0, 1)}</span>} />)
    await user.click(button('Skip'))
    await user.click(button('Skip'))
    await user.click(button('Skip'))
    const summary = screen.getByRole('region', { name: 'All reviewed' })
    expect(within(summary).getByRole('radio', { name: 'Skipped 3' }).getAttribute('aria-checked')).toBe('true')
    const list = within(summary).getByRole('list', { name: 'Skipped' })
    expect(listed(list)).toEqual(['Anna Kowalska', 'Jonas Weber', 'Léa Martin'])
    const avatars = within(list).getAllByTestId('avatar')
    expect(avatars.map((a) => a.textContent)).toEqual(['A', 'J', 'L'])
    expect(avatars.every((a) => a.closest('[aria-hidden="true"]'))).toBe(true)
    await user.click(within(summary).getByRole('radio', { name: 'Approved 0' }))
    expect(within(summary).queryByRole('list')).toBeNull()
    expect(within(summary).getByText('None')).toBeTruthy()
  })

  it('keeps an approved item done: its Badge shows and its actions stay off', async () => {
    const onApprove = vi.fn()
    const { user } = renderWithSatin(<Queue onApprove={onApprove} defaultDecisions={{ anna: 'approved' }} />)
    expect(screen.getByText('Approved')).toBeTruthy()
    expect(button('Approve').getAttribute('aria-disabled')).toBe('true')
    item().focus()
    await user.keyboard('{Enter}')
    button('Edit').focus()
    await user.keyboard('{Enter}')
    expect(onApprove).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(button('Edit'))
  })

  it('shows a Spinner while an Approve that returns a promise runs, and stays put when it fails', async () => {
    let settle: { resolve: () => void; reject: (e: Error) => void } = { resolve: () => {}, reject: () => {} }
    const onApprove = () => new Promise<void>((resolve, reject) => (settle = { resolve, reject }))
    const { user } = renderWithSatin(<Queue onApprove={onApprove} />)
    await user.click(button('Approve'))
    expect(button('Approve').getAttribute('aria-busy')).toBe('true')
    // The others wait meanwhile.
    expect(button('Skip').getAttribute('aria-disabled')).toBe('true')
    await act(async () => settle.reject(new Error('offline')))
    expect(button('Approve').hasAttribute('aria-busy')).toBe(false)
    expect(item().getAttribute('aria-label')).toBe('Anna Kowalska, 1 of 3')
    await user.click(button('Approve'))
    await act(async () => settle.resolve())
    expect(item().getAttribute('aria-label')).toBe('Jonas Weber, 2 of 3')
  })

  it('edits in a Sheet and keeps your place', async () => {
    const { user } = renderWithSatin(<Queue />)
    await user.click(button('Next item'))
    await user.click(button('Edit'))
    const sheet = screen.getByRole('dialog', { name: 'Edit' })
    const subject = within(sheet).getByRole('textbox', { name: 'Subject' })
    expect((subject as HTMLInputElement).value).toBe('The samples you asked for')
    // Keys typed in the editor stay there.
    await user.clear(subject)
    await user.type(subject, 'Samples and a jar of jam')
    await user.click(within(sheet).getByRole('button', { name: 'Save' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(item().getAttribute('aria-label')).toBe('Jonas Weber, 2 of 3')
    expect(within(item()).getByText('Samples and a jar of jam')).toBeTruthy()
    expect(document.activeElement).toBe(button('Edit'))
  })

  it('closes the editor with Escape, back on the same item', async () => {
    const { user } = renderWithSatin(<Queue />)
    item().focus()
    await user.keyboard('{ArrowRight}')
    button('Edit').focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('dialog')).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(item().getAttribute('aria-label')).toBe('Jonas Weber, 2 of 3')
    expect(document.activeElement).toBe(button('Edit'))
  })

  it('calls onEdit straight away when there is no editor of its own', async () => {
    const onEdit = vi.fn()
    const { user } = renderWithSatin(<Queue renderEditor={undefined} onEdit={onEdit} />)
    await user.click(button('Edit'))
    expect(onEdit).toHaveBeenCalledWith(emails[0])
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('takes its place and decisions from the app when controlled', async () => {
    function Controlled() {
      const [index, setIndex] = React.useState(2)
      const [decisions, setDecisions] = React.useState<ReviewQueueDecisions>({})
      return (
        <>
          <Queue index={index} onIndexChange={setIndex} decisions={decisions} onDecisionsChange={setDecisions} />
          <output data-testid="state">{`${index} ${JSON.stringify(decisions)}`}</output>
        </>
      )
    }
    const { user } = renderWithSatin(<Controlled />)
    expect(item().getAttribute('aria-label')).toBe('Léa Martin, 3 of 3')
    await user.click(button('Skip'))
    expect(screen.getByTestId('state').textContent).toBe('0 {"lea":"skipped"}')
    expect(item().getAttribute('aria-label')).toBe('Anna Kowalska, 1 of 3')
  })

  it('turns the keys and their Kbd off with shortcuts={false}', async () => {
    const onApprove = vi.fn()
    const { user } = renderWithSatin(<Queue onApprove={onApprove} shortcuts={false} />)
    item().focus()
    await user.keyboard('{ArrowRight}{Enter}')
    expect(onApprove).not.toHaveBeenCalled()
    expect(item().getAttribute('aria-label')).toBe('Anna Kowalska, 1 of 3')
    for (const name of ['Previous item', 'Next item', 'Approve']) expect(button(name).hasAttribute('aria-keyshortcuts')).toBe(false)
    expect(document.querySelector('[data-slot="kbd-hint"], [data-slot="kbd"]')).toBeNull()
  })

  it('speaks the app’s language', async () => {
    const { user } = renderWithSatin(<Queue />, {
      labels: {
        reviewApprove: 'Zatwierdź',
        skip: 'Pomiń',
        reviewNext: 'Następny',
        reviewPosition: (p, n) => `${p} z ${n}`,
        reviewItemAt: (name, p, n) => `${name}, ${p} z ${n}`,
        reviewProgress: 'Przejrzane',
        reviewSkipped: 'Pominięte',
        reviewAllDone: 'Wszystko przejrzane',
        reviewTally: (a, s) => `zatwierdzone: ${a}, pominięte: ${s}`,
      },
    })
    expect(screen.getByText('1 z 3')).toBeTruthy()
    expect(screen.getByRole('group', { name: 'Anna Kowalska, 1 z 3' })).toBeTruthy()
    expect(screen.getByRole('progressbar', { name: 'Przejrzane' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Następny' }))
    expect(status().textContent).toBe('Jonas Weber, 2 z 3')
    await user.click(screen.getByRole('button', { name: 'Pomiń' }))
    expect(status().textContent).toBe('Pominięte. Léa Martin, 3 z 3')
    await user.click(screen.getByRole('button', { name: 'Zatwierdź' }))
    await user.click(screen.getByRole('button', { name: 'Zatwierdź' }))
    expect(screen.getByRole('region', { name: 'Wszystko przejrzane' })).toBeTruthy()
    expect(screen.getByText('zatwierdzone: 2, pominięte: 1')).toBeTruthy()
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s while reviewing, editing and done', async (theme) => {
    const { user } = renderWithSatin(<Queue />, { theme })
    await expectNoAxeViolations()
    await user.click(button('Edit'))
    await expectNoAxeViolations()
    await user.keyboard('{Escape}')
    await user.click(button('Approve'))
    await user.click(button('Skip'))
    await user.click(button('Approve'))
    expect(screen.getByRole('region', { name: 'All reviewed' })).toBeTruthy()
    await expectNoAxeViolations()
  })
})
