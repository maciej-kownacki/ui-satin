import * as React from 'react'
import { Refresh } from 'iconoir-react'
import { SortableList, SortableListItem } from '@uisatin/pro/sortable-list'
import { Button } from '@uisatin/ui/button'
import { Card } from '@uisatin/ui/card'
import { Dot, type DotTone } from '@uisatin/ui/dot'
import { Switch } from '@uisatin/ui/switch'
import { Showcase, type ShowcaseOption } from '../components/Showcase'

// ---- An admin setting up Acme's hiring pipeline: six stages in the order candidates move through
// them, each with its candidate count and whether the board shows it. Drag a stage by its handle,
// tap the handle for Move up / down / to top / to bottom, or pick it up with Space. Under the card
// the order as the app has it, and Reset order, which does nothing until the order changes. On a
// phone the counts go under the stage names (SortableListItem's narrow layout) and Reset order
// under the readout.
// Beside it the sidebar's items, a plain list the whole row drags.

type Stage = { id: string; label: string; candidates: number; tone: DotTone }

const STAGES: Stage[] = [
  { id: 'applied', label: 'Applied', candidates: 48, tone: 'sky' },
  { id: 'screening', label: 'Screening', candidates: 12, tone: 'sky' },
  { id: 'phone', label: 'Phone interview', candidates: 9, tone: 'plum' },
  { id: 'technical', label: 'Technical interview', candidates: 6, tone: 'plum' },
  { id: 'onsite', label: 'Onsite', candidates: 3, tone: 'fuchsia' },
  { id: 'offer', label: 'Offer', candidates: 1, tone: 'green' },
]

const SIDEBAR = [
  { id: 'home', label: 'Home' },
  { id: 'inbox', label: 'Inbox' },
  { id: 'projects', label: 'Projects' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'reports', label: 'Reports' },
]

const candidates = (n: number) => `${n} ${n === 1 ? 'candidate' : 'candidates'}`

const code = `import { SortableList, SortableListItem } from '@uisatin/pro/sortable-list'
import { Dot } from '@uisatin/ui/dot'
import { Switch } from '@uisatin/ui/switch'

// The order is the app's: onReorder runs once per drop or menu move.
export function Pipeline({ stages, setStages, visible, setVisible }: PipelineProps) {
  return (
    <SortableList
      aria-label="Hiring pipeline"
      items={stages}
      onReorder={(next) => setStages(next)}
      getItemLabel={(stage) => stage.label}
      renderItem={(stage) => (
        <SortableListItem
          media={<Dot tone={stage.tone} />}
          title={stage.label}
          meta={\`\${stage.candidates} candidates\`}
          actions={
            <Switch
              aria-label={\`Show \${stage.label} on the board\`}
              checked={visible[stage.id]}
              onCheckedChange={(on) => setVisible({ ...visible, [stage.id]: on })}
            />
          }
        />
      )}
    />
  )
}

// A plain list: rows show their label, and with handle={false} the whole row drags.
export function SidebarItems({ items, setItems }: SidebarProps) {
  return <SortableList aria-label="Sidebar items" items={items} onReorder={setItems} handle={false} />
}`

export const options: ShowcaseOption[] = [{ id: 'pipeline', label: 'Hiring pipeline', code }]

function Preview() {
  const [stages, setStages] = React.useState(STAGES)
  const [visible, setVisible] = React.useState<Record<string, boolean>>(() => Object.fromEntries(STAGES.map((s) => [s.id, s.id !== 'onsite'])))
  const [sidebar, setSidebar] = React.useState(SIDEBAR)
  const unchanged = stages.every((s, i) => s.id === STAGES[i].id)

  return (
    <div className="flex w-full flex-col items-center gap-6 md:flex-row md:items-start md:justify-center">
      <div className="@container flex w-[405px] max-w-full flex-col gap-3">
        <Card title="Hiring pipeline" description="The stages candidates move through, in order." className="w-full">
          <SortableList
            aria-label="Hiring pipeline"
            items={stages}
            onReorder={setStages}
            renderItem={(stage) => (
              <SortableListItem
                media={<Dot tone={stage.tone} />}
                title={stage.label}
                meta={candidates(stage.candidates)}
                actions={
                  <Switch
                    aria-label={`Show ${stage.label} on the board`}
                    checked={visible[stage.id]}
                    onCheckedChange={(on) => setVisible((v) => ({ ...v, [stage.id]: on }))}
                  />
                }
              />
            )}
          />
        </Card>
        {/* Narrow, Reset order goes under the readout, so the order keeps the full width. */}
        <div className="flex items-start justify-between gap-3 @max-[399px]:flex-col @max-[399px]:gap-2">
          <p className="min-w-0 text-sm leading-5 text-text-muted">
            <span className="font-medium text-text-default">Order: </span>
            {stages.map((s) => s.label).join(', ')}
          </p>
          <Button size="xs" variant="secondary" aria-disabled={unchanged} onClick={() => !unchanged && setStages(STAGES)} className="shrink-0">
            <Refresh aria-hidden />
            Reset order
          </Button>
        </div>
      </div>
      <Card title="Sidebar items" size="sm" className="w-60">
        <SortableList aria-label="Sidebar items" items={sidebar} onReorder={setSidebar} handle={false} />
      </Card>
    </div>
  )
}

export default function SortableListDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return <Showcase name="Sortable list" options={options} codeHtml={codeHtml} align="top" render={() => <Preview />} />
}
