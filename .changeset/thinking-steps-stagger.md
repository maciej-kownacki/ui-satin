---
'@uisatin/ui': patch
---

Thinking: opening the steps list brings its rows in one after another, 35 ms apart (opacity over 150 ms, a 2px settle over 250 ms, on `--ease-out`). Transform and opacity only, started from the toggle, so it never replays when an ancestor is hidden and shown; none on the first render or under reduced motion.
