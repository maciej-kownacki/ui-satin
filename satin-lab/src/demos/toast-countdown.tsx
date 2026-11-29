import * as React from 'react'
import { Avatar, Badge, Button, cn, type AvatarTone } from '@uisatin/ui'
import { Toaster, toast } from '@uisatin/ui/toast'
import { Showcase, combos, comboId, type ShowcaseControl, type ShowcaseOption } from '../components/Showcase'
import { setup } from './toast'

/* Undo countdown: rejecting a candidate. */

type Candidate = { id: string; name: string; initials: string; tone: AvatarTone; role: string }

const candidates: Candidate[] = [
  { id: 'maya', name: 'Maya Chen', initials: 'MC', tone: 'sky', role: 'Product designer' },
  { id: 'tomas', name: 'Tomás Ruiz', initials: 'TR', tone: 'green', role: 'Frontend engineer' },
  { id: 'ines', name: 'Inês Duarte', initials: 'ID', tone: 'plum', role: 'Design researcher' },
]

export const controls: ShowcaseControl[] = [{ id: 'countdown', label: 'Countdown', type: 'switch', default: 'on' }]

function countdownCode(v: Record<string, string>) {
  const countdown = v.countdown === 'on'
  return `${setup}
function reject(candidate: Candidate) {
  setStage(candidate.id, 'rejected')
  toast('Candidate rejected', {
    description: \`\${candidate.name} · \${candidate.role}\`,
    // Screen readers hear this instead of the button, which they may not reach in time.
    action: { label: 'Undo', altText: 'Undo with Ctrl+Z', onClick: () => setStage(candidate.id, 'screening') },
    duration: 5000,${countdown ? '\n    countdown: true,' : ''}
  })
}`
}

export const options: ShowcaseOption[] = combos(controls).map((v) => ({
  id: comboId(controls, v),
  label: v.countdown === 'on' ? 'Undo countdown' : 'No countdown',
  code: countdownCode(v),
}))

const editable = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))

/**
 * Three candidates in screening. Reject one and a toast offers Undo for 5 s, its bar draining
 * along the bottom; hovering or focusing the toast stops it. Ctrl+Z (⌘Z) undoes the last
 * rejection too, as the action's altText tells screen readers.
 */
function CountdownPreview({ v }: { v: Record<string, string> }) {
  const [rejected, setRejected] = React.useState<string[]>([])

  const restore = React.useCallback((id: string) => {
    setRejected((r) => r.filter((x) => x !== id))
    toast.dismiss(`reject-${id}`)
  }, [])

  const reject = (c: Candidate) => {
    setRejected((r) => [...r.filter((x) => x !== c.id), c.id])
    toast('Candidate rejected', {
      id: `reject-${c.id}`,
      description: `${c.name} · ${c.role}`,
      action: { label: 'Undo', altText: 'Undo with Ctrl+Z', onClick: () => restore(c.id) },
      duration: 5000,
      countdown: v.countdown === 'on',
    })
  }

  // The keyboard way the altText promises: the last rejection comes back.
  const last = rejected[rejected.length - 1]
  React.useEffect(() => {
    if (!last) return
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'z' || editable(e.target)) return
      e.preventDefault()
      restore(last)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [last, restore])

  React.useEffect(() => () => toast.dismiss(), [])

  // The list on top, the toasts rising from the bottom of this box, so they never cover a row.
  return (
    <div className="relative flex h-[320px] w-[397px] max-w-full flex-col">
      <div className="rounded-xl border border-border-subtle bg-bg-card">
        <div className="flex h-11 items-center justify-between border-b border-border-subtle ps-4 pe-2">
          <span className="text-sm font-medium text-text-default">Screening</span>
          {rejected.length ? (
            <Button variant="tertiary" size="xs" onClick={() => rejected.forEach(restore)}>
              Reset
            </Button>
          ) : (
            <span className="pe-2 text-sm text-text-muted">{candidates.length} candidates</span>
          )}
        </div>
        <ul className="flex flex-col">
          {candidates.map((c, i) => {
            const out = rejected.includes(c.id)
            return (
              <li key={c.id} className={cn('flex h-14 items-center gap-3 ps-4 pe-3', i > 0 && 'border-t border-border-subtle')}>
                <Avatar initials={c.initials} tone={c.tone} size={32} />
                <span className="flex min-w-0 flex-1 flex-col text-sm">
                  <span className={cn('truncate font-medium', out ? 'text-text-muted line-through' : 'text-text-default')}>{c.name}</span>
                  <span className="truncate text-text-muted">{c.role}</span>
                </span>
                {out ? (
                  <Badge tone="red" size="sm">
                    Rejected
                  </Badge>
                ) : (
                  <Button variant="secondary" size="xs" onClick={() => reject(c)} aria-label={`Reject ${c.name}`}>
                    Reject
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
      </div>
      <Toaster className="absolute right-0 bottom-0 left-0 w-full max-w-full" />
    </div>
  )
}

export default function ToastCountdownDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return (
    <Showcase
      name="Undo countdown"
      options={options}
      codeHtml={codeHtml}
      controls={controls}
      render={(id, v) => <CountdownPreview key={id} v={v} />}
    />
  )
}
