import * as React from 'react'
import { Avatar, type AvatarTone } from '@uisatin/ui/avatar'
import { Button } from '@uisatin/ui/button'
import { DropdownMenu, DropdownMenuItem } from '@uisatin/ui/dropdown'
import { useSatinLabels } from '@uisatin/ui/labels'
import { Notification } from '@uisatin/ui/notification'
import { RelativeTime } from '@uisatin/ui/relative-time'
import { Check, MoreHoriz, Xmark } from 'iconoir-react'
import { cn } from '@uisatin/ui/lib/utils'
import { Showcase, type ShowcaseOption } from '../components/Showcase'

/**
 * The Notification page's "In a list" section: plain rows in a panel, each a link with an unread
 * dot, a RelativeTime and a ⋯ menu. Opening a row or choosing Mark as read fades its dot; the
 * close button and Dismiss take it out of the list.
 */
type Item = { id: string; title: string; description: string; initials: string; tone: AvatarTone; minutesAgo: number; unread: boolean }

const inbox: Item[] = [
  { id: 'n1', title: 'Maya Chen mentioned you', description: 'Can you check the offer letter before Thursday? Legal wants the start date fixed.', initials: 'MC', tone: 'plum', minutesAgo: 4, unread: true },
  { id: 'n2', title: 'Interview moved to Friday', description: 'Ana Ruiz, 2:30 PM with the design team', initials: 'AR', tone: 'sky', minutesAgo: 38, unread: true },
  { id: 'n3', title: 'Contract signed by Jordan Lee', description: 'Offer accepted, start date March 3', initials: 'JL', tone: 'green', minutesAgo: 150, unread: false },
]

const code = `import { Notification } from '@uisatin/ui/notification'
import { RelativeTime } from '@uisatin/ui/relative-time'
import { Button } from '@uisatin/ui/button'
import { DropdownMenu, DropdownMenuItem } from '@uisatin/ui/dropdown'
import { useSatinLabels } from '@uisatin/ui/labels'
import { Avatar } from '@uisatin/ui/avatar'
import { MoreHoriz } from 'iconoir-react'

const labels = useSatinLabels()

<ul role="list" aria-label="Notifications">
  {notifications.map((n) => (
    <li key={n.id}>
      <Notification
        variant="plain"
        media={<Avatar initials={n.initials} tone={n.tone} size={40} />}
        title={n.title}
        description={n.description}
        time={<RelativeTime at={n.at} />}
        // false keeps the dot's place, so marking it read fades it without moving the row.
        unread={!n.read}
        href={\`/inbox/\${n.id}\`}
        onClick={() => markRead(n.id)}
        actions={
          <DropdownMenu
            align="end"
            trigger={
              <Button variant="tertiary" size="xs" iconOnly aria-label={labels.moreOptions}>
                <MoreHoriz />
              </Button>
            }
          >
            <DropdownMenuItem label="Mark as read" onSelect={() => markRead(n.id)} />
            <DropdownMenuItem label="Dismiss" onSelect={() => dismiss(n.id)} />
          </DropdownMenu>
        }
        onDismiss={() => dismiss(n.id)}
      />
    </li>
  ))}
</ul>`

export const options: ShowcaseOption[] = [{ id: 'list', label: 'In a list', code }]

function Inbox() {
  const labels = useSatinLabels()
  // Times are counted back from when the demo opens, so they read "4 min ago" and so on. Read
  // from the reader's clock, so on the client only: the server's page has no times to mismatch.
  const [opened, setOpened] = React.useState<number | null>(null)
  React.useLayoutEffect(() => setOpened(Date.now()), [])
  const [items, setItems] = React.useState(inbox)
  const markRead = (id: string) => setItems((list) => list.map((n) => (n.id === id ? { ...n, unread: false } : n)))
  const dismiss = (id: string) => setItems((list) => list.filter((n) => n.id !== id))
  return (
    <div className="flex w-[400px] max-w-full flex-col items-center gap-4 px-3 py-3">
      <div className="w-full rounded-2xl border border-border-subtle bg-bg-popover p-1.5 [box-shadow:0_4px_6px_-1px_var(--effect-shadow-sm),0_2px_4px_-2px_var(--effect-shadow-sm)]">
        <ul role="list" aria-label={labels.notifications} className="m-0 flex list-none flex-col gap-0.5 p-0">
          {items.map((n) => (
            <li key={n.id}>
              <Notification
                variant="plain"
                media={<Avatar initials={n.initials} tone={n.tone} size={40} />}
                title={n.title}
                description={n.description}
                time={opened == null ? null : <RelativeTime at={opened - n.minutesAgo * 60_000} />}
                unread={n.unread}
                href={`#${n.id}`}
                onClick={(e) => {
                  // The demo stays on the page; an app follows the link.
                  e.preventDefault()
                  markRead(n.id)
                }}
                actions={
                  <DropdownMenu
                    align="end"
                    trigger={
                      <Button variant="tertiary" size="xs" iconOnly aria-label={labels.moreOptions} className="text-text-muted">
                        <MoreHoriz />
                      </Button>
                    }
                  >
                    {n.unread && <DropdownMenuItem label="Mark as read" icon={<Check />} onSelect={() => markRead(n.id)} />}
                    <DropdownMenuItem label="Dismiss" icon={<Xmark />} onSelect={() => dismiss(n.id)} />
                  </DropdownMenu>
                }
                onDismiss={() => dismiss(n.id)}
              />
            </li>
          ))}
        </ul>
        {items.length === 0 && <p className="px-3 py-6 text-center text-sm text-text-muted">No notifications</p>}
      </div>
      {/* Kept in place while hidden, so the stage's height doesn't change when it shows. */}
      <Button
        variant="secondary"
        size="xs"
        onClick={() => setItems(inbox)}
        className={cn(!(items.length < inbox.length || items.some((n, i) => n.unread !== inbox[i]?.unread)) && 'invisible')}
      >
        Reset
      </Button>
    </div>
  )
}

export default function NotificationListDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return <Showcase name="Notification list" options={options} codeHtml={codeHtml} align="top" render={() => <Inbox />} />
}
