---
'@uisatin/ui': patch
'@uisatin/pro': patch
---

Fields (Input, Textarea, Select, Combobox, Number input, Date and Time picker triggers) draw their edge as a ring outside the box, as a secondary Button does, so a 28px field next to a 28px button reads the same height and width instead of 2px smaller. The border under the ring is transparent and keeps its pixel, so no field changes size. Focus is still a 2px edge (the ring and the border inside it), now growing inward, so a field no longer swells by a pixel when it takes focus. In an InputGroup every part draws the same ring and the parts sit one pixel apart, so neighbours still share one 1px line; buttons in a group keep their own ring instead of the old border, and an addon draws its edge as a ring too. Rich text editor (Pro) follows.
