/* Type test, never run: Tree view's nodes, its two selection modes as a union, controlled and uncontrolled, and its ref. */
import * as React from 'react'
import { TreeView, type TreeNode, type TreeViewMultipleProps, type TreeViewProps, type TreeViewSingleProps } from '../components/tree-view'

const items: TreeNode[] = [
  {
    id: 'src',
    label: 'src',
    icon: <svg />,
    count: 2,
    trailing: <span>M</span>,
    children: [
      { id: 'a', label: <b>a.ts</b>, textValue: 'a.ts' },
      { id: 'b', label: 'b.ts', disabled: true },
    ],
  },
]
// @ts-expect-error: a node needs an id
const noId: TreeNode = { label: 'x' }

const ref = React.createRef<HTMLUListElement>()

export function Single() {
  const [selected, setSelected] = React.useState<string | null>(null)
  const [expanded, setExpanded] = React.useState<string[]>(['src'])
  return (
    <TreeView
      ref={ref}
      aria-label="Files"
      items={items}
      selected={selected}
      onSelectedChange={(id: string | null) => setSelected(id)}
      expanded={expanded}
      onExpandedChange={setExpanded}
      onAction={(id: string) => id}
      guides={false}
      className="w-64"
    />
  )
}

export function Multiple() {
  const [selected, setSelected] = React.useState<string[]>([])
  return <TreeView aria-labelledby="sync" selectionMode="multiple" items={items} selected={selected} onSelectedChange={setSelected} defaultExpanded={['src']} />
}

export const uncontrolledSingle = <TreeView aria-label="Files" selectionMode="single" items={items} defaultSelected="a" />
export const uncontrolledMultiple = <TreeView aria-label="Files" selectionMode="multiple" items={items} defaultSelected={['a']} />

// @ts-expect-error: single takes one id, not a list
export const singleWithList = <TreeView aria-label="Files" items={items} selected={['a']} />
// @ts-expect-error: multiple takes a list
export const multipleWithId = <TreeView aria-label="Files" selectionMode="multiple" items={items} selected="a" />
// @ts-expect-error: a multiple tree hands back a list
export const multipleHandler = <TreeView aria-label="Files" selectionMode="multiple" items={items} onSelectedChange={(id: string | null) => id} />
// @ts-expect-error: no such mode
export const noneMode = <TreeView aria-label="Files" selectionMode="none" items={items} />
// @ts-expect-error: items are required
export const noItems = <TreeView aria-label="Files" />
// @ts-expect-error: children come from items
export const withChildren = <TreeView aria-label="Files" items={items}>x</TreeView>

const single: TreeViewSingleProps = { items }
const multiple: TreeViewMultipleProps = { items, selectionMode: 'multiple' }
const either: TreeViewProps[] = [single, multiple]

void noId
void either
