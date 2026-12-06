import * as React from 'react'
import { ConnectApps, type ConnectAppsItem } from '@uisatin/pro/connect-apps'
import { Button } from '@uisatin/ui/button'
import { Showcase, combos, comboId, type ShowcaseControl, type ShowcaseOption } from '../components/Showcase'
import { catalogue, categories, connect, connectedAtStart, disconnect } from './connect-apps-data'

/**
 * Connect apps on its docs page. In place, the panel sits in the stage as it would on a settings
 * page. Dialog and Sheet show the trigger and open the panel inside the stage when picked: both
 * are modal (ConnectApps has no `modal={false}`), so neither opens on its own as the page loads,
 * where it would trap focus and block the page.
 */
export const controls: ShowcaseControl[] = [
  {
    id: 'shell',
    label: 'Shell',
    items: [
      { value: 'inline', label: 'In place' },
      { value: 'dialog', label: 'Dialog' },
      { value: 'sheet', label: 'Sheet' },
    ],
  },
  {
    id: 'connected',
    label: 'Connected',
    items: [
      { value: '3', label: '3' },
      { value: '0', label: 'None' },
    ],
  },
]

const none = new Set<string>()

/** Slack's last attempt failed, so its row starts at Retry; retrying works. */
const withFailure = (items: ConnectAppsItem[]) =>
  items.map((item) => (item.id === 'slack' ? { ...item, status: 'error' as const } : item))

const itemsCode = (connected: boolean) => {
  const on = (id: string) => (connected && ['notion', 'github', 'figma'].includes(id) ? ", status: 'connected'" : '')
  return `const items: ConnectAppsItem[] = [
  // A multi-colour mark: the brand's own file from its brand page, served from /brands.
  { id: 'google-drive', name: 'Google Drive', description: 'Find and attach files', logo: <img src="/brands/googledrive.svg" alt="" />, category: 'storage', section: 'recommended' },
  { id: 'gmail', name: 'Gmail', description: 'Read, search and send email', logo: <img src="/brands/gmail.svg" alt="" />, category: 'communication', section: 'recommended' },
  { id: 'notion', name: 'Notion', description: 'Search pages and databases', logo: <BrandLogo icon={siNotion} mono />, category: 'productivity', section: 'recommended'${on('notion')} },
  // The last attempt failed: the row shows Retry, which runs onConnect again.
  { id: 'slack', name: 'Slack', description: 'Read and post in channels', logo: <img src="/brands/slack.png" alt="" />, category: 'communication', section: 'recommended', status: 'error' },
  { id: 'github', name: 'GitHub', description: 'Issues, pull requests and code', logo: <BrandLogo icon={siGithub} mono />, category: 'developer-tools', section: 'recommended'${on('github')} },
  { id: 'messages', name: 'Messages', description: 'Read and reply to texts', logo: <BrandLogo icon={siImessage} />, category: 'mac', section: 'this-mac' },
  // A system permission rather than an account: "Open settings" calls onOpenSettings.
  { id: 'location', name: 'Location', description: 'Find places near you', logo: <MapPin className="text-text-default" />, category: 'mac', section: 'this-mac', action: 'settings' },
  // In no section: listed under "More apps".
  { id: 'figma', name: 'Figma', description: 'Read files and leave comments', logo: <img src="/brands/figma.svg" alt="" />, category: 'design-media'${on('figma')} },
  { id: '1password', name: '1Password', description: 'Fill passwords and passkeys', logo: <BrandLogo icon={si1password} />, category: 'password-managers' },
  // A skill gets a "Skill" badge, and search finds it by that word.
  { id: 'summarize-threads', name: 'Summarize threads', description: 'Catch up on long conversations', logo: <Sparks className="text-text-default" />, category: 'communication', kind: 'skill' },
]`
}

const shellProps: Record<string, string[]> = {
  inline: [
    '// In place, on a settings page: no dialog, as tall as you make it.',
    'trigger={null}',
    'className="h-[560px]"',
    '// With onOpenChange the header shows the close button, which calls it with false.',
    'onOpenChange={setShown}',
  ],
  dialog: [],
  sheet: ['// The bottom Sheet whatever the width; the default, "auto", is the Dialog from 768px.', 'shell="sheet"'],
}

function code(v: Record<string, string>) {
  const inline = v.shell === 'inline'
  const props = [
    'items={items}',
    'categories={categories}',
    ...shellProps[v.shell],
    '// A promise: the button spins until it settles; a rejection shows Retry.',
    'onConnect={(item) => post(`/api/integrations/${item.id}`)}',
    "onDisconnect={(item) => post(`/api/integrations/${item.id}`, 'DELETE')}",
    'onOpenSettings={(item) => location.assign(`/settings/privacy/${item.id}`)}',
  ]
  return `${inline ? "import { useState } from 'react'\n" : ''}import { MapPin, Sparks } from 'iconoir-react'
import { si1password, siGithub, siImessage, siNotion, type SimpleIcon } from 'simple-icons'
import { ConnectApps, type ConnectAppsCategory, type ConnectAppsItem } from '@uisatin/pro/connect-apps'${inline ? "\nimport { Button } from '@uisatin/ui/button'" : ''}

// Satin ships no brand marks: the app brings each logo, in the brand's own colour. A
// multi-colour mark is the brand's own file, an <img>; a single-colour one can be drawn from
// simple-icons. A black (or white) mark takes the text colour, the brand's own inverse in dark mode.
function BrandLogo({ icon, mono = false }: { icon: SimpleIcon; mono?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={mono ? 'text-text-default' : undefined}>
      <path d={icon.path} fill={mono ? 'currentColor' : \`#\${icon.hex}\`} />
    </svg>
  )
}

// The first six are chips after All; the rest go in More.
const categories: ConnectAppsCategory[] = [
  { id: 'mac', label: 'Mac' },
  { id: 'password-managers', label: 'Password managers' },
  { id: 'productivity', label: 'Productivity' },
  { id: 'communication', label: 'Communication' },
  { id: 'design-media', label: 'Design & media' },
  { id: 'developer-tools', label: 'Developer tools' },
  { id: 'storage', label: 'Storage' },
]

${itemsCode(v.connected === '3')}

async function post(url: string, method = 'POST') {
  const response = await fetch(url, { method })
  if (!response.ok) throw new Error(response.statusText)
}

export function Integrations() {${
    inline
      ? `
  // Closed, it leaves what opens it again.
  const [shown, setShown] = useState(true)
  if (!shown) return <Button variant="secondary" onClick={() => setShown(true)}>Connect apps</Button>
`
      : ''
  }
  return (
    <ConnectApps
${props
  .join('\n')
  .split('\n')
  .map((line) => `      ${line}`)
  .join('\n')}
    />
  )
}`
}

export const options: ShowcaseOption[] = combos(controls).map((v) => ({
  id: comboId(controls, v),
  label: [{ inline: 'In place', dialog: 'Dialog', sheet: 'Sheet' }[v.shell], v.connected === '3' ? '3 connected' : 'None connected'].join(' · '),
  code: code(v),
}))

/**
 * The stage. Dialog and Sheet portal into it, the Sheet into a phone-wide frame. Picking either
 * opens it; closing it (Escape, the close button, a press outside) leaves its trigger. In place
 * starts open; its close button leaves a "Connect apps" button that puts it back.
 */
function Preview({ v }: { v: Record<string, string> }) {
  const [stage, setStage] = React.useState<HTMLDivElement | null>(null)
  const inline = v.shell === 'inline'
  // Dialog and Sheet stay shut as the page loads (they're modal); in place shows at once.
  const [open, setOpen] = React.useState(inline)
  const shown = React.useRef(v.shell)
  React.useEffect(() => {
    if (shown.current === v.shell) return
    shown.current = v.shell
    setOpen(true)
  }, [v.shell])

  // In place, focus follows the swap: to the button after closing, to the search after reopening.
  const reopen = React.useRef<HTMLButtonElement>(null)
  const panel = React.useRef<HTMLDivElement>(null)
  const swapped = React.useRef(false)
  React.useEffect(() => {
    if (!inline || !swapped.current) return
    swapped.current = false
    if (open) panel.current?.querySelector<HTMLInputElement>('input')?.focus()
    else reopen.current?.focus()
  }, [inline, open])
  const swap = (next: boolean) => {
    swapped.current = inline
    setOpen(next)
  }

  const sheet = v.shell === 'sheet'
  const items = React.useMemo(() => withFailure(catalogue(v.connected === '3' ? connectedAtStart : none)), [v.connected])

  return (
    <div className="relative -mx-10 -my-6 grid h-[600px] min-w-0 flex-1 place-items-center self-stretch px-4">
      <div
        ref={setStage}
        className={
          sheet
            ? 'pointer-events-none absolute inset-y-4 inset-x-0 z-10 mx-auto w-[390px] max-w-full overflow-hidden rounded-2xl border border-border-subtle *:pointer-events-auto'
            : 'pointer-events-none absolute inset-0 z-10 overflow-hidden *:pointer-events-auto'
        }
      />
      {stage && inline && !open ? (
        <Button ref={reopen} variant="secondary" onClick={() => swap(true)}>
          Connect apps
        </Button>
      ) : stage ? (
        <ConnectApps
          ref={inline ? panel : undefined}
          // A new count starts the catalogue over.
          key={`${v.shell}-${v.connected}`}
          items={items}
          categories={categories}
          trigger={inline ? null : undefined}
          shell={sheet ? 'sheet' : 'dialog'}
          container={stage}
          open={inline ? undefined : open}
          onOpenChange={swap}
          onConnect={connect}
          onDisconnect={disconnect}
          onOpenSettings={() => {}}
          className={inline ? 'h-[560px]' : undefined}
        />
      ) : null}
    </div>
  )
}

export default function ConnectAppsDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return <Showcase name="Connect apps" options={options} codeHtml={codeHtml} controls={controls} render={(_, v) => <Preview v={v} />} />
}
