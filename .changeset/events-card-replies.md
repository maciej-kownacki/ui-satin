---
'@uisatin/pro': minor
---

Events card: an attendee's reply, the venue next to the title, and a popover that opens downward. `EventsCardAttendee` takes `response` (`accepted`, `declined`, `tentative`, `pending`): a 12px badge on the face's bottom-right corner, cut out by a 2px ring in bg/popover (a check on green, an x on red, a "?" on amber, none for pending), read after the name for screen readers through the new SatinLabels `eventsCardAccepted`, `eventsCardDeclined`, `eventsCardTentative`, `eventsCardPending`; `role` stays for "Organizer". The venue's mark moves from the time line to right after the event's title (14px in the row; the popover's header has none, its where row shows it); the time line keeps the location, or the venue's name without one. The popover opens below its row unless there is under 240px of room there and more above, capped at the room on that side with its body scrolling, instead of flipping up whenever it doesn't fit whole; a `side` you pass is kept.
