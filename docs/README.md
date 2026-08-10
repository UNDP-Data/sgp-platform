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
- [Temporary backend](TEMPORARY_BACKEND.md): connected local runtime, API,
  persistence, testing, recovery and production replacement map.
- [Deployment](DEPLOYMENT.md): GitHub Pages setup, release, rollback, and
  troubleshooting.
- [Configuration](CONFIGURATION.md): build-time settings and external services.
- [Routing and localization](ROUTING_AND_LOCALIZATION.md): URL, subpath, SPA,
  and language behavior.
- [Data and content](DATA_AND_CONTENT.md): committed artifacts, provenance, and
  refresh procedure.
- [Access and roles](ACCESS_AND_ROLES.md): MVP role model and production
  security boundary.
- [Operational workflow acceptance](OPERATIONAL_WORKFLOW_ACCEPTANCE.md):
  executable L1-L5 journeys, exit criteria, and production integration gates.
- [Operations](OPERATIONS.md): release checklist, monitoring, recovery, and
  ownership handoff.

The root [README](../README.md) is the developer entry point. The central
platform reference is the consolidated source; the other documents provide
focused implementation and operating instructions. Changes to behavior,
routes, deployment, data contracts, or operational assumptions must update the
central reference and the applicable focused document in the same pull
request. `npm run docs:check` validates this index, local links, deployment
files, stale repository references, and alignment with the 100-pattern sitemap.
