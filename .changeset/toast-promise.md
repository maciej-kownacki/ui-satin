---
'@uisatin/ui': minor
---

Toast: `toast.promise(work, { loading, success, error }, options)` follows a promise, or a function that returns one, on one toast. While it runs the tile shows a Spinner, the intent is neutral and there's no timer; `details` can hold a Progress. When it settles the same toast turns to the success look (the resolved value goes to `success` when it's a function, 5 s as usual, `countdown` and an action if you give them) or the error look (the reason goes to `error`; it stays until dismissed unless the error sets a `duration`). The glyph crossfades in the tile, the card stays in its place, and `onClose` is called once, when it leaves. Given a function, the error offers Retry, which runs it again on the same toast. Each state is a title or a whole state (`{ title, description, action, … }`); the shared `options` go under every state. It returns the work's promise. A settled toast is read out from a live region of its own, since Radix reads a toast only when it appears. New label `retry`; new types `ToastPromiseState` and `ToastPromiseMessages`.

Also fixed: a toast shown again under the same `id` while the closed one was still leaving (within 500 ms) was removed with it, without its `onClose`.
