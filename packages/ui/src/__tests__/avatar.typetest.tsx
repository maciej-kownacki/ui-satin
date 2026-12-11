/**
 * Type-checked only, never run: AvatarGroup's `max` and `stack`, with Satin's avatars and an
 * app's own avatar component around them.
 */
import { Avatar, AvatarGroup, type AvatarGroupProps, type AvatarProps } from '../components/avatar'

const Person = (props: AvatarProps) => <Avatar {...props} />

export function Stacked() {
  return (
    <AvatarGroup max={3} stack side="bottom" aria-label="Assignees">
      <Avatar initials="RC" name="Rosa Castillo" size={24} />
      <Person initials="MK" name="Maciej Kownacki" size={24} shape="rounded" />
    </AvatarGroup>
  )
}

export const props: AvatarGroupProps = { max: 0, stack: false }

// @ts-expect-error max is a number
export const wrongMax: AvatarGroupProps = { max: '3' }

// @ts-expect-error stack is a boolean
export const wrongStack: AvatarGroupProps = { stack: 'yes' }
