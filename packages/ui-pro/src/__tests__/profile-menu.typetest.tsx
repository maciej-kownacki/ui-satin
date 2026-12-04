/* Type test, never run: ProfileMenu's props and ProfileMenuItem's. */
import * as React from 'react'
import { ProfileMenu, ProfileMenuItem, type ProfileMenuProps, type ProfileMenuTheme } from '../components/profile-menu'

const ref = React.createRef<HTMLDivElement>()

export const props: ProfileMenuProps = { trigger: <button />, user: { name: 'Rajesh Kumar' } }

export const full = (
  <ProfileMenu
    ref={ref}
    trigger={<button />}
    user={{ name: 'Rajesh Kumar', email: 'rajesh@satin.dev', avatar: <img alt="" src="/rajesh.png" /> }}
    workspaces={[{ id: 'a', name: 'Company inc', logo: <svg />, badges: <span>Trial</span> }]}
    onWorkspaceSelect={(id: string) => id}
    theme="dark"
    onThemeChange={(theme: ProfileMenuTheme) => theme}
    tips={['One', <b key="two">Two</b>]}
    tipInterval={4000}
    onTipsDismiss={() => {}}
    side="right"
    align="end"
    modal={false}
  >
    <ProfileMenuItem label="Sign out" icon={<svg />} onSelect={(e) => e.preventDefault()} disabled />
  </ProfileMenu>
)

// @ts-expect-error a user needs a name
export const noName = <ProfileMenu trigger={<button />} user={{ email: 'x@y.z' }} />

// @ts-expect-error only light and dark
export const sepia = <ProfileMenu trigger={<button />} user={{ name: 'R' }} theme="sepia" />

// @ts-expect-error a row's label is a string, for typeahead
export const nodeLabel = <ProfileMenuItem label={<b>Sign out</b>} />
