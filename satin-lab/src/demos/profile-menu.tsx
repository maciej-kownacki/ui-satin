import * as React from 'react'
import { Badge } from '@uisatin/ui/badge'
import { Kbd } from '@uisatin/ui/kbd'
import { ProfileMenu, ProfileMenuItem, type ProfileMenuTheme } from '@uisatin/pro/profile-menu'
import { Group, HelpCircle, LogOut, Settings } from 'iconoir-react'
import { Showcase, combos, comboId, type ShowcaseControl, type ShowcaseOption } from '../components/Showcase'

// Two fictional company marks, from the uiKit profile menu (4436:11592).
const CubeMark = () => (
  <svg width="13" height="15" viewBox="0 0 12.6667 14.6667" fill="currentColor" className="text-text-default" aria-hidden>
    <path d="M6.5885 0.482634C6.42015 0.448011 6.24652 0.448011 6.07817 0.482634C5.88357 0.522657 5.70964 0.620077 5.57136 0.697528L5.53367 0.718583L0.847177 3.32219C0.83422 3.32939 0.820869 3.33674 0.807189 3.34428C0.660811 3.4249 0.476762 3.52628 0.335423 3.67965C0.213225 3.81225 0.120749 3.96942 0.0641785 4.14063C-0.00125328 4.33867 -0.000487751 4.54879 0.000121053 4.7159C0.000177963 4.73152 0.000233474 4.74676 0.000233474 4.76158V9.90223C0.000233474 9.91705 0.000177963 9.93229 0.000121053 9.94791C-0.000487751 10.115 -0.00125328 10.3251 0.0641785 10.5232C0.120749 10.6944 0.213226 10.8516 0.335423 10.9842C0.476762 11.1375 0.660812 11.2389 0.80719 11.3195C0.82087 11.3271 0.834221 11.3344 0.847177 11.3416L5.53367 13.9452L5.57137 13.9663C5.70965 14.0437 5.88357 14.1412 6.07817 14.1812C6.24652 14.2158 6.42015 14.2158 6.5885 14.1812C6.7831 14.1412 6.95703 14.0437 7.09531 13.9663L7.133 13.9452L11.8195 11.3416C11.8252 11.3384 11.831 11.3352 11.8369 11.332C11.8443 11.3279 11.8518 11.3237 11.8595 11.3195C12.0059 11.2389 12.1899 11.1375 12.3312 10.9842C12.4534 10.8516 12.5459 10.6944 12.6025 10.5232C12.6679 10.3251 12.6672 10.115 12.6665 9.94791C12.6665 9.93229 12.6664 9.91705 12.6664 9.90223V4.76158C12.6664 4.74676 12.6665 4.73152 12.6665 4.71591C12.6672 4.54879 12.6679 4.33867 12.6025 4.14063C12.5459 3.96942 12.4534 3.81225 12.3312 3.67965C12.1899 3.52627 12.0059 3.4249 11.8595 3.34427L11.859 3.34399C11.8455 3.33656 11.8323 3.3293 11.8195 3.32219L7.133 0.718582L7.0953 0.697526C6.95703 0.620076 6.7831 0.522657 6.5885 0.482634ZM6.1488 1.82581C6.24477 1.77249 6.29376 1.74555 6.33031 1.72792L6.33333 1.72647L6.33636 1.72792C6.37291 1.74555 6.4219 1.77249 6.51787 1.82581L10.729 4.16534L6.33331 6.60741L1.93762 4.16535L6.1488 1.82581ZM1.26685 5.24167L5.70001 7.70453L5.70002 12.5887L1.4623 10.2344C1.361 10.1781 1.30928 10.1491 1.273 10.126L1.26993 10.124L1.2697 10.1204C1.26712 10.0774 1.26685 10.0181 1.26685 9.90223V5.24167Z" fillRule="evenodd" clipRule="evenodd" />
  </svg>
)
const SunMark = () => (
  <svg width="15" height="15" viewBox="0 0 14.6667 14.6667" fill="#FF4405" aria-hidden>
    <path d="M9.08979 0.707231L7.68287 0.330241L6.49723 4.75513L5.42681 0.76031L4.01985 1.1373L5.17637 5.4534L2.29575 2.5728L1.26579 3.60276L4.42547 6.76246L0.490596 5.7081L0.113607 7.11503L4.41295 8.26704C4.36373 8.05473 4.33768 7.83352 4.33768 7.60622C4.33768 5.99732 5.64194 4.69306 7.25084 4.69306C8.85974 4.69306 10.164 5.99732 10.164 7.60622C10.164 7.83205 10.1383 8.05191 10.0897 8.26297L13.997 9.30991L14.3739 7.90299L10.0575 6.7464L13.9926 5.69197L13.6156 4.28504L9.29938 5.44156L12.18 2.56098L11.15 1.53102L8.03419 4.64688L9.08979 0.707231Z" /><path d="M10.0856 8.27935C9.96493 8.78932 9.71026 9.24746 9.36084 9.61452L12.1915 12.4452L13.2215 11.4153L10.0856 8.27935Z" /><path d="M9.33226 9.64411C8.97862 10.0053 8.53171 10.2748 8.03054 10.4138L9.06057 14.2578L10.4675 13.8808L9.33226 9.64411Z" /><path d="M7.97799 10.4278C7.74547 10.4876 7.50176 10.5194 7.2506 10.5194C6.98152 10.5194 6.72095 10.4829 6.47359 10.4146L5.44263 14.2622L6.84955 14.6392L7.97799 10.4278Z" /><path d="M6.42384 10.4004C5.93032 10.2546 5.49136 9.98161 5.14494 9.61938L2.30731 12.457L3.33726 13.487L6.42384 10.4004Z" /><path d="M5.12156 9.5943C4.78108 9.22978 4.53307 8.77776 4.41502 8.27566L0.494954 9.32604L0.871942 10.733L5.12156 9.5943Z" />
  </svg>
)

const tips = [
  <>
    Press <Kbd>⌘</Kbd> <Kbd>K</Kbd> to open the search bar
  </>,
  <>
    Press <Kbd>C</Kbd> to create a new task
  </>,
  <>
    Press <Kbd>?</Kbd> to see every shortcut
  </>,
]

// The parts a profile menu may leave out; the person and the rows are always there.
export const controls: ShowcaseControl[] = [
  { id: 'workspaces', label: 'Workspaces', type: 'switch', default: 'on' },
  { id: 'theme', label: 'Theme', type: 'switch', default: 'on' },
  { id: 'tips', label: 'Tips', type: 'switch', default: 'on' },
]

const on = (v: Record<string, string>, id: string) => v[id] === 'on'

function code(v: Record<string, string>) {
  const props = [
    `  user={{ name: 'Rajesh Kumar', email: 'rajesh@satin.dev', avatar: <img src={rajesh} alt="" /> }}`,
    on(v, 'workspaces') &&
      `  workspaces={[
    { id: 'company', name: 'Company inc', logo: <CompanyLogo />, badges: <Badge size="sm">Trial</Badge> },
    {
      id: 'designed',
      name: 'Designed',
      logo: <DesignedLogo />,
      badges: (
        <>
          <Badge size="sm"><Group />12</Badge>
          <Badge size="sm" tone="green">Pro</Badge>
        </>
      ),
    },
  ]}
  onWorkspaceSelect={switchWorkspace}`,
    on(v, 'theme') && `  theme={theme}\n  onThemeChange={setTheme}`,
    on(v, 'tips') &&
      `  tips={[
    <>Press <Kbd>⌘</Kbd> <Kbd>K</Kbd> to open the search bar</>,
    <>Press <Kbd>C</Kbd> to create a new task</>,
    <>Press <Kbd>?</Kbd> to see every shortcut</>,
  ]}
  onTipsDismiss={hideTips}`,
  ].filter(Boolean)
  const icons = [...(on(v, 'workspaces') ? ['Group'] : []), 'HelpCircle', 'LogOut', 'Settings']
  return `import { Avatar } from '@uisatin/ui/avatar'
import { Button } from '@uisatin/ui/button'
${on(v, 'workspaces') ? "import { Badge } from '@uisatin/ui/badge'\n" : ''}${on(v, 'tips') ? "import { Kbd } from '@uisatin/ui/kbd'\n" : ''}import { ProfileMenu, ProfileMenuItem } from '@uisatin/pro/profile-menu'
import { ${icons.join(', ')} } from 'iconoir-react'

<ProfileMenu
  trigger={
    <Button variant="tertiary" iconOnly aria-label="Your account">
      <Avatar initials="RK" size={24} />
    </Button>
  }
${props.join('\n')}
>
  <ProfileMenuItem icon={<HelpCircle />} label="Help centre" onSelect={openHelp} />
  <ProfileMenuItem icon={<Settings />} label="Account settings" onSelect={openSettings} />
  <ProfileMenuItem icon={<LogOut />} label="Sign out" onSelect={signOut} />
</ProfileMenu>`
}

export const options: ShowcaseOption[] = combos(controls).map((v) => ({
  id: comboId(controls, v),
  label: [
    on(v, 'workspaces') ? 'Workspaces' : 'No workspaces',
    on(v, 'theme') ? 'Theme' : 'No theme',
    on(v, 'tips') ? 'Tips' : 'No tips',
  ].join(' · '),
  code: code(v),
}))

/**
 * The menu alone, as on the Dropdown page: it stays open (non-modal, so the docs page keeps
 * scrolling) and portals into the stage, hung from an empty anchor where the trigger would be.
 */
function Preview({ v }: { v: Record<string, string> }) {
  const [stage, setStage] = React.useState<HTMLDivElement | null>(null)
  const [theme, setTheme] = React.useState<ProfileMenuTheme>('light')
  const [showTips, setShowTips] = React.useState(true)
  // Opening on mount pulls focus into the menu; hand it back to where it was.
  const before = React.useRef<Element | null>(null)
  if (before.current === null && typeof document !== 'undefined') before.current = document.activeElement
  React.useEffect(() => {
    if (!stage) return
    const onFocus = (e: FocusEvent) => {
      const prev = before.current
      if (prev instanceof HTMLElement && prev !== document.body && prev.isConnected) {
        prev.focus({ preventScroll: true })
        return
      }
      ;(e.target as HTMLElement).blur()
      document.body.tabIndex = -1
      document.body.focus({ preventScroll: true })
      document.body.removeAttribute('tabindex')
    }
    stage.addEventListener('focusin', onFocus, { once: true })
    return () => stage.removeEventListener('focusin', onFocus)
  }, [stage])

  // Room for the open menu, measured from the menu itself (tips change its height).
  const boxRef = React.useRef<HTMLDivElement>(null)
  const [height, setHeight] = React.useState(420)
  React.useEffect(() => {
    if (!stage) return
    let resize: ResizeObserver | undefined
    const fit = (menu: Element) => {
      const box = boxRef.current
      if (box) setHeight(Math.ceil(menu.getBoundingClientRect().bottom - box.getBoundingClientRect().top))
    }
    const watch = (menu: Element) => {
      fit(menu)
      menu.addEventListener('animationend', () => fit(menu), { once: true })
      resize = new ResizeObserver(() => fit(menu))
      resize.observe(menu)
    }
    const found = stage.querySelector('[role="menu"]')
    const added = new MutationObserver(() => {
      const menu = stage.querySelector('[role="menu"]')
      if (menu) {
        added.disconnect()
        watch(menu)
      }
    })
    if (found) watch(found)
    else added.observe(stage, { childList: true, subtree: true })
    return () => {
      added.disconnect()
      resize?.disconnect()
    }
  }, [stage])

  return (
    <div ref={boxRef} className="flex w-[255px] flex-col items-stretch" style={{ height }}>
      <div ref={setStage} className="pointer-events-none absolute inset-0 z-10" />
      {stage && (
        <ProfileMenu
          container={stage}
          open
          modal={false}
          sideOffset={0}
          aria-label="Your account"
          onFocusOutside={(e) => e.preventDefault()}
          trigger={<span aria-hidden tabIndex={-1} className="pointer-events-none block h-0 w-full outline-none focus-visible:shadow-none" />}
          user={{ name: 'Rajesh Kumar', email: 'rajesh@satin.dev', avatar: <img src="/people/rajesh.png" alt="" /> }}
          workspaces={
            on(v, 'workspaces')
              ? [
                  { id: 'company', name: 'Company inc', logo: <CubeMark />, badges: <Badge size="sm">Trial</Badge> },
                  {
                    id: 'designed',
                    name: 'Designed',
                    logo: <SunMark />,
                    badges: (
                      <>
                        <Badge size="sm">
                          <Group />
                          12
                        </Badge>
                        <Badge size="sm" tone="green">
                          Pro
                        </Badge>
                      </>
                    ),
                  },
                ]
              : undefined
          }
          theme={theme}
          onThemeChange={on(v, 'theme') ? setTheme : undefined}
          tips={on(v, 'tips') && showTips ? tips : undefined}
          onTipsDismiss={() => setShowTips(false)}
        >
          <ProfileMenuItem icon={<HelpCircle />} label="Help centre" />
          <ProfileMenuItem icon={<Settings />} label="Account settings" />
          <ProfileMenuItem icon={<LogOut />} label="Sign out" />
        </ProfileMenu>
      )}
    </div>
  )
}

export default function ProfileMenuDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return <Showcase name="Profile menu" options={options} codeHtml={codeHtml} controls={controls} render={(id, v) => <Preview key={id} v={v} />} />
}
