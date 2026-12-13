import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { Dialog } from '@uisatin/ui/dialog'
import { PeoplePicker, emailPerson, initialsOf, isEmailPerson, parseEmails, type Person } from '../components/people-picker'

const marta: Person = { id: 'marta', name: 'Marta Nowak', role: 'Hiring manager' }
const jon: Person = { id: 'jon', name: 'Jon Park', role: 'Staff engineer' }
const ada: Person = { id: 'ada', name: 'Ada Novak', role: 'Design lead' }
const ola: Person = { id: 'ola', name: 'Ola Wiśniewska', role: 'Recruiter, on leave', disabled: true }
const leo: Person = { id: 'leo', name: 'Leo Kim', email: 'leo@example.com' }
const PEOPLE = [ada, jon, leo, marta, ola]

const field = () => screen.getByRole('button', { name: /Interviewers/ })

/**
 * What a screen reader hears for an option. In a browser the name and the role are separate flex
 * items, so a space follows the hidden comma; jsdom has no layout and leaves it out. Put it back.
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

describe('PeoplePicker', () => {
  it('lists Recent first, then everyone else once, each read with their role', async () => {
    const { user } = renderWithSatin(<PeoplePicker label="Interviewers" multiple people={PEOPLE} recent={[marta]} />)
    await user.click(field())
    const recent = screen.getByRole('group', { name: 'Recent' })
    expect(within(recent).getByRole('option', { name: named('Marta Nowak, Hiring manager') })).toBeTruthy()
    const everyone = screen.getByRole('group', { name: 'People' })
    expect(within(everyone).queryByRole('option', { name: /Marta/ })).toBeNull()
    // No role: the email takes its place.
    expect(within(everyone).getByRole('option', { name: named('Leo Kim, leo@example.com') })).toBeTruthy()
  })

  it('opens with Enter, picks with the arrows and Enter, and shows each pick as a chip', async () => {
    const onValueChange = vi.fn()
    const { user } = renderWithSatin(<PeoplePicker label="Interviewers" multiple people={PEOPLE} recent={[marta]} onValueChange={onValueChange} />)
    await user.tab()
    expect(document.activeElement).toBe(field())
    await user.keyboard('{Enter}')
    expect(document.activeElement).toBe(screen.getByRole('combobox'))
    // Marta (Recent), then Ada, the first of everyone else.
    await user.keyboard('{Enter}{ArrowDown}{Enter}')
    expect(onValueChange).toHaveBeenLastCalledWith([marta, ada])
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(document.activeElement).toBe(field())
    expect(screen.getByRole('button', { name: 'Remove Marta Nowak' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Remove Ada Novak' })).toBeTruthy()
  })

  it('filters by name, role and email, ignoring accents, and drops Recent while typing', async () => {
    const { user } = renderWithSatin(<PeoplePicker label="Interviewers" people={PEOPLE} recent={[marta]} />)
    await user.click(field())
    await user.keyboard('wisn')
    expect(screen.queryByRole('group', { name: 'Recent' })).toBeNull()
    expect(optionNames()).toEqual(['Ola Wiśniewska, Recruiter, on leave'])
    await user.clear(screen.getByRole('combobox'))
    await user.keyboard('engineer')
    expect(optionNames()).toEqual(['Jon Park, Staff engineer'])
    await user.clear(screen.getByRole('combobox'))
    await user.keyboard('example.com')
    expect(optionNames()).toEqual(['Leo Kim, leo@example.com'])
  })

  it('lists a disabled person but does not pick them', async () => {
    const onValueChange = vi.fn()
    const { user } = renderWithSatin(<PeoplePicker label="Interviewers" people={PEOPLE} onValueChange={onValueChange} />)
    await user.click(field())
    const option = screen.getByRole('option', { name: /Ola Wiśniewska/ })
    expect(option.getAttribute('aria-disabled')).toBe('true')
    await user.click(option)
    await user.keyboard('ola{Enter}')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('lists titled groups', async () => {
    const { user } = renderWithSatin(
      <PeoplePicker
        label="Interviewers"
        groups={[
          { label: 'Design', people: [ada, marta] },
          { label: 'Engineering', people: [jon] },
        ]}
      />,
    )
    await user.click(field())
    expect(within(screen.getByRole('group', { name: 'Design' })).getAllByRole('option')).toHaveLength(2)
    expect(within(screen.getByRole('group', { name: 'Engineering' })).getAllByRole('option')).toHaveLength(1)
  })

  it('one pick fills the field with the name and closes the list', async () => {
    const { user } = renderWithSatin(<PeoplePicker label="Interviewers" people={PEOPLE} />)
    await user.click(field())
    await user.click(screen.getByRole('option', { name: /Jon Park/ }))
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(field().textContent).toBe('Jon Park')
  })

  it('searches after the debounce, says "Searching…" meanwhile, spins only when late, and drops a stale answer', async () => {
    const answers: Record<string, ReturnType<typeof deferred<Person[]>>> = {}
    const signals: Record<string, AbortSignal> = {}
    const search = vi.fn((query: string, { signal }: { signal: AbortSignal }) => {
      signals[query] = signal
      answers[query] = deferred<Person[]>()
      return answers[query].promise
    })
    const { user } = renderWithSatin(<PeoplePicker label="Interviewers" multiple search={search} searchDelay={40} />)
    await user.click(field())
    // Opening searches at once, with an empty query; nothing is listed yet, so it says so.
    await waitFor(() => expect(search).toHaveBeenCalledWith('', expect.anything()))
    expect(screen.getByText('Searching…')).toBeTruthy()
    // No Spinner for a quick answer; one that is late (300 ms) gets it.
    expect(screen.getByRole('listbox').getAttribute('aria-busy')).toBeNull()
    await waitFor(() => expect(screen.getByRole('listbox').getAttribute('aria-busy')).toBe('true'))
    await act(async () => answers[''].resolve([ada, jon]))
    expect(optionNames()).toEqual(['Ada Novak, Design lead', 'Jon Park, Staff engineer'])
    expect(screen.getByRole('listbox').getAttribute('aria-busy')).toBeNull()

    // Two quick keys make one request. Neither old result matches 'ma': "Searching…", not "No one".
    await user.keyboard('ma')
    expect(screen.getByText('Searching…')).toBeTruthy()
    expect(screen.queryByText(/No one matches/)).toBeNull()
    await waitFor(() => expect(search).toHaveBeenCalledWith('ma', expect.anything()))
    expect(search.mock.calls.map(([q]) => q)).toEqual(['', 'ma'])

    // A newer query aborts 'ma'; its late answer is dropped.
    await user.keyboard('r')
    await waitFor(() => expect(search).toHaveBeenCalledWith('mar', expect.anything()))
    expect(signals.ma.aborted).toBe(true)
    await act(async () => answers.mar.resolve([marta]))
    await act(async () => answers.ma.resolve([ada]))
    expect(optionNames()).toEqual(['Marta Nowak, Hiring manager'])

    // A pick keeps its chip when the results move on.
    await user.keyboard('{Enter}')
    await user.keyboard('{Backspace}{Backspace}{Backspace}x')
    await waitFor(() => expect(search).toHaveBeenCalledWith('x', expect.anything()))
    await act(async () => answers.x.resolve([]))
    expect(screen.getByText('No one matches “x”')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Remove Marta Nowak' })).toBeTruthy()
  })

  it('keeps the last results on screen, narrowed by the new query at once, until the search answers', async () => {
    const answers: Record<string, ReturnType<typeof deferred<Person[]>>> = {}
    const search = vi.fn((query: string) => (answers[query] = deferred<Person[]>()).promise)
    const { user } = renderWithSatin(<PeoplePicker label="Interviewers" search={search} searchDelay={40} />)
    await user.click(field())
    await waitFor(() => expect(search).toHaveBeenCalledWith('', expect.anything()))
    await act(async () => answers[''].resolve([ada, jon, marta]))
    await user.keyboard('nov')
    // Before the debounce is out, the list already shows who matches.
    expect(search).not.toHaveBeenCalledWith('nov', expect.anything())
    expect(optionNames()).toEqual(['Ada Novak, Design lead'])
    // The app's answer replaces it, whatever it holds.
    await waitFor(() => expect(search).toHaveBeenCalledWith('nov', expect.anything()))
    await act(async () => answers.nov.resolve([ada, marta]))
    expect(optionNames()).toEqual(['Ada Novak, Design lead', 'Marta Nowak, Hiring manager'])
  })

  it('says so when the search fails', async () => {
    const { user } = renderWithSatin(<PeoplePicker label="Interviewers" search={() => Promise.reject(new Error('offline'))} />)
    await user.click(field())
    expect(await screen.findByText('Couldn’t search. Type again to retry.')).toBeTruthy()
  })

  it('folds chips after maxChips into +N, which shows them all and moves focus to the first it showed', async () => {
    const { user } = renderWithSatin(<PeoplePicker label="Interviewers" multiple people={PEOPLE} defaultValue={[marta, jon, ada, leo]} maxChips={2} />)
    expect(screen.getAllByRole('button', { name: /^Remove/ })).toHaveLength(2)
    const more = screen.getByRole('button', { name: 'Show 2 more' })
    expect(more.textContent).toBe('+2')
    await user.click(more)
    expect(screen.getAllByRole('button', { name: /^Remove/ })).toHaveLength(4)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Remove Ada Novak' }))
  })

  it('moves focus to the chip that takes a removed one’s place, then to the field', async () => {
    const { user } = renderWithSatin(<PeoplePicker label="Interviewers" multiple people={PEOPLE} defaultValue={[marta, jon]} />)
    await user.click(screen.getByRole('button', { name: 'Remove Marta Nowak' }))
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Remove Jon Park' }))
    await user.keyboard('{Enter}')
    expect(document.activeElement).toBe(field())
    expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull()
  })

  it('speaks the words it is given', async () => {
    const { user } = renderWithSatin(<PeoplePicker label="Interviewers" multiple people={PEOPLE} recent={[marta]} />, {
      labels: {
        recentPeople: 'Ostatnie',
        allPeople: 'Wszyscy',
        addPeople: 'Dodaj osoby',
        searchPeople: 'Szukaj osób…',
        noPeopleFound: (q) => `Nikt nie pasuje do „${q}”`,
      },
    })
    expect(field().textContent).toBe('Dodaj osoby')
    await user.click(field())
    expect(screen.getByRole('group', { name: 'Ostatnie' })).toBeTruthy()
    expect(screen.getByRole('group', { name: 'Wszyscy' })).toBeTruthy()
    expect(screen.getByRole('combobox', { name: 'Szukaj osób…' })).toBeTruthy()
    await user.keyboard('zz')
    expect(screen.getByText('Nikt nie pasuje do „zz”')).toBeTruthy()
  })

  it('adds a typed email address as a person from the Add row, and picks the listed person for their own address', async () => {
    const onValueChange = vi.fn()
    const { user } = renderWithSatin(<PeoplePicker label="Interviewers" multiple allowEmails people={PEOPLE} onValueChange={onValueChange} />)
    await user.click(field())
    // No @: an ordinary search, no Add row.
    await user.keyboard('mar')
    expect(screen.queryByRole('option', { name: /^Add/ })).toBeNull()
    await user.clear(screen.getByRole('combobox'))
    await user.keyboard('dana@northwind.io')
    expect(screen.getByRole('option', { name: 'Add “dana@northwind.io”' })).toBeTruthy()
    await user.keyboard('{Enter}')
    const [picked] = onValueChange.mock.lastCall![0] as Person[]
    expect(picked).toEqual({ id: 'email:dana@northwind.io', name: 'dana@northwind.io', email: 'dana@northwind.io' })
    expect(isEmailPerson(picked)).toBe(true)
    // The query is done with: the whole list is back.
    expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('')
    expect(screen.getByRole('button', { name: 'Remove dana@northwind.io' })).toBeTruthy()

    // Leo's own address finds Leo, with no Add row.
    await user.keyboard('LEO@example.com')
    expect(screen.queryByRole('option', { name: /^Add/ })).toBeNull()
    await user.keyboard('{Enter}')
    expect(onValueChange).toHaveBeenLastCalledWith([picked, leo])
  })

  it('adds a typed list in one go, flags the invalid address and says how many were added', async () => {
    const onValueChange = vi.fn()
    const { user } = renderWithSatin(<PeoplePicker label="Interviewers" multiple allowEmails people={PEOPLE} onValueChange={onValueChange} />)
    await user.click(field())
    await user.keyboard('ann@acme.com, nope; leo@example.com')
    expect(screen.getByRole('option', { name: 'Add 3 email addresses' })).toBeTruthy()
    await user.keyboard('{ArrowUp}{Enter}')
    const people = onValueChange.mock.lastCall![0] as Person[]
    expect(people.map((p) => p.id)).toEqual(['email:ann@acme.com', 'email:nope', 'leo'])
    expect(people[1].invalid).toBe(true)
    expect(screen.getByText('Added 3 people. 1 address isn’t valid.')).toBeTruthy()
    await user.keyboard('{Escape}')
    const chip = screen.getByRole('button', { name: 'Remove nope' }).closest('[data-slot="chip"]')!
    expect(chip.getAttribute('data-tone')).toBe('red')
    expect(chip.textContent).toContain('not a valid email address')
  })

  it('adds a pasted list at once, skipping who is already picked, and leaves a single pasted word to the query', async () => {
    const onValueChange = vi.fn()
    const { user } = renderWithSatin(
      <PeoplePicker label="Interviewers" multiple allowEmails people={PEOPLE} defaultValue={[marta]} onValueChange={onValueChange} />,
    )
    await user.click(field())
    await user.paste('Ann Lee <ann@acme.com>\nbo@acme.com, bo@ACME.com, x@')
    expect((onValueChange.mock.lastCall![0] as Person[]).map((p) => p.id)).toEqual(['marta', 'email:ann@acme.com', 'email:bo@acme.com', 'email:x@'])
    expect(screen.getByText('Added 3 people. 1 address isn’t valid.')).toBeTruthy()
    expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('')
    onValueChange.mockClear()
    await user.paste('jon')
    expect(onValueChange).not.toHaveBeenCalled()
    expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('jon')
  })

  it('treats text without an @ as a search, typed or pasted, even with commas', async () => {
    const onValueChange = vi.fn()
    const { user } = renderWithSatin(<PeoplePicker label="Interviewers" multiple allowEmails people={PEOPLE} onValueChange={onValueChange} />)
    await user.click(field())
    await user.keyboard('Kowalski, Jan')
    expect(screen.queryByRole('option', { name: /^Add/ })).toBeNull()
    await user.clear(screen.getByRole('combobox'))
    await user.paste('Kowalski, Jan')
    expect(onValueChange).not.toHaveBeenCalled()
    expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Kowalski, Jan')
  })

  it('clears the query after a pick with Enter, so the next name can be typed', async () => {
    const { user } = renderWithSatin(<PeoplePicker label="Interviewers" multiple allowEmails people={PEOPLE} />)
    await user.click(field())
    await user.keyboard('mar{Enter}')
    expect(screen.getByRole('button', { name: 'Remove Marta Nowak' })).toBeTruthy()
    expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('')
  })

  it('draws a chip adornment after the name, read with it', () => {
    renderWithSatin(
      <PeoplePicker
        label="Interviewers"
        multiple
        allowEmails
        people={PEOPLE}
        defaultValue={[marta, emailPerson('dana@northwind.io')]}
        chipAdornment={(p) => (isEmailPerson(p) ? <span>External</span> : null)}
      />,
    )
    const chip = screen.getByRole('button', { name: 'Remove dana@northwind.io' }).closest('[data-slot="chip"]')!
    expect(chip.textContent).toContain('dana@northwind.ioExternal')
    expect(screen.getByRole('button', { name: 'Remove Marta Nowak' }).closest('[data-slot="chip"]')!.textContent).toBe('MNMarta Nowak')
  })

  it('reads addresses out of pasted text', () => {
    expect(parseEmails('Ann <ann@a.io>; bo@b.io\n\n mailto:cy@c.io  dee@d.io, John Smith')).toEqual(['ann@a.io', 'bo@b.io', 'cy@c.io', 'dee@d.io', 'John Smith'])
    expect(emailPerson('bad').invalid).toBe(true)
  })

  it('draws initials from the first and last name', () => {
    expect(initialsOf('Marta Nowak')).toBe('MN')
    expect(initialsOf('Ada')).toBe('A')
    expect(initialsOf('  łukasz  de la Żak ')).toBe('ŁŻ')
  })

  it.each(['light', 'dark'] as const)('has no axe violations, closed with chips and open with groups, in %s', async (theme) => {
    const { user } = renderWithSatin(
      <PeoplePicker label="Interviewers" multiple allowEmails people={PEOPLE} recent={[marta]} defaultValue={[jon, emailPerson('nope'), leo]} maxChips={2} />,
      { theme },
    )
    await expectNoAxeViolations()
    await user.click(field())
    await expectNoAxeViolations()
    // No one matches: the list holds only the message.
    await user.keyboard('zz')
    await expectNoAxeViolations()
  })
})

describe('PeoplePicker, variant="input"', () => {
  const input = () => screen.getByRole<HTMLInputElement>('combobox', { name: 'Invite' })

  it('is a text field: typing opens the matching people, ↑↓ move, Enter picks and keeps focus', async () => {
    const onValueChange = vi.fn()
    const { user } = renderWithSatin(
      <PeoplePicker variant="input" aria-label="Invite" multiple allowEmails people={PEOPLE} onValueChange={onValueChange} />,
    )
    expect(input().tagName).toBe('INPUT')
    expect(input().getAttribute('placeholder')).toBe('Add people')
    expect(input().getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('listbox')).toBeNull()
    await user.click(input())
    // An empty query lists no one.
    expect(screen.queryByRole('listbox')).toBeNull()
    await user.keyboard('n')
    expect(input().getAttribute('aria-expanded')).toBe('true')
    expect(input().getAttribute('aria-controls')).toBe(screen.getByRole('listbox').id)
    expect(optionNames()).toEqual(['Ada Novak, Design lead', 'Jon Park, Staff engineer', 'Marta Nowak, Hiring manager', 'Ola Wiśniewska, Recruiter, on leave'])
    expect(input().getAttribute('aria-activedescendant')).toBe(screen.getAllByRole('option')[0].id)
    await user.keyboard('{ArrowDown}')
    expect(input().getAttribute('aria-activedescendant')).toBe(screen.getAllByRole('option')[1].id)
    await user.keyboard('{Enter}')
    expect(onValueChange).toHaveBeenLastCalledWith([jon])
    expect(input().value).toBe('')
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(document.activeElement).toBe(input())
    // Picked people leave the list.
    await user.keyboard('n')
    expect(screen.queryByRole('option', { name: /Jon Park/ })).toBeNull()
  })

  it('adds a typed address with a comma, a semicolon or Enter, and keeps a comma without an @ as text', async () => {
    const onValueChange = vi.fn()
    const { user } = renderWithSatin(
      <PeoplePicker variant="input" aria-label="Invite" multiple allowEmails people={PEOPLE} onValueChange={onValueChange} />,
    )
    await user.click(input())
    await user.keyboard('ann@acme.com,')
    expect((onValueChange.mock.lastCall![0] as Person[]).map((p) => p.id)).toEqual(['email:ann@acme.com'])
    expect(input().value).toBe('')
    await user.keyboard('bo@acme.com;')
    await user.keyboard('leo@example.com{Enter}')
    expect((onValueChange.mock.lastCall![0] as Person[]).map((p) => p.id)).toEqual(['email:ann@acme.com', 'email:bo@acme.com', 'leo'])
    await user.keyboard('Kowalski, Jan')
    expect(input().value).toBe('Kowalski, Jan')
  })

  it('removes the last chip with Backspace in the empty field, focus staying there', async () => {
    const onValueChange = vi.fn()
    const { user } = renderWithSatin(
      <PeoplePicker variant="input" aria-label="Invite" multiple people={PEOPLE} defaultValue={[marta, jon]} onValueChange={onValueChange} />,
    )
    await user.click(input())
    await user.keyboard('a{Backspace}')
    expect(onValueChange).not.toHaveBeenCalled()
    await user.keyboard('{Backspace}')
    expect(onValueChange).toHaveBeenLastCalledWith([marta])
    expect(document.activeElement).toBe(input())
  })

  it('closes the list with Escape and leaves a Dialog around it open', async () => {
    const { user } = renderWithSatin(
      <Dialog defaultOpen title="Share">
        <PeoplePicker variant="input" aria-label="Invite" multiple people={PEOPLE} />
      </Dialog>,
    )
    await user.click(input())
    await user.keyboard('ma')
    expect(screen.getByRole('listbox')).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(document.activeElement).toBe(input())
    // With the list shut, Escape is the Dialog's again.
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('adds a pasted list at once', async () => {
    const onValueChange = vi.fn()
    const { user } = renderWithSatin(
      <PeoplePicker variant="input" aria-label="Invite" multiple allowEmails people={PEOPLE} onValueChange={onValueChange} />,
    )
    await user.click(input())
    await user.paste('ann@acme.com, nope')
    expect((onValueChange.mock.lastCall![0] as Person[]).map((p) => p.id)).toEqual(['email:ann@acme.com', 'email:nope'])
    expect(screen.getByRole('button', { name: 'Remove nope' }).closest('[data-slot="chip"]')!.getAttribute('data-tone')).toBe('red')
  })

  it('searches on the app’s side as you type', async () => {
    const search = vi.fn(async (q: string) => PEOPLE.filter((p) => p.name.toLowerCase().includes(q)))
    const { user } = renderWithSatin(<PeoplePicker variant="input" aria-label="Invite" multiple search={search} searchDelay={0} />)
    await user.click(input())
    expect(search).not.toHaveBeenCalled()
    await user.keyboard('jo')
    await waitFor(() => expect(screen.getByRole('option', { name: /Jon Park/ })).toBeTruthy())
    expect(search).toHaveBeenLastCalledWith('jo', expect.anything())
  })

  it.each(['light', 'dark'] as const)('has no axe violations, with chips and open, in %s', async (theme) => {
    const { user } = renderWithSatin(
      <PeoplePicker variant="input" aria-label="Invite" multiple allowEmails people={PEOPLE} defaultValue={[jon, emailPerson('nope')]} />,
      { theme },
    )
    await expectNoAxeViolations()
    await user.click(input())
    await user.keyboard('a')
    await expectNoAxeViolations()
    await user.clear(input())
    await user.keyboard('zz@')
    await expectNoAxeViolations()
  })
})
