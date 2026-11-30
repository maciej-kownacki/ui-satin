'use client'

import * as React from 'react'
import { Badge, badgeVariants, type BadgeTone } from '@uisatin/ui/badge'
import { Combobox, type ComboboxProps } from '@uisatin/ui/combobox'
import { MenuItemContent } from '@uisatin/ui/dropdown'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'
import type { SelectGroup, SelectOption } from '@uisatin/ui/select'

/**
 * TagPicker: Combobox for tags. Each row is the tag as a small Badge in its tone and, muted after
 * it, its description, read as one phrase: "Bug, Something isn't working". Picks show in the field
 * as 24px soft badges, each with its own remove button; one pick fills the field with its badge.
 *
 * - Where the tags come from: `tags` (one list) or `groups` (titled sections, e.g. Type and Area),
 *   filtered as you type with no delay; or `search(query, { signal })`, which the picker calls
 *   `searchDelay` ms (150) after the last keystroke, and at once with '' when the list opens. A
 *   newer query aborts the older request (`signal`) and its late answer is dropped.
 * - While a search runs, the last results stay, narrowed by the new query at once, so the list
 *   never blanks between keystrokes; with nothing left to show it says "Searching…", never "No
 *   tags match". An answer later than 300 ms swaps the search icon for a Spinner and marks the
 *   list `aria-busy`; quicker ones show none. A rejected search says so in place of the list.
 * - `recent` comes first, under "Recent", while the query is empty; the same tags aren't listed
 *   again below. Typing filters `tags` and `groups` by name and description, ignoring case and
 *   accents ("cafe" finds Café).
 * - A tag's `tone` is the Badge tone and says what it means (red for Bug); `neutral` by default.
 * - `maxChips` folds the badges after that many into a "+N" button; pressing it shows them all.
 * - A `disabled` tag is listed but can't be picked; say why in `description` ("Retired").
 * - `onCreate` adds a `Create tag "…"` row while the query matches no tag's name. It gets the
 *   typed name and returns the new tag, or a promise of it: the row spins until it settles, a
 *   rejection says so under the row, and the tag is picked once it's made. Without `onCreate`
 *   there is no create row.
 * - Removing a badge moves focus to the remove button of the badge that takes its place, or to
 *   the field.
 *
 * `value` holds the picked tags themselves, not their ids, so badges keep their names and tones
 * whatever the search shows. Every other Combobox prop (label, hint, error, `footer`, size, open
 * state) works as it does there. Other props, `ref` included, go to the trigger button that
 * covers the field; `wrapperClassName` styles the picker's outer element.
 */

/** The words the Tag picker says on its own. They join SatinLabels, so the app translates them there. */
export const tagPickerLabels = {
  /** The group of tags picked lately, first while the query is empty. */
  recentTags: 'Recent',
  /** The group under Recent, with every other tag. */
  allTags: 'Tags',
  /** The field's placeholder with `multiple`. */
  addTags: 'Add tags',
  /** The field's placeholder for one tag. */
  chooseTag: 'Choose a tag',
  /** The search field's placeholder and name. */
  searchTags: 'Search tags…',
  /** Shown while a search runs and nothing is listed yet. */
  searchingTags: 'Searching…',
  /** Shown when no tag matches; `query` is what was typed (may be ''). */
  noTagsFound: (query: string) => (query ? `No tags match “${query}”` : 'No tags to show'),
  /** Shown when `search` fails. */
  tagSearchFailed: 'Couldn’t search. Type again to retry.',
  /** The create row with `onCreate`, which also names it; `name` is what was typed. */
  createTag: (name: string) => `Create tag “${name}”`,
}

type TagPickerLabels = typeof tagPickerLabels
declare module '@uisatin/ui/labels' {
  interface SatinLabelSet extends TagPickerLabels {}
}

const useLabels = () => {
  const labels = useSatinLabels()
  return React.useMemo(() => ({ ...tagPickerLabels, ...labels }), [labels])
}

export interface Tag {
  /** Unique among every tag the picker may list. */
  id: string
  name: string
  /** The badge's tone: what the tag means (red for Bug). Defaults to neutral. */
  tone?: BadgeTone
  /** Shown after the badge and read with it: "Bug, Something isn't working". Searched. */
  description?: string
  /** Listed but can't be picked. Say why in `description`. */
  disabled?: boolean
}

export interface TagGroup {
  /** The group's header, which also names it for screen readers. */
  label: string
  tags: Tag[]
}

export interface TagSearchOptions {
  /** Aborted when a newer query, or closing the list, makes this request stale. */
  signal: AbortSignal
}

export interface TagPickerProps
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
    | 'creatable'
    | 'onCreate'
  > {
  /** Every tag that can be picked, in one list. */
  tags?: Tag[]
  /** Every tag that can be picked, in titled groups (Type, Area) instead of one list. */
  groups?: TagGroup[]
  /**
   * Searches on the app's side, in place of `tags` and `groups`. Resolve to tags, or to titled
   * groups of them.
   */
  search?: (query: string, options: TagSearchOptions) => Promise<Tag[] | TagGroup[]>
  /** Milliseconds without typing before `search` runs. */
  searchDelay?: number
  /** Tags picked lately: listed first, under "Recent", while the query is empty. */
  recent?: Tag[]
  /** The picked tags. */
  value?: Tag[]
  defaultValue?: Tag[]
  onValueChange?: (tags: Tag[]) => void
  /** With `multiple`: badges shown before the rest fold into a "+N" button. All of them by default. */
  maxChips?: number
  /**
   * Makes a tag from the typed name (trimmed), offered while no tag's name is exactly it. Return
   * the tag, or a promise of it; it is picked once made. Add it to `tags` to keep it listed.
   */
  onCreate?: (name: string) => Tag | Promise<Tag>
}

/* ---------- tags ---------- */

/** Lower case without accents, so "cafe" finds "Café" and "lodz" finds "Łódź". */
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/ł/g, 'l')

const matchesTag = (tag: Tag, query: string) => {
  const q = fold(query.trim())
  return !q || [tag.name, tag.description].some((field) => field != null && fold(field).includes(q))
}

const isGroups = (list: Tag[] | TagGroup[]): list is TagGroup[] => list.length > 0 && 'tags' in list[0]

type Section = { label?: string; tags: Tag[] }
const sectionsOf = (list?: Tag[] | TagGroup[]): Section[] =>
  !list?.length ? [] : isGroups(list) ? list.map((g) => ({ label: g.label, tags: g.tags })) : [{ tags: list }]

const toOption = (tag: Tag): SelectOption => ({
  value: tag.id,
  label: tag.name,
  description: tag.description,
  disabled: tag.disabled,
})

const isPromise = <T,>(x: T | Promise<T>): x is Promise<T> => typeof (x as Promise<T> | null)?.then === 'function'

/** Chip's close glyph at 14 (its sm size), in the tone's colour. */
function CloseGlyph() {
  return (
    <svg width={14} height={14} viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M4.50551 11.4951L8.0006 8M8.0006 8L11.4957 4.50491M8.0006 8L4.50551 4.50491M8.0006 8L11.4957 11.4951"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/* ---------- the picker ---------- */

/** A search answering sooner than this shows no Spinner, so quick results don't flash one. */
const SPINNER_DELAY = 300

export function TagPicker({
  tags,
  groups,
  search,
  searchDelay = 150,
  recent,
  value,
  defaultValue,
  onValueChange,
  multiple = false,
  maxChips,
  onCreate,
  placeholder,
  searchPlaceholder,
  emptyText,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  wrapperClassName,
  ...props
}: TagPickerProps) {
  const labels = useLabels()

  const [uncontrolled, setUncontrolled] = React.useState<Tag[]>(defaultValue ?? [])
  const picked = value ?? uncontrolled
  const commit = (next: Tag[]) => {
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
  const [results, setResults] = React.useState<Tag[] | TagGroup[]>()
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
    // Pending from the keystroke, so an empty list reads "Searching…", not "No tags match".
    setPending(true)
    // The Spinner only once the answer is late: quick searches don't flash it.
    const spinner = setTimeout(() => setSlow(true), SPINNER_DELAY)
    const settle = (found: Tag[] | TagGroup[], error: boolean) => {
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

  /* The list: Recent while the query is empty, then the rest, each tag once. */
  const base = searching ? sectionsOf(results) : sectionsOf(groups ?? tags)
  // A local list filters as you type; search results are the app's answer, except while the
  // answer to this query is on its way: then the last ones, narrowed by it, stand in.
  const narrow = !searching || answered !== query
  const filtered = narrow ? base.map((s) => ({ ...s, tags: s.tags.filter((t) => matchesTag(t, query)) })) : base
  const showRecent = !query.trim() && recent != null && recent.length > 0
  const seen = new Set<string>()
  const once = (list: Tag[]) => list.filter((t) => !seen.has(t.id) && seen.add(t.id))
  const sections: Section[] = [
    ...(showRecent ? [{ label: labels.recentTags, tags: once(recent) }] : []),
    ...filtered.map((s) => ({ ...s, tags: once(s.tags) })),
  ].filter((s) => s.tags.length > 0)
  const listed = sections.flatMap((s) => s.tags)
  const options: SelectGroup[] = sections.map((s) => ({
    // A list under Recent gets a header too, so the two read as two groups.
    label: s.label ?? (sections.length > 1 ? labels.allTags : undefined),
    options: s.tags.map(toOption),
  }))

  // Tags made with the create row. A ref, not state: Combobox picks a new tag in the same turn
  // it is made, before this renders again, and the pick has to find it.
  const created = React.useRef(new Map<string, Tag>())
  const byId = new Map<string, Tag>(created.current)
  for (const t of [...listed, ...picked]) byId.set(t.id, t)
  const find = (id: string) => byId.get(id) ?? created.current.get(id)

  const create = onCreate
    ? (name: string) => {
        const made = (tag: Tag) => {
          created.current.set(tag.id, tag)
          return toOption(tag)
        }
        const result = onCreate(name)
        return isPromise(result) ? result.then(made) : made(result)
      }
    : undefined

  /* Badges: folded after maxChips; focus follows a removal or the reveal. */
  const [expanded, setExpanded] = React.useState(false)
  const overflowing = multiple && maxChips != null && picked.length > maxChips
  if (!overflowing && expanded) setExpanded(false)
  const folded = overflowing && !expanded

  const rootRef = React.useRef<HTMLDivElement>(null)
  const focusBadge = React.useRef<number | null>(null)
  React.useEffect(() => {
    const i = focusBadge.current
    if (i == null) return
    focusBadge.current = null
    const root = rootRef.current
    const removes = root?.querySelectorAll<HTMLElement>('[data-slot="tag-remove"]') ?? []
    const target = removes[Math.min(i, removes.length - 1)] ?? root?.querySelector<HTMLElement>('[data-slot="combobox-trigger"]')
    target?.focus()
  })

  const removeTag = (id: string, index: number) => {
    focusBadge.current = index
    commit(picked.filter((t) => t.id !== id))
  }

  return (
    <div ref={rootRef} data-slot="tag-picker" className={wrapperClassName}>
      <Combobox
        {...props}
        multiple={multiple}
        open={open}
        onOpenChange={setOpen}
        options={options}
        filter={false}
        // 280px: the fold cuts a row in half rather than landing on a group's rule, so more is clearly below.
        listClassName="max-h-70"
        onQueryChange={setQuery}
        loading={slow}
        loadingText={labels.searchingTags}
        emptyText={pending ? labels.searchingTags : failed ? labels.tagSearchFailed : (emptyText ?? labels.noTagsFound(query.trim()))}
        placeholder={placeholder ?? (multiple ? labels.addTags : labels.chooseTag)}
        searchPlaceholder={searchPlaceholder ?? labels.searchTags}
        creatable={create ? { label: labels.createTag } : undefined}
        onCreate={create}
        value={picked.map((t) => t.id)}
        selectedOptions={picked.map(toOption)}
        onValueChange={(ids) => commit(ids.map(find).filter((t): t is Tag => t != null))}
        renderOption={(option, { selected }) => {
          const tag = find(option.value)!
          return (
            <MenuItemContent
              layout="inline"
              label={tag.name}
              // A 20px badge on the row's 20px line: top-aligned, so the line doesn't grow.
              renderLabel={(name) => (
                <Badge size="sm" tone={tag.tone ?? 'neutral'} className="align-top">
                  {name}
                </Badge>
              )}
              // The comma is for screen readers: "Bug, Something isn't working".
              description={
                tag.description ? (
                  <>
                    <span className="sr-only">, </span>
                    {tag.description}
                  </>
                ) : undefined
              }
              selected={selected}
            />
          )
        }}
        renderValue={
          multiple
            ? (chosen, { disabled }) => {
                const all = chosen.map((o) => find(o.value)).filter((t): t is Tag => t != null)
                const shown = folded ? all.slice(0, maxChips) : all
                const hidden = all.length - shown.length
                return (
                  <>
                    {shown.map((tag, i) => (
                      // Chip sm's 24px, so the field keeps its metrics; the right side is
                      // tightened around the remove button as Chip's is.
                      <Badge
                        key={tag.id}
                        size="lg"
                        tone={tag.tone ?? 'neutral'}
                        data-disabled={disabled || undefined}
                        className={cn(
                          'relative max-w-full pe-1',
                          // Chip's ring while the remove button has keyboard focus.
                          'has-[button:focus-visible]:[box-shadow:0_0_0_2px_var(--action-focus-ring)]',
                          'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
                        )}
                      >
                        <span className="min-w-0 truncate">{tag.name}</span>
                        <button
                          type="button"
                          data-slot="tag-remove"
                          disabled={disabled}
                          aria-label={labels.removeItem(tag.name)}
                          onClick={() => removeTag(tag.id, i)}
                          className="grid shrink-0 place-items-center rounded-pill text-tone-fg focus-visible:outline-none focus-visible:ring-0"
                        >
                          <CloseGlyph />
                        </button>
                      </Badge>
                    ))}
                    {hidden > 0 && (
                      <button
                        type="button"
                        data-slot="tag-more"
                        data-tone="neutral"
                        disabled={disabled}
                        aria-label={labels.showMore(hidden)}
                        onClick={() => {
                          focusBadge.current = shown.length
                          setExpanded(true)
                        }}
                        className={cn(
                          badgeVariants({ size: 'lg', variant: 'outline' }),
                          'relative cursor-pointer focus-visible:outline-none',
                          'focus-visible:[box-shadow:inset_0_0_0_var(--border-width-default)_var(--border-default),0_0_0_2px_var(--action-focus-ring)]',
                          'disabled:pointer-events-none disabled:opacity-50',
                        )}
                      >
                        +{hidden}
                      </button>
                    )}
                  </>
                )
              }
            : (chosen) => {
                const tag = chosen[0] && find(chosen[0].value)
                // Badge sm, 20px, as a block: the field centres it and keeps its height (inline, the 21px text line would set it 0.5px high).
                return tag ? (
                  <Badge size="sm" tone={tag.tone ?? 'neutral'} className="flex w-fit max-w-full">
                    <span className="min-w-0 truncate">{tag.name}</span>
                  </Badge>
                ) : null
              }
        }
      />
    </div>
  )
}
