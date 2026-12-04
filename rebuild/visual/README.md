# Core visual and accessibility review

This suite is separate from the 31 existing workflow tests. It covers Core and its public publishing pages at `/updates`; it never visits retained `/knowledge` or `/community` pages.

From the repository root:

```sh
npx tsc --project rebuild/visual/tsconfig.json
npx playwright test --config rebuild/playwright.visual.config.ts --list
# Run only when the redesigned interface is ready:
npx playwright test --config rebuild/playwright.visual.config.ts
```

For a focused iteration:

```sh
npx playwright test --config rebuild/playwright.visual.config.ts --project=mobile --grep "project-visit|application-budget|updates-index"
```

The dedicated services use ports **5184** and **8794**. The visual server creates a temporary SQLite database, loads the synthetic review dataset, resets it before each test, and removes it at shutdown. It does not read the live review database or its configuration. No browser context or draft storage is reused between tests. Date, locale, timezone, color scheme and reduced-motion preference are fixed.

`scenarios.ts` is the capture catalogue: each entry names the interface, actor, route, opening control, expected state and viewport coverage. Every screen and dialog family is captured on desktop and mobile; selected complex layouts also run at tablet width. Role variants include editor, grantee, viewer, reviewer, content editor, programme administrator, IT administrator and anonymous public reader, plus expired access. Form values are normally left unsaved. The newsletter public-release fixture and audience/identity previews operate only inside the disposable test dataset.

Each capture checks visible content, page width, uncaught page errors and failed Core responses. Dialog captures additionally check focus containment, Escape, focus return and content width. Accessibility checks use WCAG 2.0/2.1 A and AA rules. Images wait for fonts and media; animations and carets are suppressed. Long dialogs receive overlapping images through their final actions. There are no strict pixel baselines while the design is being established.

Keyboard evidence records the focused control before and after navigation. Native dialogs may pass through browser chrome at the end of their tab order; the next Tab must return inside without focusing background content. Chromium's PDF toolbar has its own tab sequence, so the suite verifies a bounded keyboard return from the embedded viewer before checking the containing dialog's Escape and focus restoration. Session setup runs only in the application frame.

Evidence is written to `rebuild/testing/visual-2026-10-22/`:

- `index.html`: searchable screenshot gallery and failures.
- `README.md`: readable route/role/results table.
- `manifest.json`: each executed case, checks, errors and screenshot paths.
- `coverage-plan.json`: the selected capture plan, including cases that fail before capture.
- `desktop/`, `mobile/`, `tablet/`: screenshots and complete axe reports.
- `results.json` and `failures/`: runner results, failed-page images and retained traces.

The manifest describes the current invocation. Focused runs do not constitute complete coverage; earlier screenshot files may remain in the output folder, but only files linked by the current manifest belong to that run. Accessibility incomplete results, native media/PDF controls and the visual quality of every image require human review. A clean automated run alone is not design approval.
