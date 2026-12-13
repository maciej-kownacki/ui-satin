---
'@uisatin/pro': minor
---

Pricing table (`@uisatin/pro/pricing-table`): `PricingTable` shows plans as Cards with a Monthly / Annual switch whose prices roll, a "Save 20%" (or "Save up to N%") badge worked out from the prices, and "Billed yearly, $192" under each price. Per-seat plans get a Seats field inside their own limits and a total, read out from one status region. The current plan has a badge and an `aria-disabled` button, or "Switch to annual" on the other billing; the others say Upgrade or Downgrade by their order, and custom plans "Contact sales". `onSelect(planId, { billing, seats })`. "Compare all features" opens a plain table with a sticky plan header (`stickyOffset`), group and row headers, checks and dashes read as text, and term Tooltips that stay open while Tab scrolls them into view; under 480px wide it shows one plan at a time, picked with a Plan Select. `currency` / `formatPrice`; its words join `SatinLabels`.
