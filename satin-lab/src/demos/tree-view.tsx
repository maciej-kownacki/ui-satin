import * as React from 'react'
import { Breadcrumb } from '@uisatin/ui/breadcrumb'
import { Button } from '@uisatin/ui/button'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@uisatin/pro/resizable'
import { TreeView, type TreeNode } from '@uisatin/pro/tree-view'
import { Code, CodeBrackets, Folder, Page } from 'iconoir-react'
import { Showcase, type ShowcaseOption } from '../components/Showcase'

// ---- The Satin repo, as a file tree beside a preview of the picked file.

/** A folder: its id is its path, and its count the files somewhere under it. */
type Spec = string | [string, Spec[]]

const iconOf = (name: string) => (name.endsWith('.json') ? <CodeBrackets /> : /\.tsx?$/.test(name) ? <Code /> : <Page />)
const filesIn = (node: TreeNode): number => (node.children ? node.children.reduce((n, c) => n + filesIn(c), 0) : 1)

function build(specs: Spec[], parent = ''): TreeNode[] {
  return specs.map((spec) => {
    const [name, kids] = typeof spec === 'string' ? [spec, undefined] : spec
    const id = parent ? `${parent}/${name}` : name
    if (!kids) return { id, label: name, icon: iconOf(name) }
    const node: TreeNode = {
      id,
      label: name,
      icon: <Folder />,
      children: build(kids, id),
    }
    return { ...node, count: filesIn(node) }
  })
}

const REPO = build([
  [
    'packages',
    [
      [
        'ui',
        [
          [
            'src',
            [
              ['components', ['accordion.tsx', 'avatar.tsx', 'badge.tsx', 'button.tsx', 'checkbox.tsx', 'dialog.tsx', 'sidebar.tsx', 'tooltip.tsx']],
              ['styles', ['motion.css', 'theme.css']],
              'index.ts',
            ],
          ],
          'package.json',
        ],
      ],
      ['ui-pro', [['src', [['components', ['data-grid.tsx', 'resizable.tsx', 'tree-view.tsx']]]], 'package.json']],
    ],
  ],
  ['satin-lab', [['src', [['pages', [['components', ['button.astro', 'tree-view.astro']], 'index.astro']], 'nav.ts']]]],
  ['tokens', ['tokens.json']],
  'README.md',
])

const PREVIEW: Record<string, string> = {
  'packages/ui/src/components/button.tsx': `export function Button({ variant = 'primary', size = 'md', ...props }: ButtonProps) {
  return <button data-slot="button" className={buttonVariants({ variant, size })} {...props} />
}`,
  'packages/ui-pro/src/components/tree-view.tsx': `export function TreeView(props: TreeViewProps) {
  const entries = React.useMemo(() => index(items), [items])
  …
}`,
  'tokens/tokens.json': `{
  "bg": { "card": { "light": "{color.white}", "dark": "{color.zinc.900}" } },
  "border": { "default": { "light": "{color.zinc.200}", "dark": "{color.zinc.800}" } }
}`,
}

const repoCode = `import * as React from 'react'
import { TreeView, type TreeNode } from '@uisatin/pro/tree-view'
import { Code, Folder } from 'iconoir-react'

const files: TreeNode[] = [
  {
    id: 'packages',
    label: 'packages',
    icon: <Folder />,
    count: 18,
    children: [
      {
        id: 'packages/ui/src/components',
        label: 'components',
        icon: <Folder />,
        count: 8,
        children: [
          { id: 'packages/ui/src/components/button.tsx', label: 'button.tsx', icon: <Code /> },
          // …
        ],
      },
    ],
  },
  // …
]

export function RepoTree() {
  const [selected, setSelected] = React.useState<string | null>('packages/ui/src/components/button.tsx')
  const [expanded, setExpanded] = React.useState(['packages', 'packages/ui/src/components'])
  return (
    <TreeView
      aria-label="Files"
      items={files}
      selected={selected}
      onSelectedChange={setSelected}
      expanded={expanded}
      onExpandedChange={setExpanded}
      // Enter or a double-click: open a file, and fold or open a folder.
      onAction={(id) => (isFolder(id) ? toggle(id) : openFile(id))}
    />
  )
}`

const folders = new Set<string>()
const walk = (nodes: TreeNode[]) => nodes.forEach((n) => n.children && (folders.add(n.id), walk(n.children)))
walk(REPO)

function Repo() {
  const [selected, setSelected] = React.useState<string | null>('packages/ui/src/components/button.tsx')
  const [expanded, setExpanded] = React.useState<string[]>(['packages', 'packages/ui', 'packages/ui/src', 'packages/ui/src/components'])
  const [opened, setOpened] = React.useState<string | null>(null)
  const path = selected ? selected.split('/') : []
  const name = path[path.length - 1]
  const folder = selected ? folders.has(selected) : false
  return (
    <div className="h-[440px] w-[720px] max-w-full overflow-hidden rounded-2xl border border-border-subtle bg-bg-card">
      {/* The tree's width is the reader's: drag the handle, double-click it to put it back. */}
      <ResizablePanelGroup>
        <ResizablePanel id="files" label="Files" defaultSize="256px" minSize="184px" maxSize={60} className="bg-bg-canvas">
          <div className="h-full overflow-auto p-2">
            <TreeView
              aria-label="Satin repository"
              items={REPO}
              selected={selected}
              onSelectedChange={setSelected}
              expanded={expanded}
              onExpandedChange={setExpanded}
              onAction={(id) => {
                if (folders.has(id)) setExpanded((e) => (e.includes(id) ? e.filter((x) => x !== id) : [...e, id]))
                else setOpened(id)
              }}
            />
          </div>
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel id="preview" label="Preview" defaultSize={100} minSize="240px">
          <section aria-label="Preview" className="flex h-full min-w-0 flex-col gap-3 p-4">
            {selected ? (
              <>
                {/* One line at any width: the middle folders fold into "…", the folders left truncate, the file name last. */}
                <Breadcrumb
                  items={path.map((label) => ({ label }))}
                  maxItems={3}
                  className="min-w-0 [&>ol]:flex-nowrap [&>ol>li:has(>span)]:min-w-0 [&>ol>li>span]:block [&>ol>li>span]:truncate [&>ol>li>span]:leading-6 [&>ol>li:last-child]:shrink-0 [&>ol>li:last-child]:max-w-full"
                />
                <div className="flex items-baseline gap-2">
                  <h3 className="truncate text-base font-medium text-text-default">{name}</h3>
                  {opened === selected && <span className="text-xs text-text-muted">Open in the editor</span>}
                </div>
                {folder ? (
                  <p className="text-sm text-text-muted">A folder. Double-click it, or press Enter, to open or fold it.</p>
                ) : PREVIEW[selected] ? (
                  <pre className="min-h-0 overflow-auto rounded-lg bg-bg-muted p-3 font-mono text-xs leading-5 text-text-default">
                    {PREVIEW[selected]}
                  </pre>
                ) : (
                  <p className="text-sm text-text-muted">No preview for this file. Double-click it, or press Enter, to open it.</p>
                )}
              </>
            ) : (
              <p className="text-sm text-text-muted">Pick a file to preview it.</p>
            )}
          </section>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  )
}

// ---- Choose folders to sync: a checkbox per row, partly checked folders.

const DRIVE: TreeNode[] = build([
  [
    'Clients',
    [
      ['Northwind', ['Contract 2026.pdf', 'Kickoff notes.md', 'Invoice 4821.pdf']],
      ['Quanta', ['Proposal v3.pdf', 'Brand guide.pdf']],
    ],
  ],
  ['Design', [['Satin', ['Tokens.json', 'Components.fig', 'Icons.fig']], ['Brand', ['Logo.svg', 'Colours.pdf']]]],
  ['Photos', ['Offsite 01.jpg', 'Offsite 02.jpg', 'Team.jpg']],
  'Notes.md',
]).map(function strip(n): TreeNode {
  // Folders and files only: no file icons here, the checkbox leads the row.
  return {
    ...n,
    icon: n.children ? <Folder /> : undefined,
    children: n.children?.map(strip),
  }
})

const driveFolders = new Set<string>()
const walkDrive = (nodes: TreeNode[]) => nodes.forEach((n) => n.children && (driveFolders.add(n.id), walkDrive(n.children)))
walkDrive(DRIVE)

const syncCode = `import * as React from 'react'
import { TreeView } from '@uisatin/pro/tree-view'

export function SyncFolders() {
  // Every checked id: files, and folders whose files are all checked.
  const [selected, setSelected] = React.useState<string[]>(['Design/Satin'])
  const folders = selected.filter(isFolder).length
  const files = selected.length - folders
  return (
    <section aria-labelledby="sync-title">
      <h3 id="sync-title">Choose folders to sync</h3>
      <TreeView
        aria-labelledby="sync-title"
        selectionMode="multiple"
        items={drive}
        selected={selected}
        onSelectedChange={setSelected}
        defaultExpanded={['Clients', 'Design']}
      />
      <p aria-live="polite">{folders} folders, {files} files selected</p>
    </section>
  )
}`

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

function Sync() {
  const [selected, setSelected] = React.useState<string[]>(['Design/Satin', 'Design/Satin/Tokens.json', 'Design/Satin/Components.fig', 'Design/Satin/Icons.fig', 'Clients/Northwind/Contract 2026.pdf'])
  const folderCount = selected.filter((id) => driveFolders.has(id)).length
  const fileCount = selected.length - folderCount
  const titleId = React.useId()
  return (
    <section aria-labelledby={titleId} className="flex w-[360px] max-w-full flex-col overflow-hidden rounded-2xl border border-border-subtle bg-bg-card">
      <div className="flex flex-col gap-0.5 px-4 pt-4 pb-2">
        <h3 id={titleId} className="text-base font-medium text-text-default">
          Choose folders to sync
        </h3>
        <p className="text-sm text-text-muted">Checked folders stay on this computer.</p>
      </div>
      <div className="h-[296px] overflow-auto px-2">
        <TreeView aria-labelledby={titleId} selectionMode="multiple" items={DRIVE} selected={selected} onSelectedChange={setSelected} defaultExpanded={['Clients', 'Clients/Northwind', 'Design']} />
      </div>
      <div className="flex items-center gap-3 border-t border-border-subtle px-4 py-3">
        <p aria-live="polite" className="me-auto text-sm text-text-muted">
          {plural(folderCount, 'folder')}, {plural(fileCount, 'file')} selected
        </p>
        <Button size="md" disabled={!selected.length}>
          Sync
        </Button>
      </div>
    </section>
  )
}

export const options: ShowcaseOption[] = [{ id: 'repo', label: 'File tree', code: repoCode }]
export const syncOptions: ShowcaseOption[] = [{ id: 'sync', label: 'Multiple', code: syncCode }]

export default function TreeViewDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return <Showcase name="Tree view" options={options} codeHtml={codeHtml} render={() => <Repo />} />
}

export function TreeViewSyncDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return <Showcase name="Tree view sync" options={syncOptions} codeHtml={codeHtml} render={() => <Sync />} />
}
