import * as React from 'react'
import { TagPicker, type Tag, type TagGroup } from '@uisatin/pro/tag-picker'
import { Showcase, combos, comboId, type ShowcaseControl, type ShowcaseOption } from '../components/Showcase'

// The labels an issue tracker files an issue under, toned by what they mean.
const bug: Tag = { id: 'bug', name: 'Bug', tone: 'red', description: 'Something isn’t working' }
const feature: Tag = { id: 'feature', name: 'Feature', tone: 'brand', description: 'New behaviour people asked for' }
const improvement: Tag = { id: 'improvement', name: 'Improvement', tone: 'green', description: 'Works, could work better' }
const docs: Tag = { id: 'docs', name: 'Docs', tone: 'sky', description: 'Guides and reference' }
const design: Tag = { id: 'design', name: 'Design', tone: 'fuchsia', description: 'Screens, flows and copy' }
const billing: Tag = { id: 'billing', name: 'Billing', tone: 'amber', description: 'Plans, invoices and payments' }
const onboarding: Tag = { id: 'onboarding', name: 'Onboarding', tone: 'plum', description: 'A team’s first week' }
const api: Tag = { id: 'api', name: 'API', description: 'Endpoints and webhooks' }
const legacy: Tag = { id: 'legacy', name: 'Legacy', description: 'Retired, use Tech debt', disabled: true }

const GROUPS: TagGroup[] = [
  { label: 'Type', tags: [bug, feature, improvement, docs] },
  { label: 'Area', tags: [design, billing, onboarding, api, legacy] },
]
const RECENT = [bug, design]

/** Answers like a quick API: 100 ms for a query, suggestions at once, nothing once aborted. */
const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(signal.reason)
    })
  })

const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export const controls: ShowcaseControl[] = [
  {
    id: 'source',
    label: 'Tags from',
    items: [
      { value: 'groups', label: 'Groups' },
      { value: 'search', label: 'Search' },
    ],
  },
  { id: 'multiple', label: 'Multiple', type: 'switch', default: 'on' },
  { id: 'recent', label: 'Recent', type: 'switch', default: 'on' },
  { id: 'create', label: 'Create', type: 'switch', default: 'on' },
  { id: 'fold', label: '+N after 3', type: 'switch', default: 'off' },
]

const on = (v: Record<string, string>, id: string) => v[id] === 'on'
/** Folding needs more picks than three to show. */
const start = (v: Record<string, string>) => (!on(v, 'multiple') ? [bug] : on(v, 'fold') ? [bug, design, billing, docs, api] : [bug, billing])

function code(v: Record<string, string>) {
  const multiple = on(v, 'multiple')
  const search = v.source === 'search'
  const attrs = [
    `label="${multiple ? 'Labels' : 'Type'}"`,
    multiple && 'multiple',
    search ? 'search={searchTags}' : 'groups={groups}',
    on(v, 'recent') && 'recent={recentlyUsed}',
    on(v, 'fold') && 'maxChips={3}',
    on(v, 'create') && 'onCreate={createTag}',
    'value={labels}',
    'onValueChange={setLabels}',
  ].filter(Boolean)
  const source = search
    ? `// Called 150 ms after the last keystroke, and with '' when the list opens; meanwhile
// the last results, narrowed by the query, stay on screen.
// A newer query aborts this one through \`signal\`.
async function searchTags(query: string, { signal }: { signal: AbortSignal }) {
  const res = await fetch(\`/api/tags?q=\${encodeURIComponent(query)}\`, { signal })
  return (await res.json()) as Tag[]
}`
    : `// The tone says what a tag means; without one it is neutral.
const groups: TagGroup[] = [
  {
    label: 'Type',
    tags: [
      { id: 'bug', name: 'Bug', tone: 'red', description: 'Something isn’t working' },
      { id: 'feature', name: 'Feature', tone: 'brand', description: 'New behaviour people asked for' },
      { id: 'improvement', name: 'Improvement', tone: 'green', description: 'Works, could work better' },
      { id: 'docs', name: 'Docs', tone: 'sky', description: 'Guides and reference' },
    ],
  },
  {
    label: 'Area',
    tags: [
      { id: 'design', name: 'Design', tone: 'fuchsia', description: 'Screens, flows and copy' },
      { id: 'billing', name: 'Billing', tone: 'amber', description: 'Plans, invoices and payments' },
      { id: 'onboarding', name: 'Onboarding', tone: 'plum', description: 'A team’s first week' },
      { id: 'api', name: 'API', description: 'Endpoints and webhooks' },
      { id: 'legacy', name: 'Legacy', description: 'Retired, use Tech debt', disabled: true },
    ],
  },
]`
  const create = on(v, 'create')
    ? `

// Offered while no tag is named exactly what was typed. The row spins until this settles,
// and the new tag is picked.
async function createTag(name: string): Promise<Tag> {
  const res = await fetch('/api/tags', { method: 'POST', body: JSON.stringify({ name }) })
  return (await res.json()) as Tag
}`
    : ''
  const types = search ? 'Tag' : 'Tag, type TagGroup'
  return `import { TagPicker, type ${types} } from '@uisatin/pro/tag-picker'

${source}${create}

export function IssueLabels({ filed, recentlyUsed }: { filed: Tag[]; recentlyUsed: Tag[] }) {
  // ${multiple ? 'Value holds the tags themselves, so badges keep their names and tones whatever the search shows.' : 'One pick fills the field with its badge.'}
  const [labels, setLabels] = React.useState<Tag[]>(filed)
  return (
    <TagPicker
${attrs.map((a) => `      ${a}`).join('\n')}
      hint="${multiple ? 'Pick a type and the areas it touches.' : 'What kind of issue this is.'}"
    />
  )
}`
}

export const options: ShowcaseOption[] = combos(controls).map((v) => ({
  id: comboId(controls, v),
  label: [
    v.source === 'search' ? 'Search' : 'Groups',
    on(v, 'multiple') ? 'Multiple' : 'Single',
    on(v, 'recent') ? 'Recent' : 'No recent',
    on(v, 'create') ? 'Create' : 'No create',
    on(v, 'fold') ? '+N after 3' : 'All badges',
  ].join(' · '),
  code: code(v),
}))

/**
 * The tracker scenario: an issue is filed as a Bug and needs its labels. The list is open on
 * load, without taking focus from the page. Tags made with the create row join the Area group.
 */
function Preview({ v }: { v: Record<string, string> }) {
  const [stage, setStage] = React.useState<HTMLDivElement | null>(null)
  const [open, setOpen] = React.useState(true)
  const openedOnce = React.useRef(false)
  const [labels, setLabels] = React.useState<Tag[]>(start(v))
  const [made, setMade] = React.useState<Tag[]>([])
  const multiple = on(v, 'multiple')

  const groups: TagGroup[] = made.length ? [GROUPS[0], { ...GROUPS[1], tags: [...GROUPS[1].tags, ...made] }] : GROUPS
  const all = groups.flatMap((g) => g.tags)
  const searchTags = async (query: string, { signal }: { signal: AbortSignal }) => {
    await wait(query ? 100 : 0, signal)
    const q = fold(query.trim())
    return all.filter((t) => !q || fold(`${t.name} ${t.description ?? ''}`).includes(q))
  }
  // A new tag is neutral until someone gives it a meaning.
  const createTag = async (name: string): Promise<Tag> => {
    await wait(400)
    const tag: Tag = { id: `tag-${fold(name).replace(/\W+/g, '-')}-${made.length}`, name, tone: 'neutral' }
    setMade((m) => [...m, tag])
    return tag
  }

  return (
    <div className="relative flex h-[416px] w-80 max-w-full flex-col pt-6">
      <div ref={setStage} className="pointer-events-none absolute inset-0 z-10 *:pointer-events-auto" />
      {stage && (
        <TagPicker
          container={stage}
          open={open}
          onOpenChange={setOpen}
          onOpenAutoFocus={(e) => {
            if (!openedOnce.current) e.preventDefault()
            openedOnce.current = true
          }}
          // Changing a prop in the bar under the stage keeps the list open.
          onInteractOutside={(e) => {
            if ((e.target as HTMLElement | null)?.closest('[data-showcase-controls]')) e.preventDefault()
          }}
          label={multiple ? 'Labels' : 'Type'}
          hint={multiple ? 'Pick a type and the areas it touches.' : 'What kind of issue this is.'}
          multiple={multiple}
          search={v.source === 'search' ? searchTags : undefined}
          groups={v.source === 'groups' ? groups : undefined}
          recent={on(v, 'recent') ? RECENT : undefined}
          maxChips={on(v, 'fold') ? 3 : undefined}
          onCreate={on(v, 'create') ? createTag : undefined}
          value={labels}
          onValueChange={setLabels}
        />
      )}
    </div>
  )
}

export default function TagPickerDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return (
    <Showcase
      name="Tag picker"
      options={options}
      codeHtml={codeHtml}
      controls={controls}
      align="top"
      render={(id, v) => <Preview key={`${v.multiple}-${v.fold}`} v={v} />}
    />
  )
}
