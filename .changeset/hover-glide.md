---
'@uisatin/ui': patch
---

A shared piece for Satin's own components, `hover-glide` (internal, not part of the public API): one hover highlight per list that slides from row to row instead of each row lighting up on its own. It fades in on the first row (150 ms), glides to the next over 300 ms on the sliding pill's curve, holds in the gaps between rows, fades out when the pointer leaves, and leans up to 4px towards the pointer on a CSS transition of `translate`, never past its list. It follows content scrolled under a resting pointer, stays on a row with keyboard focus when the pointer leaves, and hides when its row is removed. Keyboard focus moves it at once; with reduced motion it jumps and doesn't lean. Sliding indicator's curve is shared with it as `SLIDE_EASING`.
