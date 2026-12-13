---
'@uisatin/pro': minor
---

Onboarding checklist (`@uisatin/pro/onboarding-checklist`): `OnboardingChecklist` guides a new user through a workspace's first steps. A header with "2 of 5 completed" over a bar of one segment per step, a ⋯ menu with "Dismiss checklist" and a minimise dash; the steps are a single, collapsible Accordion with a state-only circle (a done step's title struck through), each step's action (a promise shows a Spinner), and a quiet "Mark as done" or "Skip" for optional steps. `onStepChange(id, done, { skipped })`; when the open step gets done the next one opens, takes focus, and the progress is read out. Every step done folds the list into "You're all set" with a check that draws in and Dismiss. `variant="floating"` stands in a corner (`strategy`, `side`, `offset`) and collapses to a pill with a cross-fade; its panel keeps under a max height, the steps scrolling inside. A `region`, not a dialog; its words join `SatinLabels`.
