/* Type test, never run: ConnectApps' props (controlled and not), its parts, ref, the promise callbacks, sections and categories, and its words in SatinLabels. */
import * as React from 'react'
import { Button } from '@uisatin/ui/button'
import { SatinLabels } from '@uisatin/ui/labels'
import {
  ConnectApps,
  ConnectAppsContent,
  ConnectAppsFilters,
  ConnectAppsItem,
  ConnectAppsList,
  ConnectAppsSearch,
  ConnectAppsSection,
  ConnectAppsTrigger,
  connectAppsLabels,
  type ConnectAppsCategory,
  type ConnectAppsCategoryValue,
  type ConnectAppsItem as Item,
  type ConnectAppsItemStatus,
  type ConnectAppsSection as Section,
  type ConnectAppsShell,
} from '../components/connect-apps'

const logo = <svg aria-hidden viewBox="0 0 24 24" />
const drive: Item = { id: 'drive', name: 'Google Drive', description: 'Find files', logo, category: 'productivity', section: 'recommended' }
const notes: Item = { id: 'notes', name: 'Notes', logo, category: 'mac', section: 'this-mac', kind: 'skill', status: 'connected', href: '/notes' }
const location: Item = { id: 'location', name: 'Location', logo, category: 'mac', action: 'settings' }
const items: Item[] = [drive, notes, location]

// @ts-expect-error: an item needs a logo
const noLogo: Item = { id: 'x', name: 'X', category: 'mac' }

// @ts-expect-error: not a status
const wrongStatus: Item = { id: 'x', name: 'X', logo, category: 'mac', status: 'pending' }

// @ts-expect-error: not an action
const wrongAction: Item = { id: 'x', name: 'X', logo, category: 'mac', action: 'open' }

const status: ConnectAppsItemStatus = 'error'
const shell: ConnectAppsShell = 'sheet'
const categories: ConnectAppsCategory[] = [
  { id: 'mac', label: 'Mac' },
  { id: 'productivity', label: 'Productivity' },
]
const sections: Section[] = [
  { id: 'recommended', label: 'Recommended for you', featuredCount: 4 },
  { id: 'this-mac', label: 'This Mac' },
]

const connect = async (item: Item) => {
  await fetch(`/connect/${item.id}`)
}
const panelRef = React.createRef<HTMLDivElement>()

export const uncontrolled = (
  <ConnectApps
    ref={panelRef}
    items={items}
    onConnect={connect}
    defaultOpen
    defaultQuery="drive"
    defaultCategory="productivity"
    defaultExpandedSections={['recommended']}
    shell={shell}
    className="max-w-xl"
    aria-describedby="help"
  />
)

export function Controlled() {
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const [category, setCategory] = React.useState<ConnectAppsCategoryValue>('all')
  const [expanded, setExpanded] = React.useState<string[]>([])
  const [list, setList] = React.useState(items)
  return (
    <ConnectApps
      items={list}
      categories={categories}
      sections={sections}
      visibleCategoryCount={3}
      open={open}
      onOpenChange={(next: boolean) => setOpen(next)}
      query={query}
      onQueryChange={(next: string) => setQuery(next)}
      category={category}
      onCategoryChange={(next: ConnectAppsCategoryValue) => setCategory(next)}
      expandedSections={expanded}
      onExpandedChange={(next: string[]) => setExpanded(next)}
      onConnect={async (item) => {
        await connect(item)
        setList((prev) => prev.map((i) => (i.id === item.id ? { ...i, status: 'connected' } : i)))
      }}
      onDisconnect={(item: Item) => Promise.resolve(void item.id)}
      onOpenSettings={(item: Item) => void item.name}
      onManage={(item: Item) => void item.href}
      onConnectedClick={(event: React.MouseEvent<HTMLButtonElement>) => event.preventDefault()}
      toolbarAction={<Button variant="secondary" shape="rounded">Bot templates</Button>}
      trigger={<Button>Connect</Button>}
      title="Integrations"
      loading={false}
      searchShortcut={false}
      disabled
      container={null}
    />
  )
}

// The filter takes 'connected' and any category id.
export const connectedFilter = <ConnectApps items={items} onConnect={connect} category="connected" trigger={null} />

// In place, with parts.
export const composed = (
  <ConnectApps items={items} onConnect={connect} trigger={null}>
    <ConnectAppsContent className="gap-4">
      <ConnectAppsSearch />
      <ConnectAppsFilters />
      <ConnectAppsSection section={sections[0]!} />
      <ConnectAppsSection section={{ id: 'all', label: 'Everything' }} items={items} ref={panelRef} />
      <ul>
        <ConnectAppsItem item={drive} ref={React.createRef<HTMLLIElement>()} />
      </ul>
    </ConnectAppsContent>
  </ConnectApps>
)

export const triggerPart = <ConnectApps items={items} onConnect={connect} trigger={<ConnectAppsTrigger size="lg">Add apps</ConnectAppsTrigger>} />

// The close button: forced on or off in any shell.
export const closeInPlace = <ConnectApps items={items} onConnect={connect} trigger={null} onOpenChange={() => {}} closeButton />
export const noCloseInDialog = <ConnectApps items={items} onConnect={connect} closeButton={false} />
// @ts-expect-error: closeButton is a boolean
export const closeButtonNode = <ConnectApps items={items} onConnect={connect} closeButton={<button />} />

// @ts-expect-error: onConnect is required
export const noConnect = <ConnectApps items={items} />

// @ts-expect-error: onConnect returns a promise
export const syncConnect = <ConnectApps items={items} onConnect={() => {}} />

// @ts-expect-error: onDisconnect returns a promise
export const syncDisconnect = <ConnectApps items={items} onConnect={connect} onDisconnect={() => true} />

// @ts-expect-error: not a shell
export const wrongShell = <ConnectApps items={items} onConnect={connect} shell="popover" />

// @ts-expect-error: a section part needs its section
export const noSection = <ConnectAppsSection />

// A composed body that still filters: the list follows the search and the chips.
export const composedList = (
  <ConnectApps items={items} onConnect={connect} trigger={null}>
    <ConnectAppsContent>
      <ConnectAppsSearch />
      <ConnectAppsFilters />
      <ConnectAppsList className="gap-4" ref={panelRef} aria-label="Apps" />
    </ConnectAppsContent>
  </ConnectApps>
)

// @ts-expect-error: the list renders its own rows
export const listChildren = <ConnectAppsList>rows</ConnectAppsList>

// Its words translate with SatinLabels, functions where they carry data.
export const translated = (
  <SatinLabels
    labels={{
      connectApps: 'Połącz aplikacje',
      searchAppsAndSkills: 'Szukaj aplikacji i umiejętności',
      connectItem: (name) => `Połącz ${name}`,
      connectedCount: (count) => `Połączone: ${count}`,
      connectedSummary: (count, names) => `Połączone: ${count} (${names.join(', ')})`,
      resultsCount: (count) => `${count} aplikacji`,
      viewAllIn: (section) => `Pokaż wszystkie, ${section}`,
      retry: 'Ponów',
    }}
  >
    {uncontrolled}
  </SatinLabels>
)

// @ts-expect-error: a data-carrying label is a function
export const wrongLabel = <SatinLabels labels={{ connectItem: 'Połącz' }}>{uncontrolled}</SatinLabels>

export const defaults: string = connectAppsLabels.connectItem('Slack')

void [noLogo, wrongStatus, wrongAction, status]
