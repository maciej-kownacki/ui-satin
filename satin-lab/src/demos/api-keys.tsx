import * as React from 'react'
import { ApiKeys, type ApiKey, type ApiKeyCreated, type ApiKeyDraft, type ApiKeyScope } from '@uisatin/pro/api-keys'
import { Toaster, toast } from '@uisatin/ui/toast'
import { Showcase, type ShowcaseOption } from '../components/Showcase'

/**
 * API keys (Satin Pro): Acme's developer settings on December 13, 2026 (a fixed `now`, so the
 * page reads the same any day). Production CI was used two hours ago, Staging bot expires in five
 * days, Legacy webhook was never used and has expired. Create key makes a real-looking secret
 * after a short pretend request; Revoke marks the key revoked and a toast says so.
 */

const NOW = new Date('2026-12-13T12:00:00')
const HOUR = 3_600_000
const DAY = 24 * HOUR
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const SCOPES: ApiKeyScope[] = [
  { id: 'read', label: 'Read', description: 'View projects, issues and comments' },
  { id: 'write', label: 'Write', description: 'Create and edit issues and comments' },
  { id: 'admin', label: 'Admin', description: 'Manage members, billing and webhooks' },
]

const START: ApiKey[] = [
  {
    id: 'ci',
    name: 'Production CI',
    prefix: 'sat_live_4f2a',
    scopes: ['read', 'write'],
    createdAt: new Date('2026-03-04T09:12:00'),
    lastUsedAt: new Date(NOW.getTime() - 2 * HOUR),
    expiresAt: new Date('2027-03-04T09:12:00'),
  },
  {
    id: 'staging',
    name: 'Staging bot',
    prefix: 'sat_live_9c1e',
    scopes: ['read'],
    createdAt: new Date('2026-09-18T14:40:00'),
    lastUsedAt: new Date(NOW.getTime() - 26 * HOUR),
    expiresAt: new Date(NOW.getTime() + 5 * DAY),
  },
  {
    id: 'webhook',
    name: 'Legacy webhook',
    prefix: 'sat_live_02bd',
    scopes: ['write'],
    createdAt: new Date('2025-11-02T11:05:00'),
    lastUsedAt: null,
    expiresAt: new Date('2026-11-02T11:05:00'),
  },
]

const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
/** `sat_live_` and 32 random base62 characters, as a real key reads. */
function makeSecret() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return `sat_live_${Array.from(bytes, (b) => BASE62[b % 62]).join('')}`
}

const code = `import { ApiKeys, type ApiKey } from '@uisatin/pro/api-keys'
import { toast } from '@uisatin/ui/toast'

const scopes = [
  { id: 'read', label: 'Read', description: 'View projects, issues and comments' },
  { id: 'write', label: 'Write', description: 'Create and edit issues and comments' },
  { id: 'admin', label: 'Admin', description: 'Manage members, billing and webhooks' },
]

export function DeveloperSettings({ initialKeys }: { initialKeys: ApiKey[] }) {
  const [keys, setKeys] = React.useState(initialKeys)

  return (
    <ApiKeys
      title="API keys"
      description="Keys let scripts, CI and integrations act for this workspace."
      keys={keys}
      scopes={scopes}
      // Put the new key at the top, then hand back the key and its secret: shown once.
      onCreate={async ({ name, scopes, expiresIn }) => {
        const { key, secret } = await api.createKey({ name, scopes, expiresIn })
        setKeys((k) => [key, ...k])
        return { key, secret }
      }}
      // Mark it revoked (or take it out). A rejection keeps the dialog open and says so.
      onRevoke={async (id) => {
        await api.revokeKey(id)
        setKeys((k) => k.map((x) => (x.id === id ? { ...x, revoked: true } : x)))
        toast('Key revoked', { intent: 'success' })
      }}
    />
  )
}`

export const options: ShowcaseOption[] = [{ id: 'default', label: 'API keys', code }]

function Preview() {
  const [box, setBox] = React.useState<HTMLDivElement | null>(null)
  const [keys, setKeys] = React.useState(START)
  React.useEffect(() => () => toast.dismiss(), [])

  const create = async ({ name, scopes, expiresIn }: ApiKeyDraft): Promise<ApiKeyCreated> => {
    await wait(700)
    const secret = makeSecret()
    const key: ApiKey = {
      id: `key-${secret.slice(8, 16)}`,
      name,
      prefix: secret.slice(0, 12),
      scopes,
      createdAt: NOW,
      lastUsedAt: null,
      expiresAt: expiresIn == null ? null : new Date(NOW.getTime() + expiresIn * DAY),
    }
    setKeys((k) => [key, ...k])
    return { key, secret }
  }

  const revoke = async (id: string) => {
    await wait(600)
    const key = keys.find((k) => k.id === id)
    setKeys((k) => k.map((x) => (x.id === id ? { ...x, revoked: true } : x)))
    toast('Key revoked', { intent: 'success', description: key ? `“${key.name}” no longer works.` : undefined })
  }

  return (
    // The Dialogs open inside this box, so they stay on the stage.
    <div ref={setBox} className="relative w-full overflow-clip rounded-xl border border-border-subtle bg-bg-canvas">
      <div className="flex h-12 items-center gap-1.5 border-b border-border-subtle px-5 text-sm">
        <span className="text-text-muted">Settings</span>
        <span aria-hidden className="text-text-subtle">
          /
        </span>
        <span className="font-medium text-text-default">Developers</span>
      </div>
      <div className="px-5 pt-6 pb-5">
        <ApiKeys
          title="API keys"
          description="Keys let scripts, CI and integrations act for Acme."
          keys={keys}
          scopes={SCOPES}
          now={NOW}
          onCreate={create}
          onRevoke={revoke}
          container={box}
        />
      </div>
      <Toaster className="absolute inset-x-0 bottom-4 mx-auto w-[397px] max-w-full" />
    </div>
  )
}

export default function ApiKeysDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return <Showcase name="API keys" options={options} codeHtml={codeHtml} align="top" render={() => <Preview />} />
}
