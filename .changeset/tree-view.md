---
'@uisatin/pro': minor
---

Tree view (`@uisatin/pro/tree-view`): `TreeView` shows nested `items` (`{ id, label, icon, count, trailing, children, disabled }`) with folders that open under a chevron, guide lines under each open folder (`guides`) and folder rows mounted on first open. `selectionMode="single"` (default) selects one row; `"multiple"` puts a checkbox on every row, checks a folder's rows with it and shows partly checked folders as mixed, with `selected` listing every checked id. `onAction` runs on Enter or a double-click; without it they open or fold a folder. The whole WAI-ARIA tree keyboard (arrows, Home / End, Enter, Space, `*`, typeahead) on one tab stop; `expanded` and `selected` are controlled or not.
