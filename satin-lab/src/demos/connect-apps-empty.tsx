import * as React from 'react'
import { ConnectApps } from '@uisatin/pro/connect-apps'
import { Showcase, combos, comboId, type ShowcaseControl, type ShowcaseOption } from '../components/Showcase'
import { catalogue, categories, connect, disconnect } from './connect-apps-data'

/**
 * Connect apps while the catalogue loads, and when a search finds nothing: Salesforce isn't in
 * the catalogue, so the empty state offers Clear filters, which empties the search and picks All.
 */
export const controls: ShowcaseControl[] = [
  {
    id: 'state',
    label: 'State',
    items: [
      { value: 'empty', label: 'No matches' },
      { value: 'loading', label: 'Loading' },
    ],
  },
]

const code = (v: Record<string, string>) =>
  v.state === 'loading'
    ? `// Skeleton rows in the list's shape, and the list marked aria-busy, until the catalogue arrives.
<ConnectApps
  items={items ?? []}
  categories={categories}
  loading={!items}
  onConnect={connectApp}
  trigger={null}
  className="h-[480px]"
/>`
    : `// Nothing matches: an empty state with Clear filters, which empties the search and picks All.
<ConnectApps
  items={items}
  categories={categories}
  defaultQuery="Salesforce"
  onConnect={connectApp}
  trigger={null}
  className="h-[480px]"
/>`

export const options: ShowcaseOption[] = combos(controls).map((v) => ({
  id: comboId(controls, v),
  label: v.state === 'loading' ? 'Loading' : 'No matches',
  code: code(v),
}))

function Preview({ v }: { v: Record<string, string> }) {
  const items = React.useMemo(() => catalogue(), [])
  return (
    <ConnectApps
      key={v.state}
      items={items}
      categories={categories}
      trigger={null}
      loading={v.state === 'loading'}
      defaultQuery={v.state === 'empty' ? 'Salesforce' : undefined}
      onConnect={connect}
      onDisconnect={disconnect}
      className="h-[480px]"
    />
  )
}

export default function ConnectAppsEmptyDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return (
    <Showcase name="Connect apps, empty and loading" options={options} codeHtml={codeHtml} controls={controls} render={(_, v) => <Preview v={v} />} />
  )
}
