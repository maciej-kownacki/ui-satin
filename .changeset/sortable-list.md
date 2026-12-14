---
'@uisatin/pro': minor
---

Sortable list (`@uisatin/pro/sortable-list`): `SortableList` puts `items` in order by a handle on each row. Drag it and the row lifts while the others slide out of its way, then settles into the gap on `--ease-out` with no overshoot; near a scrolling box's edge the list scrolls along. `handle={false}` lets the whole row drag (touch: a 250 ms hold). A tap on the handle opens Move up, Move down, Move to top and Move to bottom; from the keyboard Space or Enter picks up, the arrows, Home and End move, Space or Enter drops and Escape cancels, each step read out from one status region. `onReorder(items, { id, from, to })` runs once per drop; `renderItem` with `SortableListItem` (media, title, description, meta, actions) draws rich rows. Its words join `SatinLabels`.
