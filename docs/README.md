# Platform documentation

This directory is the maintained, repository-local documentation set for the
SGP Knowledge and Learning Platform. It is deliberately self-contained so a
fresh GitHub Actions checkout can be built, verified, operated, and handed over
without access to the former workspace layout.

## Documents

- [Central platform reference](PLATFORM_REFERENCE.md): the authoritative
  cross-cutting product, sitemap, feature, role, lifecycle, data, metadata,
  architecture, governance, and delivery reference for future platform
  planning and concept revisions.
- [Architecture](ARCHITECTURE.md): runtime boundaries and code organization.
- [System simplification and preservation contract](SYSTEM_SIMPLIFICATION.md):
  implemented reductions in signed-in overhead, the six role-specific
  navigation profiles, and hard preservation gates for every public journey
  and developed workspace destination.
- [Role-by-role workspace tab specification](WORKSPACE_TAB_SPECIFICATION.md):
  the generated task, authority mode, workflow, handoff and completion-evidence
  contract for every first-level tab visible to each active account type.
- [Temporary backend](TEMPORARY_BACKEND.md): connected local runtime, API,
  persistence, testing, recovery and production replacement map.
- [Deployment](DEPLOYMENT.md): GitHub Pages setup, release, rollback, and
  troubleshooting.
- [Configuration](CONFIGURATION.md): build-time settings and external services.
- [Routing and localization](ROUTING_AND_LOCALIZATION.md): URL, subpath, SPA,
  and language behavior.
- [Data and content](DATA_AND_CONTENT.md): committed artifacts, provenance, and
  refresh procedure.
- [Access and roles](ACCESS_AND_ROLES.md): UNDP-only internal role model,
  source-lineage boundary and production security requirements.
- [Operational workflow acceptance](OPERATIONAL_WORKFLOW_ACCEPTANCE.md):
  executable L1-L5 journeys, exit criteria, and production integration gates.
- [Operational workspace expansion](OPERATIONAL_WORKSPACE_EXPANSION.md): the
  implemented phases 1–4 domain, API, UI, migration and traceability contract.
- [Integrated GMS build-package crosswalk](GMS_BUILD_PACKAGE_INTEGRATION.md):
  the architecture decision, module fit, all 95 package requirements, owner
  decisions, implementation evidence and production boundary. Its companion
  [local acceptance overlay](gms-local-acceptance-overlay.csv) reconciles all
  95 untouched source UAT rows to local evidence or explicit production gates.
- [Internal system workflow map](INTERNAL_SYSTEM_WORKFLOW_MAP.md): the complete
  signed-in route, lifecycle, workflow, administration, backend and remaining-gap map.
- [Complete end-to-end workflow catalogue](END_TO_END_WORKFLOWS.md): 31
  actor-by-actor journeys, 32 Mermaid diagrams, terminal outcomes, failure paths,
  document/stakeholder intersections, generated exports and direct executable-test
  evidence for all 68 internal routes.
- [Workflow, document and stakeholder completion review](WORKFLOW_DOCUMENT_STAKEHOLDER_REVIEW.md):
  the full D01-D31 business-package/implementation matrix, ST01-ST21
  identity-authority and RACI coverage, differentiated lifecycle phase uses,
  WF control metadata, production dependencies and validated handoff register.
- [Controlled metadata disaggregation](METADATA_DISAGGREGATION.md): the stable
  sparse parent/child coding model, 177 materially independent child records,
  route/API/export use, inclusion criteria and
  compatibility rules for P, D, ST and WF metadata.
- [Operations](OPERATIONS.md): release checklist, monitoring, recovery, and
  ownership handoff.

The root [README](../README.md) is the developer entry point. The central
platform reference is the consolidated source; the other documents provide
focused implementation and operating instructions. Changes to behavior,
routes, deployment, data contracts, or operational assumptions must update the
central reference and the applicable focused document in the same pull
request. `npm run docs:check` validates this index, local links, deployment
files, stale repository references, and alignment with the 91-pattern sitemap.
`npm run validate:internal` additionally proves that every internal route has a
named local backend contract and no unmapped local function remains. `npm run
validate:e2e` proves that every internal route maps to a documented journey,
every journey names executable evidence, every actor/document/handoff is linked,
and all workflow diagrams remain in sync.
`npm run validate:gms-package` separately proves complete traceability to the
newly supplied operational-spreadsheet package.
