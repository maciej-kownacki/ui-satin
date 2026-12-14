/* Type test, never run: Sortable list's generic items, onReorder's details, renderItem, the item parts, its labels and its ref. */
import * as React from 'react'
import { SatinLabels } from '@uisatin/ui/labels'
import {
  SortableList,
  SortableListItem,
  sortableListLabels,
  type SortableListItemProps,
  type SortableListProps,
  type SortableListReorderDetails,
  type SortableListRenderState,
} from '../components/sortable-list'

type Stage = { id: string; name: string; candidates: number }
const stages: Stage[] = [{ id: 'applied', name: 'Applied', candidates: 48 }]
const ref = React.createRef<HTMLOListElement>()

export function Rich() {
  const [items, setItems] = React.useState(stages)
  return (
    <SortableList
      ref={ref}
      aria-label="Hiring pipeline"
      items={items}
      onReorder={(next: Stage[], details: SortableListReorderDetails) => {
        setItems(next)
        return [details.id, details.from, details.to]
      }}
      getItemLabel={(stage) => stage.name}
      renderItem={(stage, state: SortableListRenderState) => (
        <SortableListItem title={stage.name} meta={`${stage.candidates} candidates`} description={state.dragging ? 'Moving' : undefined} actions={<button>Edit</button>} />
      )}
      handle={false}
      className="w-80"
    />
  )
}

export function Simple() {
  return <SortableList aria-label="Sidebar" items={[{ id: 'home', label: 'Home' }]} disabled />
}

export function Errors() {
  return (
    <>
      {/* @ts-expect-error items need an id */}
      <SortableList items={[{ label: 'Home' }]} />
      {/* @ts-expect-error renderItem gets the item's own type */}
      <SortableList items={stages} renderItem={(stage) => stage.missing} />
      {/* @ts-expect-error title is required */}
      <SortableListItem meta="12" />
    </>
  )
}

export const props: SortableListProps<Stage> = { items: stages }
export const itemProps: SortableListItemProps = { title: 'Applied', media: <span /> }

export function Labels() {
  return (
    <SatinLabels
      labels={{
        sortableListReorder: (item: string) => `Przesuń ${item}`,
        sortableListMoveToTop: 'Na górę',
        sortableListPickedUp: sortableListLabels.sortableListPickedUp,
      }}
    >
      <Simple />
    </SatinLabels>
  )
}
