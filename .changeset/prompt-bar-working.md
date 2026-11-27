---
'@uisatin/ui': minor
---

PromptBar: `working` and `onStop`. While an agent answers, Send turns into Stop (uiKit state=working): a primary button that stays enabled with the kit's stop icon, a filled 8px square, and calls `onStop`. Enter doesn't send until the answer is over; the typed text stays.
