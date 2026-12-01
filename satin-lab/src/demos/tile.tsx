import { Label, RssFeed, Github } from 'iconoir-react'
import { Badge } from '@uisatin/ui/badge'
import { Tile } from '@uisatin/ui/tile'
import { Showcase, combos, comboId, type ShowcaseControl, type ShowcaseOption } from '../components/Showcase'

// The sources an agent reads from, as a workspace's settings would list them.
export const controls: ShowcaseControl[] = [
  { id: 'badge', label: 'Badge', type: 'switch', default: 'on' },
  { id: 'description', label: 'Description', type: 'switch', default: 'on' },
  { id: 'action', label: 'Action', default: 'link', items: [{ value: 'none', label: 'None' }, { value: 'link', label: 'Link' }, { value: 'button', label: 'Button' }] },
]

const sources = [
  {
    icon: <RssFeed />,
    iconName: 'RssFeed',
    title: 'Changelog feed',
    description: 'New posts from the product blog, read every hour.',
    tone: 'amber' as const,
    team: 'Marketing',
    href: '#changelog-feed',
  },
  {
    icon: <Github />,
    iconName: 'Github',
    title: 'Release notes',
    description: 'Tagged releases from the main repository, as they ship.',
    tone: 'brand' as const,
    team: 'Engineering',
    href: '#release-notes',
  },
]

function code(v: Record<string, string>) {
  const s = sources[0]
  const attrs = [
    `  icon={<${s.iconName} />}`,
    `  title="${s.title}"`,
    v.description === 'on' && `  description="${s.description}"`,
    v.badge === 'on' &&
      `  badge={
    <Badge tone="${s.tone}">
      <Label />
      ${s.team}
    </Badge>
  }`,
    v.action === 'link' && `  href="/sources/changelog-feed"`,
    v.action === 'button' && `  onClick={() => openSource('changelog-feed')}`,
  ]
    .filter(Boolean)
    .join('\n')
  return `import { ${v.badge === 'on' ? 'Label, ' : ''}${s.iconName} } from 'iconoir-react'
${v.badge === 'on' ? `import { Badge } from '@uisatin/ui/badge'\n` : ''}import { Tile } from '@uisatin/ui/tile'

<Tile
${attrs}
/>`
}

export const options: ShowcaseOption[] = combos(controls).map((v) => ({
  id: comboId(controls, v),
  label: [v.badge === 'on' ? 'Badge' : 'No badge', v.description === 'on' ? 'Description' : 'No description', { none: 'Static', link: 'Link', button: 'Button' }[v.action]].join(' · '),
  code: code(v),
}))

export default function TileDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return (
    <Showcase
      name="Tile"
      options={options}
      codeHtml={codeHtml}
      controls={controls}
      render={(_id, v) => (
        <ul aria-label="Sources" className="m-0 grid list-none grid-cols-1 gap-2.5 p-0 sm:grid-cols-[repeat(2,252px)]">
          {sources.map((s) => (
            <li key={s.title} className="flex">
              <Tile
                className="flex-1"
                icon={s.icon}
                title={s.title}
                description={v.description === 'on' ? s.description : undefined}
                badge={
                  v.badge === 'on' ? (
                    <Badge tone={s.tone}>
                      <Label />
                      {s.team}
                    </Badge>
                  ) : undefined
                }
                href={v.action === 'link' ? s.href : undefined}
                onClick={v.action === 'button' ? () => {} : undefined}
              />
            </li>
          ))}
        </ul>
      )}
    />
  )
}
