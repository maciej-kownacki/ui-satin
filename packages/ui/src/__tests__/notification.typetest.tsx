/**
 * Type-checked only, never run: Notification as a card and as a plain row with the list slots
 * (time, unread, href, onClick, actions), and NotificationStack.
 */
import * as React from 'react'
import { Notification, NotificationStack, type NotificationProps } from '../components/notification'
import { RelativeTime } from '../components/relative-time'

export const props: NotificationProps = {
  title: 'Maya Chen replied to your comment',
  description: 'Looks good, ship it on Thursday.',
  variant: 'plain',
  unread: false,
  time: <RelativeTime at={new Date()} />,
  href: '/inbox/42',
  onClick: (e: React.MouseEvent<HTMLElement>) => e.currentTarget.blur(),
  actions: <button type="button">More</button>,
}

export function NotificationTypes() {
  return (
    <>
      <Notification title="Report ready" ref={React.createRef<HTMLElement>()} stacked={2} onDismiss={() => {}} dismissVisibility="always" dismissLabel="Archive" />
      <Notification variant="plain" title="Interview moved" unread time="9:40 AM" onClick={() => {}} actions={null} />
      <Notification variant="card" title="Linked" href="/x" aria-describedby="note" data-testid="n" />
      <NotificationStack expanded ref={React.createRef<HTMLDivElement>()}>
        <Notification key="a" title="A" />
      </NotificationStack>
      {/* @ts-expect-error title is required */}
      <Notification variant="plain" />
      {/* @ts-expect-error the variants are card and plain */}
      <Notification title="A" variant="outline" />
      {/* @ts-expect-error unread is a boolean */}
      <Notification title="A" unread="yes" />
      {/* @ts-expect-error href is a string */}
      <Notification title="A" href={42} />
      {/* @ts-expect-error stacked is 0, 1 or 2 */}
      <Notification title="A" stacked={3} />
    </>
  )
}
