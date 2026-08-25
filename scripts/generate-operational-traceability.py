#!/usr/bin/env python3
"""Generate the implementation traceability register from the approved spec source."""

from __future__ import annotations

import ast
import json
import re
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPEC_SOURCE = ROOT.parent / "SGP-Documents/Grant-Lifecycle-Corpus-Work/build_workspace_expansion_spec.py"
OUTPUT = ROOT / "docs/operational-workspace-traceability.json"

GROUPS = [
    ("Cross-cutting platform contract", "SYSTEM_REQUIREMENTS"),
    ("Country Programme Record", "CPR_REQUIREMENTS"),
    ("Organization and Grantee Directory", "ORG_REQUIREMENTS"),
    ("People, Appointments and Committees", "PPC_REQUIREMENTS"),
    ("Grant application, project and delivery workspaces", "GPD_REQUIREMENTS"),
    ("AMR and annual reporting", "AMR_REQUIREMENTS"),
    ("Reporting-Cycle Administration", "RCA_REQUIREMENTS"),
    ("Administration and correction workflows", "ACR_REQUIREMENTS"),
    ("Governed documents and templates", "DOC_REQUIREMENTS"),
    ("Migration and data quality", "DAT_REQUIREMENTS"),
    ("Verification and acceptance", "QA_REQUIREMENTS"),
]

IMPLEMENTATION = {
    "SYS": ["src/operations/operationalData.ts", "server/domain.ts", "server/database.ts"],
    "CPR": ["src/operations/OperationsWorkspace.tsx#CountryProgrammeWorkspace", "src/operations/operationalData.ts#programmeReadiness"],
    "ORG": ["src/operations/OperationsWorkspace.tsx#OrganizationDirectory", "server/domain.ts#performOperationalAction"],
    "PPC": ["src/operations/OperationsWorkspace.tsx#PeopleDirectory", "src/operations/OperationsWorkspace.tsx#CommitteeDirectory"],
    "GPD": ["src/workspace/GrantApplicationWorkspace.tsx", "src/workspace/GrantDeliveryWorkspace.tsx", "src/workspace/workflowStore.ts"],
    "AMR": ["src/operations/OperationsWorkspace.tsx#AmrWorkspace", "src/operations/operationalData.ts#calculateAmrSnapshot"],
    "RCA": ["src/operations/OperationsWorkspace.tsx#ReportingCycleAdminWorkspace", "server/domain.ts#transitionOperationalRecord"],
    "ACR": ["src/operations/OperationsWorkspace.tsx#CorrectionWorkspace", "server/domain.ts#performOperationalAction"],
    "DOC": ["src/operations/OperationsWorkspace.tsx#LinkedDocumentsPanel", "server/database.ts#operational_document_versions"],
    "DAT": ["scripts/operational-migration-dry-run.mjs", "server/database.ts#migration_batches"],
    "QA": ["tests/operational-domain.test.ts", "tests/operational-traceability.test.ts"],
}

TESTS = {
    "SYS": ["OPS-AUTH-SCOPE", "OPS-CONCURRENCY", "OPS-AUDIT"],
    "CPR": ["OPS-PROGRAMME-READINESS"],
    "ORG": ["OPS-ORG-DUPLICATE", "OPS-ORG-MERGE", "OPS-SENSITIVE-DATA"],
    "PPC": ["OPS-EFFECTIVE-AUTHORITY", "OPS-QUORUM"],
    "GPD": ["OPS-LIFECYCLE-LINKS", "OPS-FROZEN-VERSION", "OPS-GRANT-DELIVERY"],
    "AMR": ["OPS-AMR-DETERMINISTIC", "OPS-AMR-AUTHORITY", "OPS-AMR-IDEMPOTENCY"],
    "RCA": ["OPS-CYCLE-STATE", "OPS-CYCLE-DEPENDENCIES"],
    "ACR": ["OPS-CORRECTION-SOD", "OPS-CORRECTION-STATE"],
    "DOC": ["OPS-DOCUMENT-COVERAGE", "OPS-DOCUMENT-VERSION"],
    "DAT": ["OPS-MIGRATION-RECONCILIATION", "OPS-MIGRATION-RERUN"],
    "QA": ["OPS-TRACEABILITY-TOTALS", "OPS-ROUTE-CONTRACT"],
}

TEST_FILE_GLOBS = ("tests/**/*.test.ts", "tests/e2e/**/*.spec.ts")


def repository_text(patterns: tuple[str, ...]) -> str:
    chunks = []
    for pattern in patterns:
        for path in sorted(ROOT.glob(pattern)):
            chunks.append(path.read_text(encoding="utf-8"))
    return "\n".join(chunks)


def implementation_evidence(components: list[str]) -> tuple[list[dict[str, object]], list[str]]:
    evidence = []
    missing = []
    for component in components:
        file_name, _, anchor = component.partition("#")
        path = ROOT / file_name
        exists = path.is_file()
        anchor_found = exists and (not anchor or re.search(rf"\b{re.escape(anchor)}\b", path.read_text(encoding="utf-8")) is not None)
        evidence.append({"component": component, "fileExists": exists, "anchorFound": anchor_found})
        if not exists or not anchor_found:
            missing.append(component)
    return evidence, missing


def assignments(path: Path):
    tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
    values = {}
    for node in tree.body:
        if isinstance(node, ast.Assign) and len(node.targets) == 1 and isinstance(node.targets[0], ast.Name):
            try:
                values[node.targets[0].id] = ast.literal_eval(node.value)
            except (ValueError, TypeError):
                pass
    return values


def main():
    values = assignments(SPEC_SOURCE)
    test_text = repository_text(TEST_FILE_GLOBS)
    requirements = []
    for group, variable in GROUPS:
        for requirement_id, title, statement, acceptance in values[variable]:
            prefix = requirement_id.split("-", 1)[0]
            components = IMPLEMENTATION[prefix]
            test_ids = TESTS[prefix]
            component_evidence, missing_components = implementation_evidence(components)
            missing_tests = [test_id for test_id in test_ids if re.search(rf"\b{re.escape(test_id)}\b", test_text) is None]
            requirement_test_found = re.search(rf"\b{re.escape(requirement_id)}\b", test_text) is not None
            status = "implemented" if not missing_components and not missing_tests and requirement_test_found else "partial" if not missing_components and len(missing_tests) < len(test_ids) else "unverified"
            requirements.append({
                "id": requirement_id,
                "group": group,
                "title": title,
                "requirement": statement,
                "acceptance": acceptance,
                "source": "SGP_KLP_Operational_Workspace_Expansion_Implementation_Specification_v1.0.docx",
                "implementation": components,
                "testIds": test_ids,
                "evidence": {
                    "components": component_evidence,
                    "missingComponents": missing_components,
                    "missingTestIds": missing_tests,
                    "requirementTestFound": requirement_test_found,
                },
                "status": status,
            })

    legacy = []
    for requirement_id, description, mapping in values["LEGACY_REQUIREMENTS"]:
        disposition = "deferred" if mapping.startswith("Deferred") else "dependency" if mapping.startswith("Dependency") else "direct"
        legacy.append({"id": requirement_id, "description": description, "mapping": mapping, "disposition": disposition})

    metadata = {
        "phases": [{"code": code, "area": item[0], "host": item[1], "outcome": item[2]} for code, item in values["PHASE_TARGETS"].items()],
        "documents": [{"code": code, "area": item[0], "entity": item[1], "host": item[2]} for code, item in values["DOCUMENT_TARGETS"].items()],
        "stakeholders": [{"code": code, "implementation": item[0], "boundary": item[1]} for code, item in values["STAKEHOLDER_TARGETS"].items()],
    }
    register = {
        "schemaVersion": "sgp-klp-operational-traceability-v1",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "source": str(SPEC_SOURCE),
        "counts": {
            "targetRequirements": len(requirements),
            "legacyRequirements": len(legacy),
            "legacyDirect": sum(item["disposition"] == "direct" for item in legacy),
            "legacyDependency": sum(item["disposition"] == "dependency" for item in legacy),
            "legacyDeferred": sum(item["disposition"] == "deferred" for item in legacy),
            "phases": len(metadata["phases"]),
            "documents": len(metadata["documents"]),
            "stakeholders": len(metadata["stakeholders"]),
            "implemented": sum(item["status"] == "implemented" for item in requirements),
            "partial": sum(item["status"] == "partial" for item in requirements),
            "unverified": sum(item["status"] == "unverified" for item in requirements),
        },
        "requirements": requirements,
        "legacyCrosswalk": legacy,
        "metadataCrosswalk": metadata,
        "routeCrosswalk": [
            {"route": route, "current": current, "disposition": disposition, "target": target}
            for route, current, disposition, target in values["ROUTE_CROSSWALK"]
        ],
    }
    OUTPUT.write_text(json.dumps(register, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps(register["counts"], sort_keys=True))


if __name__ == "__main__":
    main()
