import { describe, expect, it } from 'vitest'
import { act, screen, within } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { Avatar, AvatarGroup, type AvatarProps } from '../components/avatar'

const people = [
  { initials: 'RC', name: 'Rosa Castillo' },
  { initials: 'MK', name: 'Maciej Kownacki' },
  { initials: 'AN', name: 'Anna Nowak' },
  { initials: 'JD', name: 'Jonas Dahl' },
  { initials: 'EW', name: 'Emma Wright' },
  { initials: 'TS', name: 'Tomás Silva' },
]

/** An app's own avatar component around Satin's. */
const Person = (props: AvatarProps) => <Avatar tone="sky" {...props} />

const group = (count: number, extra: { max?: number; stack?: boolean } = {}) => (
  <AvatarGroup aria-label="Assignees" {...extra}>
    {people.slice(0, count).map((p) => (
      <Avatar key={p.initials} {...p} />
    ))}
  </AvatarGroup>
)

/** The shared name tooltip: a point in the body that the bubble hangs off. */
const tooltip = () => document.body.querySelector<HTMLElement>(':scope > [data-side][aria-hidden]')

describe('AvatarGroup', () => {
  it('shows every avatar without max', () => {
    renderWithSatin(group(6))
    expect(screen.getAllByRole('img')).toHaveLength(6)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('shows max avatars and a "+N" button for the rest', () => {
    renderWithSatin(group(6, { max: 3 }))
    expect(screen.getAllByRole('img').map((el) => el.getAttribute('aria-label'))).toEqual(['Rosa Castillo', 'Maciej Kownacki', 'Anna Nowak'])
    const more = screen.getByRole('button', { name: '+3 more people' })
    expect(more.textContent).toBe('+3')
    // Left to right in any direction, so right-to-left still reads "+3".
    expect(within(more).getByText('+3').getAttribute('dir')).toBe('ltr')
  })

  it('gives the "+N" button a hover fill, on its masked fill in a stack', () => {
    const { unmount } = renderWithSatin(group(6, { max: 3 }))
    expect(screen.getByRole('button').className).toContain('satin-hover:bg-tone-border')
    unmount()
    renderWithSatin(group(6, { max: 3, stack: true }))
    const more = screen.getByRole('button')
    expect(more.className).not.toContain('satin-hover:')
    expect((more.firstElementChild as HTMLElement).className).toContain('satin-hover:bg-tone-border')
  })

  it('counts avatars inside fragments', () => {
    const [a, b, c, d] = people
    renderWithSatin(
      <AvatarGroup max={2}>
        <>
          <Avatar {...a} />
          <Avatar {...b} />
        </>
        <Avatar {...c} />
        <>
          <Avatar {...d} />
        </>
      </AvatarGroup>,
    )
    expect(screen.getAllByRole('img').map((el) => el.getAttribute('aria-label'))).toEqual(['Rosa Castillo', 'Maciej Kownacki'])
    expect(screen.getByRole('button', { name: '+2 more people' })).toBeTruthy()
  })

  it('sizes the "+N" button as the first avatar renders, wrapped ones too', () => {
    const Small = (props: AvatarProps) => <Avatar size={24} shape="rounded" {...props} />
    renderWithSatin(
      <AvatarGroup max={2} stack>
        {people.map((p) => (
          <Small key={p.initials} {...p} />
        ))}
      </AvatarGroup>,
    )
    const more = screen.getByRole('button', { name: '+4 more people' })
    expect(more.className).toContain('size-6')
    expect(more.className).toContain('rounded-sm')
    expect(more.style.marginInlineStart).toBe('-6px')
  })

  it('hides the name tooltip at once when the list opens', async () => {
    const { user } = renderWithSatin(group(6, { max: 3 }))
    await user.hover(screen.getAllByRole('img')[2])
    await act(() => new Promise((r) => setTimeout(r, 450)))
    expect(tooltip()?.textContent).toBe('Anna Nowak')
    await user.click(screen.getByRole('button', { name: '+3 more people' }))
    expect(tooltip()).toBeNull()
    expect(await screen.findByRole('dialog')).toBeTruthy()
  })

  it.each([
    ['ltr', 120],
    ['rtl', 112],
  ] as const)('centres the tooltip on the part of a covered avatar that shows, %s', async (dir, x) => {
    renderWithSatin(
      <AvatarGroup stack>
        <Avatar {...people[0]} style={{ direction: dir }} />
        <Avatar {...people[1]} style={{ direction: dir }} />
      </AvatarGroup>,
    )
    const covered = screen.getAllByRole('img')[1]
    covered.getBoundingClientRect = () => ({ left: 100, top: 200, right: 132, bottom: 232, width: 32, height: 32, x: 100, y: 200, toJSON() {} })
    // Focus shows it at once. 32px with an 8px overlap: 24px show, past the avatar on top.
    act(() => covered.focus())
    const point = tooltip()?.closest<HTMLElement>('[data-side]')
    expect(point?.style.transform).toBe(`translate(${x}px, ${200 - 8}px)`)
  })

  it('shows the one left over instead of "+1"', () => {
    renderWithSatin(group(4, { max: 3 }))
    expect(screen.getAllByRole('img')).toHaveLength(4)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('lists the hidden people in a popover, wrapped avatars too', async () => {
    const { user } = renderWithSatin(
      <AvatarGroup max={2}>
        <Avatar initials="RC" name="Rosa Castillo" />
        <Avatar initials="MK" name="Maciej Kownacki" />
        <Avatar initials="AN" name="Anna Nowak" />
        <Person initials="JD" name="Jonas Dahl" />
        <Avatar initials="XY" />
      </AvatarGroup>,
    )
    await user.click(screen.getByRole('button', { name: '+3 more people' }))
    const dialog = await screen.findByRole('dialog', { name: '3 more people' })
    const rows = within(dialog).getAllByRole('listitem')
    expect(rows.map((r) => r.textContent)).toEqual(['ANAnna Nowak', 'JDJonas Dahl', 'XYXY'])
    // The faces are hidden there: the name says who.
    expect(within(dialog).queryAllByRole('img')).toHaveLength(0)
    expect(rows[1].querySelector('[data-slot="avatar"]')?.getAttribute('data-tone')).toBe('sky')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '+3 more people' }))
  })

  it('takes focus in order: the avatars, then the button', async () => {
    const { user } = renderWithSatin(group(6, { max: 2, stack: true }))
    await user.tab()
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Rosa Castillo')
    await user.tab()
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Maciej Kownacki')
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '+4 more people' }))
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('dialog', { name: '4 more people' })).toBeTruthy()
  })

  it('stacks: the first on top, the rest overlapped and cut out', () => {
    renderWithSatin(group(6, { max: 3, stack: true }))
    const [first, second] = screen.getAllByRole('img')
    const more = screen.getByRole('button')
    expect(Number(first.style.zIndex)).toBeGreaterThan(Number(second.style.zIndex))
    expect(first.style.marginInlineStart).toBe('')
    expect(second.style.marginInlineStart).toBe('-8px')
    // The mask sits on an inner fill, so it can't cut the focus ring on the avatar itself.
    expect(second.style.getPropertyValue('mask')).toBe('')
    expect((second.firstElementChild as HTMLElement).style.getPropertyValue('mask')).toContain('radial-gradient')
    expect((more.firstElementChild as HTMLElement).style.getPropertyValue('mask')).toContain('radial-gradient')
  })

  it('cuts a rounded stack with a rounded hole', () => {
    renderWithSatin(
      <AvatarGroup stack>
        <Avatar initials="RC" name="Rosa Castillo" shape="rounded" size={40} />
        <Avatar initials="MK" name="Maciej Kownacki" shape="rounded" size={40} />
      </AvatarGroup>,
    )
    const mask = (screen.getAllByRole('img')[1].firstElementChild as HTMLElement).style.getPropertyValue('mask')
    expect(mask).toContain('linear-gradient')
    expect(mask.match(/radial-gradient/g)).toHaveLength(2)
  })

  it('keeps an unstacked row as it was', () => {
    renderWithSatin(group(3))
    const [, second] = screen.getAllByRole('img')
    expect(second.getAttribute('style')).toBeNull()
  })

  it('says its words through labels', () => {
    renderWithSatin(group(6, { max: 3 }), { labels: { plusMorePeople: (n) => `Pokaż jeszcze ${n} osoby` } })
    expect(screen.getByRole('button', { name: 'Pokaż jeszcze 3 osoby' })).toBeTruthy()
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s, popover open', async (theme) => {
    const { user } = renderWithSatin(group(6, { max: 3, stack: true }), { theme })
    await expectNoAxeViolations()
    await user.click(screen.getByRole('button', { name: '+3 more people' }))
    await screen.findByRole('dialog')
    await expectNoAxeViolations()
  })
})
