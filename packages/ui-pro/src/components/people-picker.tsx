'use client'

import * as React from 'react'
import { Popover as PopoverPrimitive } from 'radix-ui'
import { Avatar, type AvatarTone } from '@uisatin/ui/avatar'
import { Chip, ChipAvatar } from '@uisatin/ui/chip'
import { Combobox, type ComboboxProps } from '@uisatin/ui/combobox'
import { MenuItemContent, menuGroupClass, menuGroupLabelClass, menuItemClass, menuSurfaceClass } from '@uisatin/ui/dropdown'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'
import { FieldChrome, useFieldChrome, type SelectGroup, type SelectOption } from '@uisatin/ui/select'
import { Spinner } from '@uisatin/ui/spinner'

/**
 * PeoplePicker: Combobox for people. Each row is a 20px avatar, the name and, muted after it, the
 * role (or the email), read as one phrase: "Marta Nowak, Hiring manager". Picks show as chips
 * with a 16px avatar; one pick fills the field with its avatar and name.
 *
 * - Where the people come from: `people` (one list) or `groups` (titled sections, e.g. teams),
 *   filtered as you type with no delay; or `search(query, { signal })`, which the picker calls
 *   `searchDelay` ms (150) after the last keystroke, and at once with '' when the list opens. A
 *   newer query aborts the older request (`signal`) and its late answer is dropped.
 * - While a search runs, the last results stay, narrowed by the new query at once, so the list
 *   never blanks between keystrokes; with nothing left to show it says "Searching…", never "No
 *   one matches". An answer later than 300 ms swaps the search icon for a Spinner and marks the
 *   list `aria-busy`; quicker ones show none. A rejected search says so in place of the list.
 * - `recent` comes first, under "Recent", while the query is empty; the same people aren't listed
 *   again below. Typing filters `people` and `groups` by name, role and email, ignoring case and
 *   accents ("wisn" finds Wiśniewska).
 * - `maxChips` folds the chips after that many into a "+N" chip; pressing it shows them all.
 * - A `disabled` person is listed but can't be picked; say why in `role` ("On leave").
 * - Removing a chip moves focus to the chip that takes its place, or to the field.
 * - `allowEmails` takes addresses as well as people. A query with an `@` (one address, or a list
 *   split by commas, semicolons or new lines) ends the list with an `Add “…”` row; text without
 *   an `@` ("Kowalski, Jan") is a search, typed or pasted. Picking the row adds each
 *   address as a person made by `emailPerson` (`isEmailPerson` tells them apart), or the listed
 *   person whose `email` it is. With `multiple`, pasting a list adds all of it at once ("Ann
 *   <ann@acme.com>, bo@acme.com" works too) and says how many were added. An address that isn't
 *   valid is still added, as a red chip read as "…, not a valid email address", with `invalid` set,
 *   so the app can block sending until it's fixed or removed.
 * - `chipAdornment(person)` draws something after a chip's name, such as an "External" badge.
 * - `variant="input"` makes the field a text field you type into, as in a mail client's To line:
 *   the chips, then the caret, no chevron. Typing opens the matching people (and, with
 *   `allowEmails`, the `Add “…”` row) under the field; the field is the `combobox`, so ↑/↓ move the
 *   highlight and Enter picks it. A typed address is added by Enter, a comma or a semicolon;
 *   Backspace in the empty field removes the last chip; Escape closes the list and nothing else
 *   (a Dialog around it stays open). Picked people leave the list. An empty query closes it, so
 *   `recent` isn't shown. `footer` and `searchPlaceholder` don't apply.
 *
 * `value` holds the picked people themselves, not their ids, so chips keep their names and faces
 * whatever the search shows. Every other Combobox prop (label, hint, error, `footer`, size, open
 * state) works as it does there. Other props, `ref` included, go to the trigger button that
 * covers the field (with `variant="input"`, to the text field); `wrapperClassName` styles the
 * picker's outer element.
 */

/** The words the People picker says on its own. They join SatinLabels, so the app translates them there. */
export const peoplePickerLabels = {
  /** The group of people picked lately, first while the query is empty. */
  recentPeople: 'Recent',
  /** The group under Recent, with everyone else. */
  allPeople: 'People',
  /** The field's placeholder with `multiple`. */
  addPeople: 'Add people',
  /** The field's placeholder for one person. */
  choosePerson: 'Choose a person',
  /** The search field's placeholder and name. */
  searchPeople: 'Search people…',
  /** Shown while a search runs and nothing is listed yet. */
  searchingPeople: 'Searching…',
  /** Shown when no one matches; `query` is what was typed (may be ''). */
  noPeopleFound: (query: string) => (query ? `No one matches “${query}”` : 'No people to show'),
  /** Shown when `search` fails. */
  peopleSearchFailed: 'Couldn’t search. Type again to retry.',
  /** With `allowEmails`, the row that adds what was typed: the addresses found in it. */
  addEmails: (addresses: string[]): string =>
    addresses.length === 1 ? `Add “${addresses[0]}”` : `Add ${addresses.length} email addresses`,
  /** Read after an address chip that isn't a valid email address. */
  invalidEmail: 'not a valid email address',
  /** Read out after a pasted or typed list is added: how many, and how many of them aren't valid. */
  emailsAdded: (added: number, invalid: number): string =>
    `Added ${added === 1 ? '1 person' : `${added} people`}.${invalid ? ` ${invalid === 1 ? '1 address isn’t' : `${invalid} addresses aren’t`} valid.` : ''}`,
}

type PeoplePickerLabels = typeof peoplePickerLabels
declare module '@uisatin/ui/labels' {
  interface SatinLabelSet extends PeoplePickerLabels {}
}

const useLabels = () => {
  const labels = useSatinLabels()
  return React.useMemo(() => ({ ...peoplePickerLabels, ...labels }), [labels])
}

export interface Person {
  /** Unique among everyone the picker may list. */
  id: string
  name: string
  /** Shown after the name and read with it: "Marta Nowak, Hiring manager". */
  role?: string
  /** Searched, and shown in place of the role when there is none. */
  email?: string
  /** An image URL. Without one, or if it fails to load, the avatar shows the name's initials. */
  avatar?: string
  /** The initials avatar's tone. Defaults to one chosen from the id, so a person always gets the same. */
  tone?: AvatarTone
  /** Listed but can't be picked. Say why in `role`. */
  disabled?: boolean
  /** Set by the picker on an address typed with `allowEmails` that isn't a valid email address. */
  invalid?: boolean
}

export interface PeopleGroup {
  /** The group's header, which also names it for screen readers. */
  label: string
  people: Person[]
}

export interface PeopleSearchOptions {
  /** Aborted when a newer query, or closing the list, makes this request stale. */
  signal: AbortSignal
}

export interface PeoplePickerProps
  extends Omit<
    ComboboxProps,
    | 'options'
    | 'value'
    | 'defaultValue'
    | 'onValueChange'
    | 'filter'
    | 'onQueryChange'
    | 'loading'
    | 'loadingText'
    | 'selectedOptions'
    | 'renderOption'
    | 'renderValue'
  > {
  /** Everyone who can be picked, in one list. */
  people?: Person[]
  /** Everyone who can be picked, in titled groups (teams, offices) instead of one list. */
  groups?: PeopleGroup[]
  /**
   * Searches on the app's side, in place of `people` and `groups`. Resolve to people, or to titled
   * groups of them.
   */
  search?: (query: string, options: PeopleSearchOptions) => Promise<Person[] | PeopleGroup[]>
  /** Milliseconds without typing before `search` runs. */
  searchDelay?: number
  /** People picked lately: listed first, under "Recent", while the query is empty. */
  recent?: Person[]
  /** The picked people. */
  value?: Person[]
  defaultValue?: Person[]
  onValueChange?: (people: Person[]) => void
  /** With `multiple`: chips shown before the rest fold into a "+N" chip. All of them by default. */
  maxChips?: number
  /**
   * Takes email addresses too, typed or (with `multiple`) pasted as a list. Each becomes a person
   * from `emailPerson`, or the listed person with that `email`; invalid ones are flagged.
   */
  allowEmails?: boolean
  /** Drawn after a chip's name (with `multiple`), e.g. an "External" badge. Its text is read with the name. */
  chipAdornment?: (person: Person) => React.ReactNode
  /**
   * `combobox` (default): a field that opens a searchable list, as Combobox. `input`: a text field
   * with the chips before the caret; typing opens the list under it (see above).
   */
  variant?: 'combobox' | 'input'
}

/* ---------- people ---------- */

/** Initials avatars rotate through the hues; red is left out, so no one reads as an error. */
const TONES: AvatarTone[] = ['sky', 'green', 'amber', 'fuchsia', 'plum', 'brand']

/** A person's initials avatar tone: their own `tone`, else one picked from the id, so it never changes. */
export const personTone = (person: Person): AvatarTone => {
  if (person.tone) return person.tone
  let hash = 0
  for (const ch of person.id) hash = (hash * 31 + ch.codePointAt(0)!) | 0
  return TONES[Math.abs(hash) % TONES.length]
}

/** "Marta Nowak" → "MN", "Ada" → "A": the first letters of the first and last words. */
export const initialsOf = (name: string) => {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const first = Array.from(words[0] ?? '')[0] ?? ''
  const last = words.length > 1 ? (Array.from(words[words.length - 1])[0] ?? '') : ''
  return (first + last).toUpperCase()
}

/** Lower case without accents, so "wisn" finds "Wiśniewska" and "lukasz" finds "Łukasz". */
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/ł/g, 'l')

const matchesPerson = (person: Person, query: string) => {
  const q = fold(query.trim())
  return !q || [person.name, person.role, person.email].some((field) => field != null && fold(field).includes(q))
}

/* ---------- email addresses ---------- */

const EMAIL_ID = 'email:'
const EMAIL = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]{2,}$/

/** True for a valid-looking email address: something@domain.tld. */
export const isEmailAddress = (text: string) => EMAIL.test(text.trim())

/** The person an address typed into the picker becomes: its id is "email:" and the address, lower case. */
export const emailPerson = (address: string): Person => {
  const email = address.trim()
  return { id: `${EMAIL_ID}${email.toLowerCase()}`, name: email, email, ...(isEmailAddress(email) ? {} : { invalid: true }) }
}

/** True for a person made from a typed or pasted address rather than picked from the list. */
export const isEmailPerson = (person: Person) => person.id.startsWith(EMAIL_ID)

/**
 * The addresses in typed or pasted text: split by commas, semicolons and new lines, "Name
 * <address>" read as the address, spaces splitting only pieces that hold an `@`. Each once.
 */
export const parseEmails = (text: string): string[] => {
  const found: string[] = []
  for (const raw of text.split(/[,;\n\r]+/)) {
    const piece = raw.trim()
    if (!piece) continue
    const angled = piece.match(/<([^<>]*)>/)
    const tokens = angled ? [angled[1].trim()] : piece.includes('@') ? piece.split(/\s+/) : [piece]
    for (const token of tokens) {
      const t = token.replace(/^mailto:/i, '').trim()
      if (t && !found.some((f) => f.toLowerCase() === t.toLowerCase())) found.push(t)
    }
  }
  return found
}

const isGroups = (list: Person[] | PeopleGroup[]): list is PeopleGroup[] => list.length > 0 && 'people' in list[0]

type Section = { label?: string; people: Person[] }
const sectionsOf = (list?: Person[] | PeopleGroup[]): Section[] =>
  !list?.length ? [] : isGroups(list) ? list.map((g) => ({ label: g.label, people: g.people })) : [{ people: list }]

/** A face at 16 (chips, the field) or 20 (rows). Decorative: the name is always next to it. */
function PersonAvatar({ person, size }: { person: Person; size: 16 | 20 }) {
  const [broken, setBroken] = React.useState<string>()
  if (person.avatar && broken !== person.avatar) {
    return (
      <img
        src={person.avatar}
        alt=""
        onError={() => setBroken(person.avatar)}
        className={cn('shrink-0 object-cover', size === 16 ? 'size-4 rounded-xs' : 'size-5 rounded-full')}
      />
    )
  }
  const initials = initialsOf(person.name)
  return size === 16 ? (
    <ChipAvatar initials={initials} tone={personTone(person)} />
  ) : (
    <Avatar aria-hidden initials={initials} tone={personTone(person)} size={20} />
  )
}

/** What follows the name: the role, else the email (not for an address, which is the name). */
const detailOf = (person: Person) => person.role ?? (isEmailPerson(person) ? undefined : person.email)

const toOption = (person: Person): SelectOption => ({
  value: person.id,
  label: person.name,
  description: detailOf(person),
  disabled: person.disabled,
  // The field's leading icon when one person is picked.
  icon: <PersonAvatar person={person} size={16} />,
})

/* ---------- the picker ---------- */

/** A search answering sooner than this shows no Spinner, so quick results don't flash one. */
const SPINNER_DELAY = 300

export function PeoplePicker({
  people,
  groups,
  search,
  searchDelay = 150,
  recent,
  value,
  defaultValue,
  onValueChange,
  multiple = false,
  maxChips,
  allowEmails = false,
  chipAdornment,
  variant = 'combobox',
  placeholder,
  searchPlaceholder,
  emptyText,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  wrapperClassName,
  ...props
}: PeoplePickerProps) {
  const labels = useLabels()

  const [uncontrolled, setUncontrolled] = React.useState<Person[]>(defaultValue ?? [])
  const picked = value ?? uncontrolled
  const commit = (next: Person[]) => {
    if (value == null) setUncontrolled(next)
    onValueChange?.(next)
  }

  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen)
  const open = openProp ?? uncontrolledOpen
  const setOpen = (next: boolean) => {
    if (openProp == null) setUncontrolledOpen(next)
    onOpenChange?.(next)
  }

  /* Search: debounced, the stale request aborted, its late answer dropped. */
  const [query, setQuery] = React.useState('')
  const [results, setResults] = React.useState<Person[] | PeopleGroup[]>()
  // The query `results` answer; while it isn't the typed one, they're narrowed on the spot.
  const [answered, setAnswered] = React.useState<string>()
  // A search for the typed query hasn't answered yet / hasn't for SPINNER_DELAY.
  const [pending, setPending] = React.useState(false)
  const [slow, setSlow] = React.useState(false)
  const [failed, setFailed] = React.useState(false)
  const searchRef = React.useRef(search)
  React.useEffect(() => {
    searchRef.current = search
  })
  const searching = search != null

  React.useEffect(() => {
    if (!searching || !open) {
      setPending(false)
      setSlow(false)
      return
    }
    const controller = new AbortController()
    // Pending from the keystroke, so an empty list reads "Searching…", not "No one matches".
    setPending(true)
    // The Spinner only once the answer is late: quick searches don't flash it.
    const spinner = setTimeout(() => setSlow(true), SPINNER_DELAY)
    const settle = (found: Person[] | PeopleGroup[], error: boolean) => {
      if (controller.signal.aborted) return
      clearTimeout(spinner)
      setResults(found)
      setAnswered(query)
      setFailed(error)
      setPending(false)
      setSlow(false)
    }
    const timer = setTimeout(
      () => {
        searchRef.current?.(query, { signal: controller.signal }).then(
          (found) => settle(found, false),
          () => settle([], true),
        )
      },
      query ? searchDelay : 0,
    )
    return () => {
      clearTimeout(timer)
      clearTimeout(spinner)
      controller.abort()
    }
  }, [searching, open, query, searchDelay])

  /* The list: Recent while the query is empty, then the rest, each person once. */
  const base = searching ? sectionsOf(results) : sectionsOf(groups ?? people)
  // A local list filters as you type; search results are the app's answer, except while the
  // answer to this query is on its way: then the last ones, narrowed by it, stand in.
  const narrow = !searching || answered !== query
  const filtered = narrow ? base.map((s) => ({ ...s, people: s.people.filter((p) => matchesPerson(p, query)) })) : base
  const showRecent = !query.trim() && recent != null && recent.length > 0
  const seen = new Set<string>()
  const once = (list: Person[]) => list.filter((p) => !seen.has(p.id) && seen.add(p.id))
  const sections: Section[] = [
    ...(showRecent ? [{ label: labels.recentPeople, people: once(recent) }] : []),
    ...filtered.map((s) => ({ ...s, people: once(s.people) })),
  ].filter((s) => s.people.length > 0)
  const listed = sections.flatMap((s) => s.people)
  const options: SelectGroup[] = sections.map((s) => ({
    // A list under Recent gets a header too, so the two read as two groups.
    label: s.label ?? (sections.length > 1 ? labels.allPeople : undefined),
    options: s.people.map(toOption),
  }))

  // People made from typed addresses, and the lists of them a typed list adds in one pick. Refs,
  // not state: Combobox picks the new option in the same turn it is made, before this renders.
  const created = React.useRef(new Map<string, Person>())
  const batches = React.useRef(new Map<string, Person[]>())
  const byId = new Map<string, Person>(created.current)
  for (const p of [...listed, ...picked]) byId.set(p.id, p)

  /* Email addresses: typed (the Add row) or pasted as a list. */
  const [announcement, setAnnouncement] = React.useState('')
  const known = () => {
    const all = [...sectionsOf(groups ?? people), ...sectionsOf(results), { people: recent ?? [] }, { people: picked }].flatMap((s) => s.people)
    const byEmail = new Map<string, Person>()
    for (const p of all) if (p.email) byEmail.set(p.email.toLowerCase(), p)
    return byEmail
  }
  /** The people a list of addresses stands for, not picked yet, each once. */
  const resolve = (addresses: string[]) => {
    const byEmail = known()
    const taken = new Set(picked.map((p) => p.id))
    const out: Person[] = []
    for (const address of addresses) {
      const person = byEmail.get(address.toLowerCase()) ?? emailPerson(address)
      if (taken.has(person.id) || person.disabled) continue
      taken.add(person.id)
      if (isEmailPerson(person)) created.current.set(person.id, person)
      out.push(person)
    }
    return out
  }
  // Emptied after a while, so the same message can be read out again.
  React.useEffect(() => {
    if (!announcement) return
    const timer = setTimeout(() => setAnnouncement(''), 5000)
    return () => clearTimeout(timer)
  }, [announcement])
  const announce = (added: Person[]) => setAnnouncement(labels.emailsAdded(added.length, added.filter((p) => p.invalid).length))
  // Text is a list of addresses only once it holds an `@`: "Kowalski, Jan" is a search for a name.
  const typedEmails = allowEmails && query.includes('@') ? parseEmails(query) : []
  // One address that is a listed person's own: their row is right there, so no Add row.
  const ownRow = typedEmails.length === 1 && listed.some((p) => p.email?.toLowerCase() === typedEmails[0].toLowerCase())
  const offerEmails = typedEmails.length > 0 && !ownRow
  const addEmails = (q: string): SelectOption => {
    const addresses = parseEmails(q)
    const found = resolve(multiple ? addresses : addresses.slice(0, 1))
    if (found.length > 1) announce(found)
    if (found.length === 1) return toOption(found[0])
    if (found.length === 0) {
      // All of them are picked already: the first one's option leaves the picks as they are.
      const first = known().get(addresses[0].toLowerCase()) ?? emailPerson(addresses[0])
      return toOption(first)
    }
    const key = `${EMAIL_ID}list:${found.map((p) => p.id).join(',')}`
    batches.current.set(key, found)
    return { value: key, label: found.map((p) => p.name).join(', ') }
  }
  const onPaste = (event: React.ClipboardEvent) => {
    if (!allowEmails || !multiple) return
    const text = event.clipboardData.getData('text/plain')
    // Without an `@` it's a name to search for, not a list.
    if (!text.includes('@')) return
    const addresses = parseEmails(text)
    // One plain word or address goes into the query as typed; a list is added at once.
    if (addresses.length < 2 && !/[,;\n<]/.test(text.trim())) return
    if (addresses.length === 0) return
    event.preventDefault()
    const found = resolve(addresses)
    if (found.length) commit([...picked, ...found])
    announce(found)
  }
  /** Combobox's picks back into people: a typed list's key stands for all of its people. */
  const toPeople = (ids: string[]) => {
    const out: Person[] = []
    const seen = new Set<string>()
    for (const id of ids) {
      for (const p of batches.current.get(id) ?? [byId.get(id) ?? created.current.get(id)]) {
        if (p && !seen.has(p.id)) {
          seen.add(p.id)
          out.push(p)
        }
      }
    }
    return out
  }

  /* Chips: folded after maxChips; focus follows a removal or the reveal. */
  const [expanded, setExpanded] = React.useState(false)
  const overflowing = multiple && maxChips != null && picked.length > maxChips
  if (!overflowing && expanded) setExpanded(false)
  const folded = overflowing && !expanded

  const rootRef = React.useRef<HTMLDivElement>(null)
  const focusChip = React.useRef<number | null>(null)
  React.useEffect(() => {
    const i = focusChip.current
    if (i == null) return
    focusChip.current = null
    const root = rootRef.current
    const removes = root?.querySelectorAll<HTMLElement>('[data-slot="chip-remove"]') ?? []
    const target = removes[Math.min(i, removes.length - 1)] ?? root?.querySelector<HTMLElement>('[data-slot="combobox-trigger"], [data-slot="people-picker-input"]')
    target?.focus()
  })

  const removePerson = (id: string, index: number) => {
    focusChip.current = index
    commit(picked.filter((p) => p.id !== id))
  }

  const renderChips = (all: Person[], disabled: boolean) => {
    const chips = folded ? all.slice(0, maxChips) : all
    const hidden = all.length - chips.length
    return (
      <>
        {chips.map((person, i) => {
          const adornment = chipAdornment?.(person)
          return (
            <Chip
              key={person.id}
              size="sm"
              variant="outline"
              tone={person.invalid ? 'red' : 'neutral'}
              data-invalid={person.invalid || undefined}
              avatar={<PersonAvatar person={person} size={16} />}
              disabled={disabled}
              removeLabel={labels.removeItem(person.name)}
              onRemove={() => removePerson(person.id, i)}
              className="relative"
            >
              {person.name}
              {person.invalid && <span className="sr-only">, {labels.invalidEmail}</span>}
              {adornment != null && adornment !== false && <span className="inline-flex ps-1.5">{adornment}</span>}
            </Chip>
          )
        })}
        {hidden > 0 && (
          <Chip
            size="sm"
            variant="outline"
            disabled={disabled}
            aria-label={labels.showMore(hidden)}
            onClick={() => {
              focusChip.current = chips.length
              setExpanded(true)
            }}
            className="relative"
          >
            +{hidden}
          </Chip>
        )}
      </>
    )
  }

  /* The input variant: the field is the combobox; the list opens under it as you type. */
  const isInput = variant === 'input'
  const {
    label,
    hint,
    error,
    size = 'md',
    disabled,
    id,
    container,
    className,
    listClassName,
    onInteractOutside,
    footer: _footer,
    applyLabel: _apply,
    cancelLabel: _cancel,
    clearLabel: _clear,
    leadingIcon: _leading,
    onOpenAutoFocus: _autoFocus,
    'aria-describedby': describedBy,
    onKeyDown: ownKeyDown,
    ...inputProps
  } = props
  const chrome = useFieldChrome({ id, disabled, error, hint })
  const listId = `${chrome.controlId}-list`
  const [active, setActive] = React.useState(0)
  // The highlight shows the focus ring only when the arrows put it there (see menuItemClass).
  const [viaKeys, setViaKeys] = React.useState(false)
  const inputRef = React.useRef<HTMLInputElement | null>(null)
  const setInput = (node: HTMLInputElement | null) => {
    inputRef.current = node
    const ref = props.ref as React.Ref<HTMLInputElement> | undefined
    if (typeof ref === 'function') ref(node)
    else if (ref) ref.current = node
  }
  const pickedIds = new Set(picked.map((p) => p.id))
  // Picked people leave the list: a pick adds a chip, it doesn't toggle.
  const inputSections = sections
    .map((s) => ({ ...s, people: multiple ? s.people.filter((p) => !pickedIds.has(p.id)) : s.people }))
    .filter((s) => s.people.length > 0)
  const inputRows = inputSections.flatMap((s) => s.people)
  const rowCount = inputRows.length + (offerEmails ? 1 : 0)
  const current = Math.max(0, Math.min(active, rowCount - 1))
  const onAddRow = offerEmails && current === inputRows.length
  const listOpen = isInput && open && query.trim() !== ''
  const rowId = (i: number) => `${listId}-${i}`

  const typeQuery = (next: string) => {
    setQuery(next)
    setActive(0)
    if ((next.trim() !== '') !== open) setOpen(next.trim() !== '')
  }
  const pickPerson = (person: Person) => {
    if (person.disabled) return
    commit(multiple ? [...picked, person] : [person])
    typeQuery('')
  }
  /** The addresses in `text`, as chips: each the listed person with that email, or a new one. */
  const addTyped = (text: string) => {
    const addresses = parseEmails(text)
    const found = resolve(multiple ? addresses : addresses.slice(0, 1))
    if (found.length) commit(multiple ? [...picked, ...found] : [found[0]])
    if (found.length > 1) announce(found)
    typeQuery('')
  }

  // Escape belongs to the open list. Radix layers (a Dialog around the picker) listen for it on
  // the document in the capture phase; marking it handled on the window, earlier still, keeps
  // them open (they skip a prevented Escape). The input's own handler closes the list.
  React.useEffect(() => {
    const el = rootRef.current
    const win = el?.ownerDocument.defaultView
    if (!listOpen || !el || !win) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && e.target instanceof Node && el.contains(e.target)) e.preventDefault()
    }
    win.addEventListener('keydown', onKey, true)
    return () => win.removeEventListener('keydown', onKey, true)
  }, [listOpen])

  // Focus stays in the field, so nothing scrolls the list for the arrows: keep the highlight in view.
  React.useEffect(() => {
    if (listOpen && viaKeys) document.getElementById(rowId(current))?.scrollIntoView?.({ block: 'nearest' })
  }, [current, viaKeys, listOpen])

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    ;(ownKeyDown as React.KeyboardEventHandler<HTMLInputElement> | undefined)?.(e)
    const typed = query.trim() !== ''
    if (e.key === 'Escape') {
      if (listOpen) setOpen(false)
    } else if (e.defaultPrevented) {
      return
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && typed) {
      e.preventDefault()
      if (!listOpen) {
        setActive(0)
        return setOpen(true)
      }
      setViaKeys(true)
      const step = e.key === 'ArrowDown' ? 1 : -1
      setActive(rowCount ? (current + step + rowCount) % rowCount : 0)
    } else if (e.key === 'Enter' && typed) {
      e.preventDefault()
      if (listOpen && current < inputRows.length) pickPerson(inputRows[current])
      else if ((listOpen && onAddRow) || typedEmails.length) addTyped(query)
    } else if ((e.key === ',' || e.key === ';') && typedEmails.length) {
      // An address is done: a comma or a semicolon adds it. Without an `@` the comma is typed
      // ("Kowalski, Jan" is a search).
      e.preventDefault()
      addTyped(query)
    } else if (e.key === 'Backspace' && query === '' && picked.length && e.currentTarget.selectionEnd === 0) {
      e.preventDefault()
      commit(picked.slice(0, -1))
    }
  }

  const renderRow = (person: Person, i: number) => {
    const detail = detailOf(person)
    return (
      <div
        key={person.id}
        id={rowId(i)}
        role="option"
        aria-selected={i === current}
        aria-disabled={person.disabled || undefined}
        data-highlighted={i === current ? '' : undefined}
        data-keyboard={i === current && viaKeys ? '' : undefined}
        data-disabled={person.disabled ? '' : undefined}
        onPointerMove={() => {
          setViaKeys(false)
          setActive(i)
        }}
        // Keep focus in the field.
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => pickPerson(person)}
        className={menuItemClass}
      >
        <MenuItemContent
          icon={<PersonAvatar person={person} size={20} />}
          iconSize={20}
          layout="inline"
          label={person.name}
          // The comma is for screen readers: "Marta Nowak, Hiring manager".
          description={
            detail ? (
              <>
                <span className="sr-only">, </span>
                {detail}
              </>
            ) : undefined
          }
        />
      </div>
    )
  }

  const status = allowEmails && (
    <span role="status" className="sr-only">
      {announcement}
    </span>
  )

  if (isInput) {
    const chips = picked.length > 0
    return (
      <div ref={rootRef} data-slot="people-picker" data-variant="input" className={wrapperClassName} onPasteCapture={onPaste}>
        <FieldChrome label={label} chrome={chrome}>
          <PopoverPrimitive.Root open={listOpen} onOpenChange={(next) => !next && setOpen(false)}>
            <PopoverPrimitive.Anchor asChild>
              <div
                data-slot="people-picker-field"
                data-size={size}
                data-multiple={chips || undefined}
                data-filled={chips || query ? true : undefined}
                data-invalid={chrome.invalid || undefined}
                data-disabled={chrome.disabled || undefined}
                className={cn('satin-field satin-combobox', className)}
                // A press on the field's padding puts the caret in the text; the chips' buttons keep their click.
                onMouseDown={(e) => {
                  const target = e.target as HTMLElement
                  if (target !== inputRef.current && !chrome.disabled && !target.closest('button')) {
                    e.preventDefault()
                    inputRef.current?.focus()
                  }
                }}
              >
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
                  {chips && renderChips(picked, chrome.disabled)}
                  <input
                    {...(inputProps as React.ComponentProps<'input'>)}
                    ref={setInput}
                    id={chrome.controlId}
                    data-slot="people-picker-input"
                    role="combobox"
                    aria-expanded={listOpen}
                    aria-controls={listOpen ? listId : undefined}
                    aria-autocomplete="list"
                    aria-activedescendant={listOpen && rowCount ? rowId(current) : undefined}
                    aria-invalid={chrome.invalid || undefined}
                    aria-describedby={[describedBy, chrome.describedBy].filter(Boolean).join(' ') || undefined}
                    disabled={chrome.disabled}
                    autoComplete="off"
                    value={query}
                    placeholder={chips ? undefined : (placeholder ?? (multiple ? labels.addPeople : labels.choosePerson))}
                    onChange={(e) => typeQuery(e.target.value)}
                    onKeyDown={onInputKeyDown}
                    className={cn('satin-field-input', chips && 'h-6 min-w-20 ps-1')}
                  />
                </div>
                {slow && (
                  <span className="satin-field-icon satin-combobox-icon" aria-hidden>
                    <Spinner label={null} />
                  </span>
                )}
              </div>
            </PopoverPrimitive.Anchor>
            <PopoverPrimitive.Portal container={container}>
              <PopoverPrimitive.Content
                data-slot="people-picker-list"
                side="bottom"
                align="start"
                sideOffset={4}
                collisionPadding={8}
                // Focus stays in the field, where the typing is.
                onOpenAutoFocus={(e) => e.preventDefault()}
                onCloseAutoFocus={(e) => e.preventDefault()}
                onInteractOutside={(e) => {
                  // A press in the field (the caret, a chip) keeps the list.
                  if (e.target instanceof Node && rootRef.current?.contains(e.target)) e.preventDefault()
                  onInteractOutside?.(e)
                }}
                aria-labelledby={label ? `${chrome.controlId}-label` : undefined}
                aria-label={label ? undefined : props['aria-label']}
                className={cn(
                  'pointer-events-auto z-50 flex w-(--radix-popover-trigger-width) min-w-60 max-w-[520px] flex-col overflow-hidden',
                  menuSurfaceClass,
                  'origin-(--radix-popover-content-transform-origin) outline-none',
                  'data-[state=open]:animate-[satin-enter_var(--duration-base)_var(--ease-out)]',
                )}
              >
                <div
                  id={listId}
                  role="listbox"
                  aria-busy={slow || undefined}
                  className={cn('flex max-h-60 flex-col gap-0.5 overflow-y-auto p-1', listClassName, rowCount === 0 && 'hidden')}
                >
                  {inputSections.map((s, si) => {
                    const start = inputRows.indexOf(s.people[0])
                    const rows = s.people.map((p, j) => renderRow(p, start + j))
                    const title = s.label ?? (inputSections.length > 1 ? labels.allPeople : undefined)
                    if (!title) return <React.Fragment key={si}>{rows}</React.Fragment>
                    const headerId = `${listId}-group-${si}`
                    return (
                      <div key={si} role="group" aria-labelledby={headerId} className={cn(menuGroupClass, 'gap-0.5')}>
                        <div id={headerId} aria-hidden className={menuGroupLabelClass}>
                          {title}
                        </div>
                        {rows}
                      </div>
                    )
                  })}
                  {offerEmails && inputRows.length > 0 && !inputSections[inputSections.length - 1].label && (
                    <div aria-hidden className="-mx-1 my-0.5 shrink-0 border-t border-border-default" />
                  )}
                  {offerEmails && (
                    <div
                      id={rowId(inputRows.length)}
                      role="option"
                      aria-selected={onAddRow}
                      data-highlighted={onAddRow ? '' : undefined}
                      data-keyboard={onAddRow && viaKeys ? '' : undefined}
                      onPointerMove={() => {
                        setViaKeys(false)
                        setActive(inputRows.length)
                      }}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => addTyped(query)}
                      className={menuItemClass}
                    >
                      <MenuItemContent
                        icon={<PersonAvatar person={emailPerson(typedEmails[0])} size={20} />}
                        iconSize={20}
                        layout="inline"
                        label={<span className="[overflow-wrap:anywhere]">{labels.addEmails(typedEmails)}</span>}
                      />
                    </div>
                  )}
                </div>
                {/* Outside the listbox, which may hold only options: read out as it changes. */}
                {rowCount === 0 && (
                  <p role="status" className="px-3 py-6 text-center text-sm text-text-muted">
                    {pending ? labels.searchingPeople : failed ? labels.peopleSearchFailed : (emptyText ?? labels.noPeopleFound(query.trim()))}
                  </p>
                )}
              </PopoverPrimitive.Content>
            </PopoverPrimitive.Portal>
          </PopoverPrimitive.Root>
        </FieldChrome>
        {status}
      </div>
    )
  }

  return (
    // The query field is portaled, but React's paste event still bubbles up here.
    <div ref={rootRef} data-slot="people-picker" className={wrapperClassName} onPasteCapture={onPaste}>
      <Combobox
        {...props}
        multiple={multiple}
        open={open}
        onOpenChange={setOpen}
        options={options}
        filter={false}
        onQueryChange={setQuery}
        loading={slow}
        loadingText={labels.searchingPeople}
        emptyText={pending ? labels.searchingPeople : failed ? labels.peopleSearchFailed : (emptyText ?? labels.noPeopleFound(query.trim()))}
        placeholder={placeholder ?? (multiple ? labels.addPeople : labels.choosePerson)}
        searchPlaceholder={searchPlaceholder ?? labels.searchPeople}
        value={picked.map((p) => p.id)}
        selectedOptions={picked.map(toOption)}
        onValueChange={(ids) => commit(toPeople(ids))}
        creatable={offerEmails ? { label: (q) => labels.addEmails(parseEmails(q)) } : false}
        onCreate={addEmails}
        renderOption={(option, { selected }) => {
          const person = byId.get(option.value)
          // A typed list Combobox keeps listing after adding it.
          if (!person) return <MenuItemContent layout="inline" label={option.label} selected={selected} />
          const detail = detailOf(person)
          return (
            <MenuItemContent
              icon={<PersonAvatar person={person} size={20} />}
              iconSize={20}
              layout="inline"
              label={person.name}
              // The comma is for screen readers: "Marta Nowak, Hiring manager".
              description={
                detail ? (
                  <>
                    <span className="sr-only">, </span>
                    {detail}
                  </>
                ) : undefined
              }
              selected={selected}
            />
          )
        }}
        renderValue={
          multiple
            ? (chosen, { disabled }) =>
                renderChips(
                  chosen.map((o) => byId.get(o.value)).filter((p): p is Person => p != null),
                  disabled,
                )
            : undefined
        }
      />
      {status}
    </div>
  )
}
