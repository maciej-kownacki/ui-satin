import * as React from 'react'
import { Direction } from 'radix-ui'
import { ConnectApps, type ConnectAppsItem, type ConnectAppsProps } from '@uisatin/pro/connect-apps'
import { catalogue, categories, connectedAtStart } from '../demos/connect-apps-data'

/**
 * Every Connect apps state, one panel per row, rendered in place (`trigger={null}`) so the page
 * needs no clicks: nothing and three connected, a chip picked, a category picked in More, a
 * search with matches, one with none, a section expanded, each row status, loading, a phone-wide
 * panel and right to left. Nothing here connects for real: Connect resolves at once.
 */
const none = new Set<string>()
const all = catalogue()
const ok = () => Promise.resolve()
const byId = (id: string) => all.find((item) => item.id === id)!

/** One row per status, the app's `status` on each: what each row's action looks like. */
const rowStates: ConnectAppsItem[] = [
  { ...byId('google-drive'), id: 'disconnected', status: 'disconnected', section: 'rows' },
  { ...byId('gmail'), id: 'connecting', status: 'connecting', section: 'rows' },
  { ...byId('notion'), id: 'connected', status: 'connected', section: 'rows' },
  { ...byId('dropbox'), id: 'error', status: 'error', section: 'rows' },
  { ...byId('location'), id: 'settings', section: 'rows' },
  { ...byId('summarize-threads'), id: 'skill', section: 'rows' },
]

type Row = { name: string; props: Partial<ConnectAppsProps>; rtl?: boolean }

const rows: Row[] = [
  { name: 'None connected', props: { items: catalogue(none) } },
  { name: '3 connected, All', props: {} },
  { name: 'Chip picked: Productivity', props: { defaultCategory: 'productivity' } },
  { name: 'More picked: Storage', props: { defaultCategory: 'storage' } },
  { name: 'Connected filter', props: { defaultCategory: 'connected' } },
  { name: 'Search with matches', props: { defaultQuery: 'google' } },
  { name: 'Search for a skill', props: { defaultQuery: 'skill' } },
  { name: 'No matches, Clear filters', props: { defaultQuery: 'Salesforce' } },
  { name: 'This Mac expanded', props: { defaultExpandedSections: ['this-mac'] } },
  {
    name: 'Row states: disconnected, connecting, connected, error, settings, skill',
    props: { items: rowStates, sections: [{ id: 'rows', label: 'Row states' }], className: 'h-auto' },
  },
  { name: 'Loading', props: { loading: true } },
  { name: 'Phone width (390px): one column', props: { className: 'h-[560px] w-[390px]' } },
  { name: 'Right to left, 3 connected', props: {}, rtl: true },
  { name: 'Right to left, More picked', props: { defaultCategory: 'storage' }, rtl: true },
]

function Panel({ props }: { props: Partial<ConnectAppsProps> }) {
  const items = React.useMemo(() => props.items ?? catalogue(connectedAtStart), [props.items])
  return (
    <ConnectApps
      categories={categories}
      onConnect={ok}
      onDisconnect={ok}
      onOpenSettings={() => {}}
      {...props}
      items={items}
      trigger={null}
      className={props.className ?? 'h-[560px]'}
    />
  )
}

export function ConnectAppsGrid() {
  return (
    <div className="inline-grid grid-cols-[160px_672px] items-start gap-x-8 gap-y-10 p-8 text-xs text-text-muted">
      {rows.map((r) => (
        <div key={r.name} className="contents">
          <span className="pt-1 text-sm text-text-default">{r.name}</span>
          {r.rtl ? (
            <Direction.Provider dir="rtl">
              <div dir="rtl">
                <Panel props={r.props} />
              </div>
            </Direction.Provider>
          ) : (
            <Panel props={r.props} />
          )}
        </div>
      ))}
    </div>
  )
}
