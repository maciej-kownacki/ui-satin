---
'@uisatin/ui': minor
---

AvatarGroup: `max` and `stack`. `max` shows that many avatars and puts the rest behind a "+N" button drawn as a neutral avatar of the first one's size and shape, with a quiet hover fill; it opens a Popover that lists the hidden avatars as a 24px face and the person's name (wrapped avatars too). One person left over is shown instead of a "+1". `stack` overlaps the avatars, the first on top (-4 at 16 up to -12 at 48, -8 at 32), each cut out around the one before it with a 2px see-through gap drawn by a mask on an inner fill, so the focus ring isn't cut and the stack sits on any surface. The shared name tooltip centres on the part of a covered avatar that shows. New labels: `plusMorePeople` ("+3 more people", the button's name) and `morePeople` ("3 more people"). Rows without `max` or `stack` are unchanged. An app that imports `Avatar` alone doesn't bundle the stack, the list or the Popover.
