import * as React from 'react'
import { Direction } from 'radix-ui'
import { ConnectApps, type ConnectAppsItem, type ConnectAppsProps } from '@uisatin/pro/connect-apps'
import { catalogue, categories, connectedAtStart } from '../demos/connect-apps-data'

/**
 * Every Connect apps state, one panel per row, rendered in place (`trigger={null}`) so the page
 * needs no clicks: nothing and three connected, a chip picked, a category picked in More, the
 * connected pill picked (also at 0), a search with matches, one with none, a section expanded, each row status, a failed disconnect,
 * loading, a phone-wide panel, right to left and the disabled default trigger. Nothing here
 * connects for real: Connect resolves at once. The Sheet's own chrome (grip, one-column rows) is
 * on the docs page: Shell = Sheet.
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

type Row = { name: string; props: Partial<ConnectAppsProps>; rtl?: boolean; render?: () => React.ReactNode }

/**
 * A connected row whose Disconnect fails, so it shows "Retry disconnecting". Only a real attempt
 * gets there (an app's `status: 'error'` retries a connect), so on mount this opens the row's
 * menu from the keyboard and picks Disconnect, then puts focus and the scroll back.
 */
function FailedDisconnect() {
  const ref = React.useRef<HTMLDivElement>(null)
  const started = React.useRef(false)
  const items = React.useMemo<ConnectAppsItem[]>(
    () => [{ ...byId('notion'), id: 'failed-disconnect', status: 'connected', section: 'rows' }],
    [],
  )
  React.useEffect(() => {
    const trigger = ref.current?.querySelector<HTMLButtonElement>('[data-slot="connect-apps-action"] button')
    if (started.current || !trigger) return
    started.current = true
    const scroll = window.scrollY
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    let frames = 0
    const pick = () => {
      const item = [...document.querySelectorAll<HTMLElement>('[role="menu"] [role="menuitem"]')].find(
        (el) => el.textContent?.trim() === 'Disconnect',
      )
      if (item) item.click()
      else if (++frames < 60) return void requestAnimationFrame(pick)
      setTimeout(() => {
        if (ref.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).blur()
        window.scrollTo(0, scroll)
      }, 100)
    }
    requestAnimationFrame(pick)
  }, [])
  return (
    <div ref={ref}>
      <ConnectApps
        items={items}
        categories={categories}
        sections={[{ id: 'rows', label: 'Failed disconnect' }]}
        onConnect={ok}
        onDisconnect={() => Promise.reject(new Error('Demo: the disconnect fails'))}
        trigger={null}
        className="h-auto"
      />
    </div>
  )
}

const rows: Row[] = [
  { name: 'None connected', props: { items: catalogue(none) } },
  { name: '3 connected, All', props: {} },
  { name: 'Chip picked: Productivity', props: { defaultCategory: 'productivity' } },
  { name: 'More picked: Storage', props: { defaultCategory: 'storage' } },
  { name: 'Connected filter', props: { defaultCategory: 'connected' } },
  { name: 'Connected pill picked, none left: "0 connected"', props: { items: catalogue(none), defaultCategory: 'connected' } },
  { name: 'Search with matches', props: { defaultQuery: 'google' } },
  { name: 'Search for a skill', props: { defaultQuery: 'skill' } },
  { name: 'No matches, Clear filters', props: { defaultQuery: 'Salesforce' } },
  { name: 'This Mac expanded', props: { defaultExpandedSections: ['this-mac'] } },
  {
    name: 'Row states: disconnected, connecting, connected, error, settings, skill',
    props: { items: rowStates, sections: [{ id: 'rows', label: 'Row states' }], className: 'h-auto' },
  },
  { name: 'Failed disconnect: Retry disconnecting (started connected)', props: {}, render: () => <FailedDisconnect /> },
  { name: 'Loading', props: { loading: true } },
  { name: 'Phone width (390px): one column', props: { className: 'h-[560px] w-[390px]' } },
  { name: 'Right to left, 3 connected', props: {}, rtl: true },
  { name: 'Right to left, More picked', props: { defaultCategory: 'storage' }, rtl: true },
  {
    name: 'Default trigger, disabled',
    props: {},
    render: () => (
      <div>
        <ConnectApps items={all} categories={categories} onConnect={ok} shell="dialog" disabled />
      </div>
    ),
  },
  {
    name: 'Sheet chrome',
    props: {},
    render: () => <span className="pt-1 text-sm text-text-muted">Shown on the docs page: Shell = Sheet.</span>,
  },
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
          {r.render ? (
            r.render()
          ) : r.rtl ? (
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
