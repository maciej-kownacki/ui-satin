---
'@uisatin/ui': patch
'@uisatin/pro': patch
---

Chip's corners follow the theme radius instead of the pill: radius-lg at md and radius-md at sm, as Button's at the same heights, so Customize's radius moves them. In a Combobox (and the People and Tag pickers) a chip is concentric with the field's corner: the field's radius less its border and the padding around the chips. The avatar, `ChipAvatar` and the remove button take radius-xs, Avatar's rounded corner at 16; an `Avatar` passed to `avatar` keeps its own `shape` (pass `shape="rounded"` to match), an image gets radius-xs.
