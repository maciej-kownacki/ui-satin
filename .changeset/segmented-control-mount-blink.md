---
'@uisatin/ui': patch
---

Segmented control: no blink when it mounts. The selected segment paints its own fill and shadow until the sliding pill is measured; they faded out over 150 ms on top of the pill, a second fill and shadow each time a control appeared (a page load, a menu opening). The selected segment now eases its colour only, so they go at once.
