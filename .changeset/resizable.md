---
'@uisatin/pro': minor
---

Resizable panels (`@uisatin/pro/resizable`): `ResizablePanelGroup`, `ResizablePanel` and `ResizableHandle`, side by side or stacked, nested for a split the other way. Sizes in % or px with `minSize` / `maxSize` set in CSS (no jump on first paint); a drag follows the pointer without re-rendering and commits on release (`onSizesChange`, controlled `sizes` keyed by panel id). A `collapsible` panel snaps to `collapsedSize` (a rail, or 0 and `inert`) under half its minimum and opens at the size it had; `onCollapsedChange` fires once a fold is committed, and `useResizablePanel()` gives content the fold as it shows mid-drag. Double-click a handle to ease both panels back to their own `defaultSize`. Handles are focusable separators: arrows (1%, Shift 10%, mirrored in RTL), Home / End, Enter to fold the collapsible panel beside it; their value range stops where the next panel's limits do. Their names (`resizePanel`) are translated with SatinLabels.
