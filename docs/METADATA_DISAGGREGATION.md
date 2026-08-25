# Controlled metadata disaggregation

The platform keeps the approved `P`, `D`, `ST` and `WF` codes as stable parent identifiers. Child metadata is sparse: a child is created only when a parent combines materially independent activities, components, roles or subprocesses. A child refines its parent; it never renumbers it, changes its historical meaning or creates a second lifecycle.

## Materiality test

A proposed child must have at least one characteristic that cannot be represented safely as a normal field or step:

1. Different accountable authority or delegated role.
2. Its own state transition, approval or gate.
3. Independent version history.
4. Independent classification or access control.
5. Independent evidence or retention obligation.
6. Independent reporting, search, linking or export behavior.
7. A relationship requiring its own lifecycle control.
8. Material semantic ambiguity that would otherwise conflate distinct business concepts.

Headings, ordinary fields, duplicate stage labels and inherited parent behavior do not qualify. Every retained child declares its independent characteristic and exact workflow applicability. Human-readable rationale is derived from the controlled characteristic definitions instead of being stored again on every child. A parent with no qualifying distinction remains intentionally atomic.

## Implemented catalogues

| Dimension | Parent form | Child form | Parents | Children | Purpose |
| --- | --- | --- | ---: | ---: | --- |
| Lifecycle phase | `P##` | `P##-CHILD` | 12 | 37 | Retain activities with an independent completion, authority, evidence or version boundary. |
| Document package | `D##` | `D##-CHILD` | 31 | 46 | Retain components with independent version, decision, classification, evidence or reporting behavior. |
| Stakeholder category | `ST##` | `ST##-CHILD` | 21 | 31 | Retain roles with a distinct authority boundary or assignment meaning. |
| Workflow | `WF-###` | `WF-###-CHILD` | 31 | 63 | Retain ordered subprocesses with independently governed intermediate outcomes. |

The catalogue contains 177 material children, reduced from the earlier blanket 383-entry expansion. The final authority audit also deliberately reduced the immediately preceding 182-record materiality pass to 177: phase activities remained at 37 and document components at 46, while stakeholder roles moved from 33 to 31 and workflow subprocesses from 66 to 63. It removed `ST12-IAM` (Agency identity administrator), `ST21-PUBLISH` (Publication administrator), `WF-024-PROPOSE` (Controlled configuration proposal), `WF-024-APPROVE` (Independent high-risk approval) and `WF-024-PUBLISH` (Effective configuration publication). `WF-024` is now correctly a read-oriented inspect-and-route Platform Admin workflow; it has no independent identity or publication system and no proposal/approval/publication state machine. Canonical authority remains with `WF-018`, configuration with `WF-011` and `WF-019`, corrections with `WF-012`, and publication with `WF-009` and `WF-031`. Retaining the five removed children would invent authority and state while duplicating those owners. No parent code, route, governed action, evidence gate or workflow coverage was removed. The total is an output of the materiality test above, not a completeness target.

The controlled source is `src/workspace/metadataDisaggregation.ts`. `src/workspace/workflowIntersections.ts` resolves only children that explicitly name the current workflow and whose parent is used by that workflow. It inherits the parent phase-use, document direction, stakeholder RACI/function and workflow control semantics rather than duplicating those rules.

## Platform use

- Every signed-in workspace and administration route resolves to a `WF` parent and displays a compact, expandable metadata trace.
- Operational and integrated GMS JSON exports include their workflow child-code trace.
- `GET /api/metadata/disaggregation` returns the controlled catalogues to authenticated clients. `?workflow=WF-008` adds a workflow-specific trace.
- `src/workspace/workflowRouteRegistry.ts` is the single compact runtime route-to-`WF` index. Rich workflow prose no longer repeats route matchers or enters the browser merely to resolve a code.
- `src/workspace/metadata-traces.json` is a generated, normalized runtime projection containing only parent/child codes, shared labels and evidence gates. Generation tests reconcile all 31 entries to the rich intersection model before release.
- End-to-end workflow evidence owns the canonical child catalogues and normalized workflow projections. The internal system map and GMS package crosswalk reference that model by stable `WF` and child codes instead of embedding duplicate catalogues.
- Machine evidence stores links, route defaults and backend profiles once and references them by stable key. The separate Markdown catalogues remain the human-readable form, so compact JSON does not remove documentation.
- Validators allow atomic parents, reject unsupported characteristics or invalid parent-child codes, require every non-workflow child to declare exact workflow applicability, and prove every declaration is exercised by the workflow graph.

`D01`, `ST01` and `WF-001` are deliberate regression examples of parents that do not need child records. `P05`, `D20`, `ST17` and `WF-005` are representative material splits.

## Compatibility and persistence

Historical and source records continue to store their stable parent codes. Applicable child codes are deterministic controlled metadata selected from explicit workflow mappings. This prevents a speculative database migration and keeps old records readable. A future source-system integration may persist a child code when it provides that level of authoritative detail, but it must also retain the parent code and validate the parent-child relationship.

Workflow parents and children use the `WF` prefix exclusively.
