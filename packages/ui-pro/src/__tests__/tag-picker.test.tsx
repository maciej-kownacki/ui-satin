import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { TagPicker, type Tag } from '../components/tag-picker'

const bug: Tag = { id: 'bug', name: 'Bug', tone: 'red', description: 'Something isn’t working' }
const feature: Tag = { id: 'feature', name: 'Feature', tone: 'brand', description: 'New behaviour' }
const design: Tag = { id: 'design', name: 'Design', tone: 'fuchsia' }
const docs: Tag = { id: 'docs', name: 'Docs', tone: 'sky', description: 'Guides and reference' }
const cafe: Tag = { id: 'cafe', name: 'Café menu', description: 'The ordering screen' }
const legacy: Tag = { id: 'legacy', name: 'Legacy', description: 'Retired, use Tech debt', disabled: true }
const TAGS = [bug, cafe, design, docs, feature, legacy]

const field = () => screen.getByRole('button', { name: /Labels/ })

/**
 * What a screen reader hears for an option. In a browser the badge and the description are
 * separate flex items, so a space follows the hidden comma; jsdom has no layout and leaves it out.
 */
const spoken = (name: string) => name.replace(/,(?=\S)/g, ', ')
const optionNames = () => {
  const names: string[] = []
  screen.queryAllByRole('option', { name: (name) => (names.push(spoken(name)), true) })
  return names
}
const named = (text: string) => (name: string) => spoken(name) === text

/** A promise the test settles by hand. */
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('TagPicker', () => {
  it('lists Recent first, then every other tag once, each a badge in its tone read with its description', async () => {
    const { user } = renderWithSatin(<TagPicker label="Labels" multiple tags={TAGS} recent={[bug]} />)
    await user.click(field())
    const recent = screen.getByRole('group', { name: 'Recent' })
    const row = within(recent).getByRole('option', { name: named('Bug, Something isn’t working') })
    const badge = row.querySelector('[data-slot="badge"]')!
    expect(badge.textContent).toBe('Bug')
    expect(badge.getAttribute('data-tone')).toBe('red')
    const rest = screen.getByRole('group', { name: 'Tags' })
    expect(within(rest).queryByRole('option', { name: /Bug/ })).toBeNull()
    // No tone: neutral. No description: the name alone.
    const plain = within(rest).getByRole('option', { name: named('Café menu, The ordering screen') })
    expect(plain.querySelector('[data-slot="badge"]')!.getAttribute('data-tone')).toBe('neutral')
    expect(within(rest).getByRole('option', { name: 'Design' })).toBeTruthy()
  })

  it('opens with Enter, picks with the arrows and Enter, and shows each pick as a removable badge', async () => {
    const onValueChange = vi.fn()
    const { user } = renderWithSatin(<TagPicker label="Labels" multiple tags={TAGS} recent={[bug]} onValueChange={onValueChange} />)
    await user.tab()
    expect(document.activeElement).toBe(field())
    await user.keyboard('{Enter}')
    expect(document.activeElement).toBe(screen.getByRole('combobox'))
    // Bug (Recent), then Café menu, the first of the rest.
    await user.keyboard('{Enter}{ArrowDown}{Enter}')
    expect(onValueChange).toHaveBeenLastCalledWith([bug, cafe])
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(document.activeElement).toBe(field())
    const remove = screen.getByRole('button', { name: 'Remove Bug' })
    expect(remove.closest('[data-slot="badge"]')!.getAttribute('data-tone')).toBe('red')
    expect(screen.getByRole('button', { name: 'Remove Café menu' })).toBeTruthy()
  })

  it('picks and unpicks with the pointer', async () => {
    const onValueChange = vi.fn()
    const { user } = renderWithSatin(<TagPicker label="Labels" multiple tags={TAGS} onValueChange={onValueChange} />)
    await user.click(field())
    await user.click(screen.getByRole('option', { name: /^Docs/ }))
    expect(onValueChange).toHaveBeenLastCalledWith([docs])
    expect(screen.getByRole('option', { name: /^Docs/ }).getAttribute('aria-selected')).toBe('true')
    await user.click(screen.getByRole('option', { name: /^Docs/ }))
    expect(onValueChange).toHaveBeenLastCalledWith([])
  })

  it('filters by name and description, ignoring accents, and drops Recent while typing', async () => {
    const { user } = renderWithSatin(<TagPicker label="Labels" tags={TAGS} recent={[bug]} />)
    await user.click(field())
    await user.keyboard('cafe')
    expect(screen.queryByRole('group', { name: 'Recent' })).toBeNull()
    expect(optionNames()).toEqual(['Café menu, The ordering screen'])
    await user.clear(screen.getByRole('combobox'))
    await user.keyboard('working')
    expect(optionNames()).toEqual(['Bug, Something isn’t working'])
  })

  it('lists a disabled tag but does not pick it', async () => {
    const onValueChange = vi.fn()
    const { user } = renderWithSatin(<TagPicker label="Labels" tags={TAGS} onValueChange={onValueChange} />)
    await user.click(field())
    const option = screen.getByRole('option', { name: /Legacy/ })
    expect(option.getAttribute('aria-disabled')).toBe('true')
    await user.click(option)
    await user.keyboard('legacy{Enter}')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('lists titled groups', async () => {
    const { user } = renderWithSatin(
      <TagPicker
        label="Labels"
        groups={[
          { label: 'Type', tags: [bug, feature] },
          { label: 'Area', tags: [design] },
        ]}
      />,
    )
    await user.click(field())
    expect(within(screen.getByRole('group', { name: 'Type' })).getAllByRole('option')).toHaveLength(2)
    expect(within(screen.getByRole('group', { name: 'Area' })).getAllByRole('option')).toHaveLength(1)
  })

  it('one pick fills the field with its badge and closes the list', async () => {
    const { user } = renderWithSatin(<TagPicker label="Labels" tags={TAGS} />)
    await user.click(field())
    await user.click(screen.getByRole('option', { name: /^Feature/ }))
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(field().textContent).toBe('Feature')
    const badge = document.querySelector('[data-slot="combobox-field"] [data-slot="badge"]')!
    expect(badge.textContent).toBe('Feature')
    expect(badge.getAttribute('data-tone')).toBe('brand')
  })

  it('searches after the debounce, says "Searching…" meanwhile, spins only when late, and drops a stale answer', async () => {
    const answers: Record<string, ReturnType<typeof deferred<Tag[]>>> = {}
    const signals: Record<string, AbortSignal> = {}
    const search = vi.fn((query: string, { signal }: { signal: AbortSignal }) => {
      signals[query] = signal
      answers[query] = deferred<Tag[]>()
      return answers[query].promise
    })
    const { user } = renderWithSatin(<TagPicker label="Labels" multiple search={search} searchDelay={40} />)
    await user.click(field())
    await waitFor(() => expect(search).toHaveBeenCalledWith('', expect.anything()))
    expect(screen.getByText('Searching…')).toBeTruthy()
    expect(screen.getByRole('listbox').getAttribute('aria-busy')).toBeNull()
    await waitFor(() => expect(screen.getByRole('listbox').getAttribute('aria-busy')).toBe('true'))
    await act(async () => answers[''].resolve([bug, design]))
    expect(optionNames()).toEqual(['Bug, Something isn’t working', 'Design'])
    expect(screen.getByRole('listbox').getAttribute('aria-busy')).toBeNull()

    // Two quick keys make one request. Neither old result matches 'fe': "Searching…", not "No tags".
    await user.keyboard('fe')
    expect(screen.getByText('Searching…')).toBeTruthy()
    expect(screen.queryByText(/No tags match/)).toBeNull()
    await waitFor(() => expect(search).toHaveBeenCalledWith('fe', expect.anything()))
    expect(search.mock.calls.map(([q]) => q)).toEqual(['', 'fe'])

    // A newer query aborts 'fe'; its late answer is dropped.
    await user.keyboard('a')
    await waitFor(() => expect(search).toHaveBeenCalledWith('fea', expect.anything()))
    expect(signals.fe.aborted).toBe(true)
    await act(async () => answers.fea.resolve([feature]))
    await act(async () => answers.fe.resolve([bug]))
    expect(optionNames()).toEqual(['Feature, New behaviour'])

    // A pick keeps its badge when the results move on.
    await user.keyboard('{Enter}')
    await user.keyboard('{Backspace}{Backspace}{Backspace}x')
    await waitFor(() => expect(search).toHaveBeenCalledWith('x', expect.anything()))
    await act(async () => answers.x.resolve([]))
    expect(screen.getByText('No tags match “x”')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Remove Feature' })).toBeTruthy()
  })

  it('keeps the last results on screen, narrowed by the new query at once, until the search answers', async () => {
    const answers: Record<string, ReturnType<typeof deferred<Tag[]>>> = {}
    const search = vi.fn((query: string) => (answers[query] = deferred<Tag[]>()).promise)
    const { user } = renderWithSatin(<TagPicker label="Labels" search={search} searchDelay={40} />)
    await user.click(field())
    await waitFor(() => expect(search).toHaveBeenCalledWith('', expect.anything()))
    await act(async () => answers[''].resolve([bug, design, docs]))
    await user.keyboard('desi')
    expect(search).not.toHaveBeenCalledWith('desi', expect.anything())
    expect(optionNames()).toEqual(['Design'])
    await waitFor(() => expect(search).toHaveBeenCalledWith('desi', expect.anything()))
    await act(async () => answers.desi.resolve([design, legacy]))
    expect(optionNames()).toEqual(['Design', 'Legacy, Retired, use Tech debt'])
  })

  it('says so when the search fails', async () => {
    const { user } = renderWithSatin(<TagPicker label="Labels" search={() => Promise.reject(new Error('offline'))} />)
    await user.click(field())
    expect(await screen.findByText('Couldn’t search. Type again to retry.')).toBeTruthy()
  })

  it('folds badges after maxChips into +N, which shows them all and moves focus to the first it showed', async () => {
    const { user } = renderWithSatin(<TagPicker label="Labels" multiple tags={TAGS} defaultValue={[bug, feature, design, docs]} maxChips={2} />)
    expect(screen.getAllByRole('button', { name: /^Remove/ })).toHaveLength(2)
    const more = screen.getByRole('button', { name: 'Show 2 more' })
    expect(more.textContent).toBe('+2')
    await user.click(more)
    expect(screen.getAllByRole('button', { name: /^Remove/ })).toHaveLength(4)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Remove Design' }))
  })

  it('moves focus to the remove button of the badge that takes a removed one’s place, then to the field', async () => {
    const { user } = renderWithSatin(<TagPicker label="Labels" multiple tags={TAGS} defaultValue={[bug, docs]} />)
    await user.click(screen.getByRole('button', { name: 'Remove Bug' }))
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Remove Docs' }))
    await user.keyboard('{Enter}')
    expect(document.activeElement).toBe(field())
    expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull()
  })

  it('dims the badges and disables their buttons when the field is disabled', () => {
    renderWithSatin(<TagPicker label="Labels" multiple disabled tags={TAGS} defaultValue={[bug]} />)
    const remove = screen.getByRole('button', { name: 'Remove Bug' }) as HTMLButtonElement
    expect(remove.disabled).toBe(true)
    expect(remove.closest('[data-slot="badge"]')!.hasAttribute('data-disabled')).toBe(true)
  })

  it('creates a tag with onCreate and picks it, handing the Tag itself to onValueChange', async () => {
    const onValueChange = vi.fn()
    const onCreate = vi.fn((name: string): Tag => ({ id: `new-${name}`, name }))
    const { user } = renderWithSatin(<TagPicker label="Labels" multiple tags={TAGS} onCreate={onCreate} onValueChange={onValueChange} />)
    await user.click(field())
    await user.keyboard('Onboarding')
    const row = screen.getByRole('option', { name: 'Create tag “Onboarding”' })
    await user.click(row)
    expect(onCreate).toHaveBeenCalledWith('Onboarding')
    expect(onValueChange).toHaveBeenLastCalledWith([{ id: 'new-Onboarding', name: 'Onboarding' }])
    expect(screen.getByRole('button', { name: 'Remove Onboarding' })).toBeTruthy()
    // An exact name offers no create row.
    await user.keyboard('bug')
    expect(screen.queryByRole('option', { name: /^Create tag/ })).toBeNull()
  })

  it('narrows a created tag the app has not added by the query, like the others', async () => {
    const { user } = renderWithSatin(<TagPicker label="Labels" multiple tags={TAGS} onCreate={(name) => ({ id: `new-${name}`, name })} />)
    await user.click(field())
    await user.keyboard('Onboarding')
    await user.click(screen.getByRole('option', { name: 'Create tag “Onboarding”' }))
    await user.keyboard('bug')
    expect(screen.queryByRole('option', { name: /Onboarding/ })).toBeNull()
    expect(screen.getByRole('option', { name: /^Bug/ })).toBeTruthy()
  })

  it('spins on the create row while an async onCreate runs, then picks the tag', async () => {
    const made = deferred<Tag>()
    const onValueChange = vi.fn()
    const { user } = renderWithSatin(<TagPicker label="Labels" tags={TAGS} onCreate={() => made.promise} onValueChange={onValueChange} />)
    await user.click(field())
    await user.keyboard('Billing{Enter}')
    const row = screen.getByRole('option', { name: /Create tag “Billing”/ })
    expect(row.getAttribute('aria-busy')).toBe('true')
    expect(row.getAttribute('data-state')).toBe('creating')
    const billing: Tag = { id: 'billing', name: 'Billing', tone: 'neutral' }
    await act(async () => made.resolve(billing))
    expect(onValueChange).toHaveBeenLastCalledWith([billing])
    // One pick closes the list and fills the field with the new badge.
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(field().textContent).toBe('Billing')
  })

  it('says so when onCreate rejects, and keeps the row to try again', async () => {
    const onValueChange = vi.fn()
    const { user } = renderWithSatin(
      <TagPicker label="Labels" multiple tags={TAGS} onCreate={() => Promise.reject(new Error('taken'))} onValueChange={onValueChange} />,
    )
    await user.click(field())
    await user.keyboard('Billing{Enter}')
    await waitFor(() => expect(screen.getByRole('option', { name: /Create tag “Billing”/ }).getAttribute('data-state')).toBe('failed'))
    expect(screen.getByRole('status').textContent).toBe('Couldn’t create it. Try again.')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('offers no create row without onCreate', async () => {
    const { user } = renderWithSatin(<TagPicker label="Labels" tags={TAGS} />)
    await user.click(field())
    await user.keyboard('Billing')
    expect(screen.queryByRole('option')).toBeNull()
    expect(screen.getByText('No tags match “Billing”')).toBeTruthy()
  })

  it('speaks the words it is given', async () => {
    const { user } = renderWithSatin(<TagPicker label="Labels" multiple tags={TAGS} recent={[bug]} onCreate={(name) => ({ id: name, name })} />, {
      labels: {
        recentTags: 'Ostatnie',
        allTags: 'Etykiety',
        addTags: 'Dodaj etykiety',
        searchTags: 'Szukaj etykiet…',
        createTag: (name) => `Utwórz etykietę „${name}”`,
      },
    })
    expect(field().textContent).toBe('Dodaj etykiety')
    await user.click(field())
    expect(screen.getByRole('group', { name: 'Ostatnie' })).toBeTruthy()
    expect(screen.getByRole('group', { name: 'Etykiety' })).toBeTruthy()
    expect(screen.getByRole('combobox', { name: 'Szukaj etykiet…' })).toBeTruthy()
    await user.keyboard('zz')
    expect(screen.getByRole('option', { name: 'Utwórz etykietę „zz”' })).toBeTruthy()
  })

  it.each(['light', 'dark'] as const)('has no axe violations, closed with badges and open with groups, in %s', async (theme) => {
    const { user } = renderWithSatin(
      <TagPicker label="Labels" multiple tags={TAGS} recent={[bug]} defaultValue={[feature, design, docs]} maxChips={2} onCreate={(name) => ({ id: name, name })} />,
      { theme },
    )
    await expectNoAxeViolations()
    await user.click(field())
    await expectNoAxeViolations()
    // Nothing matches: only the create row.
    await user.keyboard('zz')
    await expectNoAxeViolations()
  })

  it('has no axe violations with nothing to show', async () => {
    const { user } = renderWithSatin(<TagPicker label="Labels" tags={TAGS} />)
    await user.click(field())
    await user.keyboard('zz')
    await expectNoAxeViolations()
  })
})
