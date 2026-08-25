# UX and accessibility specification

## Interaction model

Use task-first navigation. A user should not need to know which legacy sheet contains a field. Global
filters show their active values and can be cleared in one action. URLs encode stable filter state for
authorized sharing. Tables support search, sort, column selection, saved views and CSV/XLSX export.
Destructive or approval actions appear only when authorized and always summarize consequences.

Forms autosave drafts but never submit automatically. Required fields are visible before submission.
Validation appears at field and summary levels with stable rule IDs. Long forms use sections, a completion
summary and a review page. A revision comparison highlights added, removed and changed values. Comments
are attached to a revision or QA issue, not free-floating email threads.

## Status model

Display record workflow state, project operational status, QA health and financial reconciliation status
as separate labeled concepts. Never collapse them into one traffic light. Empty, zero, not applicable,
stale and unavailable are distinct values. KPI cards always expose amount/count basis and reporting date.

## Accessibility acceptance

WCAG 2.2 AA; logical headings and landmarks; visible focus; no keyboard traps; skip link; accessible names;
error summary linked to fields; minimum 44 by 44 CSS-pixel touch targets where practical; text contrast;
200% zoom without loss; screen-reader announcements for asynchronous validation; captions/transcripts for
media; table captions and headers; and downloadable data alternatives for charts. Automated scans are
necessary but manual keyboard, screen-reader and zoom tests are release gates.

## Screen inventory

The authoritative screen list is `catalogues/ui_screen_catalog.csv`. Each implementation story must cite
a screen ID, requirement IDs, API operation IDs, authorization actions, QA rules and analytics events.
