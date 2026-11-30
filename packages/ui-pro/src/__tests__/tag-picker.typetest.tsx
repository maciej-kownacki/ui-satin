/* Type test, never run: TagPicker's props (controlled and not), its sources, onCreate, ref, and its words in SatinLabels. */
import * as React from 'react'
import { SatinLabels } from '@uisatin/ui/labels'
import { TagPicker, type Tag, type TagGroup } from '../components/tag-picker'

const bug: Tag = { id: 'bug', name: 'Bug', tone: 'red', description: 'Something isn’t working' }
const legacy: Tag = { id: 'legacy', name: 'Legacy', description: 'Retired', disabled: true }
const kinds: TagGroup[] = [{ label: 'Type', tags: [bug, legacy] }]

// @ts-expect-error: a tag needs a name
const nameless: Tag = { id: 'x' }

// @ts-expect-error: not a Badge tone
const wrongTone: Tag = { id: 'x', name: 'X', tone: 'orange' }

const triggerRef = React.createRef<HTMLButtonElement>()

export function Controlled() {
  const [labels, setLabels] = React.useState<Tag[]>([bug])
  return <TagPicker ref={triggerRef} label="Labels" multiple tags={[bug, legacy]} recent={[bug]} value={labels} onValueChange={setLabels} maxChips={3} />
}

export const uncontrolled = <TagPicker aria-label="Type" groups={kinds} defaultValue={[legacy]} defaultOpen footer />

export const searched = (
  <TagPicker
    label="Labels"
    multiple
    searchDelay={300}
    search={async (query, { signal }) => {
      const res = await fetch(`/tags?q=${encodeURIComponent(query)}`, { signal })
      return (await res.json()) as Tag[]
    }}
    onOpenChange={(open: boolean) => open}
    wrapperClassName="w-80"
  />
)

// A search may answer with groups too.
export const searchedGroups = <TagPicker aria-label="Type" search={async () => kinds} />

// onCreate returns a tag, or a promise of one.
export const created = <TagPicker aria-label="Type" tags={[bug]} onCreate={(name) => ({ id: name, name })} />
export const createdLater = <TagPicker aria-label="Type" tags={[bug]} onCreate={async (name) => ({ id: name, name, tone: 'sky' as const })} />

// @ts-expect-error: onCreate returns a tag, not an option
export const createdOption = <TagPicker aria-label="Type" tags={[bug]} onCreate={(name) => ({ value: name, label: name })} />

// @ts-expect-error: value holds tags, not ids
export const ids = <TagPicker tags={[bug]} value={['bug']} />

// @ts-expect-error: the picker builds its own options
export const options = <TagPicker tags={[bug]} options={[]} />

// @ts-expect-error: the create row comes with onCreate
export const creatable = <TagPicker tags={[bug]} creatable />

// Pro's words join SatinLabels: one provider for both packages, typed.
export const translated = (
  <SatinLabels labels={{ recentTags: 'Ostatnie', searchTags: 'Szukaj etykiet…', noTagsFound: (q) => `Brak etykiet „${q}”`, createTag: (n) => `Utwórz „${n}”` }}>
    <Controlled />
  </SatinLabels>
)

// @ts-expect-error: a label that carries data is a function
export const wrongLabel = <SatinLabels labels={{ createTag: 'Utwórz' }}>{uncontrolled}</SatinLabels>

export { nameless, wrongTone }
