/* Type test, never run: ApiKeys' props, its keys and callbacks, root props passed on, and its words in SatinLabels. */
import * as React from 'react'
import { SatinLabels } from '@uisatin/ui/labels'
import { ApiKeys, apiKeysLabels, type ApiKey, type ApiKeyCreated, type ApiKeyDraft, type ApiKeyScope } from '../components/api-keys'

const keys: ApiKey[] = [
  { id: 'ci', name: 'Production CI', prefix: 'sat_live_4f2a', scopes: ['read'], createdAt: new Date(), lastUsedAt: null, expiresAt: '2027-03-04' },
  { id: 'old', name: 'Legacy webhook', prefix: 'sat_live_02bd', scopes: [], createdAt: 1_760_000_000_000, revoked: true },
]
const scopes: ApiKeyScope[] = [{ id: 'read', label: 'Read', description: 'Projects and issues' }, { id: 'write', label: 'Write' }]

// @ts-expect-error: a key needs its prefix
const noPrefix: ApiKey = { id: 'x', name: 'X', scopes: [], createdAt: new Date() }

// @ts-expect-error: expiresIn is days or null, not a string
const wrongDraft: ApiKeyDraft = { name: 'X', scopes: [], expiresIn: '30' }

const ref = React.createRef<HTMLDivElement>()

export function Full() {
  const [list, setList] = React.useState(keys)
  return (
    <ApiKeys
      ref={ref}
      keys={list}
      scopes={scopes}
      title="API keys"
      description="Keys let scripts and CI act for this workspace."
      label="Workspace API keys"
      now={new Date('2026-12-13')}
      expirationOptions={[7, 30, null]}
      defaultExpiresIn={null}
      defaultScopes={['read']}
      container={null}
      onCreate={async (draft: ApiKeyDraft): Promise<ApiKeyCreated> => {
        const res = await fetch('/keys', { method: 'POST', body: JSON.stringify(draft) })
        const created = (await res.json()) as ApiKeyCreated
        setList((l) => [created.key, ...l])
        return created
      }}
      onRevoke={(id: string) => setList((l) => l.filter((k) => k.id !== id))}
      className="max-w-3xl"
      id="keys"
      aria-busy={false}
    />
  )
}

export const readOnly = <ApiKeys keys={keys} scopes={scopes} />

// @ts-expect-error: scopes are required
export const noScopes = <ApiKeys keys={keys} />

// @ts-expect-error: onCreate returns the key and its secret
export const noSecret = <ApiKeys keys={keys} scopes={scopes} onCreate={async () => ({ key: keys[0] })} />

// Pro's words join SatinLabels: one provider for both packages, typed.
export const translated = (
  <SatinLabels
    labels={{
      apiKeysCreate: 'Utwórz klucz',
      apiKeysRevokeKey: (name) => `Unieważnij ${name}`,
      apiKeysExpiresSoon: (when, days) => (days === 0 ? 'Wygasa dziś' : `Wygasa ${when}`),
      copied: 'Skopiowano',
    }}
  >
    <Full />
  </SatinLabels>
)

// @ts-expect-error: a label that carries data is a function
export const wrongLabel = <SatinLabels labels={{ apiKeysRevokeKey: 'Unieważnij' }}>{readOnly}</SatinLabels>

export const defaults: string = apiKeysLabels.apiKeysCreate

export { noPrefix, wrongDraft }
