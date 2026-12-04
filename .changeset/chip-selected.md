---
'@uisatin/ui': minor
---

Chip: `selected` for filter pills. A selected chip keeps its pressed look (`data-selected`), and hover and focus keep that fill. It sets `aria-pressed`, or `aria-checked` with `role="radio"` or `"menuitemradio"`, and neither with `aria-haspopup` (a menu button). Left undefined, the chip is a plain button as before.
