from __future__ import annotations
import csv, json, sys
from pathlib import Path
import yaml

root = Path(__file__).resolve().parents[1]
required = [
    "README.md", "docs/SGP_UNDP_GMS_Master_Specification.md",
    "docs/OneUNOPS_Trial_Balance_Expenditure_Source_Assessment.md",
    "catalogues/SGP_UNDP_GMS_Rules_and_Spec_Catalogue.xlsx",
    "database/001_schema.sql", "api/openapi-v1.yaml",
    "catalogues/qa_rules.csv", "catalogues/source_input_inventory.csv",
    "catalogues/oneunops_trial_balance_field_mapping.csv", "catalogues/trial_balance_extract_profile.csv",
    "tests/acceptance_traceability_matrix.csv",
]
errors = []
for rel in required:
    if not (root / rel).is_file(): errors.append(f"missing: {rel}")
for path in root.rglob("*.json"):
    try: json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc: errors.append(f"invalid JSON {path.relative_to(root)}: {exc}")
for path in root.rglob("*.yaml"):
    try: yaml.safe_load(path.read_text(encoding="utf-8"))
    except Exception as exc: errors.append(f"invalid YAML {path.relative_to(root)}: {exc}")
for path in root.rglob("*.csv"):
    try:
        with path.open(encoding="utf-8-sig", newline="") as handle:
            reader = csv.reader(handle); header = next(reader)
            if not header or len(header) != len(set(header)): errors.append(f"bad CSV header {path.relative_to(root)}")
    except Exception as exc: errors.append(f"invalid CSV {path.relative_to(root)}: {exc}")
spec = yaml.safe_load((root / "api/openapi-v1.yaml").read_text(encoding="utf-8"))
if spec.get("openapi") != "3.1.0": errors.append("OpenAPI version is not 3.1.0")
if not all(str(p).startswith("/") for p in spec.get("paths", {})): errors.append("invalid OpenAPI path")
qa = list(csv.DictReader((root / "catalogues/qa_rules.csv").open(encoding="utf-8-sig")))
tests = list(csv.DictReader((root / "tests/qa_rule_test_cases.csv").open(encoding="utf-8-sig")))
tested = {row["rule_id"] for row in tests}
if {row["rule_id"] for row in qa} - tested: errors.append("QA rules missing test cases")
if errors:
    print("PACKAGE VALIDATION FAILED")
    print("\n".join(f"- {e}" for e in errors))
    sys.exit(1)
print(f"PACKAGE VALIDATION PASSED: {len(qa)} QA rules, {len(spec['paths'])} API paths")
