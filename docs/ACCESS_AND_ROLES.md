# Access and roles

## MVP boundary

The account selector is a product-validation mechanism. The temporary backend
issues a development session and enforces role, assignment and lifecycle rules;
the browser keeps an offline fallback. Selecting a role is not identity proof
and cannot authorize production access.

GitHub Pages is public. Only anonymous-safe content may be committed to the
repository, build artifact, browser bundle or generated JSON.

## Active account types

| Level | Role | Demonstrated scope |
| ---: | --- | --- |
| L0 | Public visitor | Cleared public platform |
| L1 | Programme Assistant | Delegated country records, documents, monitoring and reporting preparation |
| L2 | TAG Reviewer | Assigned reviews, protected evidence and independent recommendations |
| L3 | NSC Member / Chair | Committee packs, conflicts, quorum, decisions and oversight |
| L4 | National Coordinator | Applications and end-to-end country grant operations |
| L5 | CPMT programme user | Assigned regional, global, M&E, assurance, finance, QA and knowledge work |
| L10 | Platform administrator | UNDP reporting-cycle control, data stewardship, access, audit and essential system operations |

External proponents, grantees, community groups and beneficiaries are domain
records and workflow participants, not direct account types in this MVP.

## Workspace model

The five programme roles use one Workspace shell with role-specific navigation.
There is no universal tab menu. Across the five profiles there are 29 cumulative
first-level `/workspace/*` destinations, but each account sees only its ordered,
authorized subset. Platform Admin has one separate five-section administration
portal.

| Account type | Work links | Administration links | Account links | Total |
| --- | ---: | ---: | ---: | ---: |
| Programme Assistant | 15 | 0 | 3 | 18 |
| TAG Reviewer | 7 | 0 | 3 | 10 |
| NSC Member / Chair | 7 | 0 | 3 | 10 |
| National Coordinator | 19 | 0 | 3 | 22 |
| CPMT programme user | 23 | 0 | 3 | 26 |
| Platform administrator | 0 | 5 | 1 | 6 |

Navigation and authorization are separate. Hiding a link cannot grant or revoke
the underlying route entitlement.

- Programme Assistants prepare delegated records and evidence.
- TAG Reviewers assess a fixed application version independently.
- NSC users record committee authority, conflicts, quorum and decisions.
- National Coordinators own the complete country grant chain without replacing
  TAG or NSC authority.
- CPMT handles assigned programme assurance, agreements, finance, safeguards,
  imports, data exchange, QA, corrections, results and reporting support.
- Platform Admin manages Reporting Cycles, Data & Documents, Access & Audit,
  and System Operations through one overview.

## Routes and legacy state

Canonical protected URLs live under `/workspace` and `/platform-admin` only.
Retired `/admin` and `/it-admin` URLs do not redirect.

The active session and preview-role boundary accepts only the six signed-in
roles listed above. Obsolete role names are not aliases and cannot open a
workspace. A one-time database migration may rewrite historical stored session
values to preserve local test data; that migration is not an active role,
route or navigation contract.

The internal operational product is UNDP-only. `agencyId` is retained on
governed and imported records only as source-lineage metadata; it is not a
tenant selector, account role, navigation family or authorization substitute.

The `role` query parameter supports local test links. It is not production
authentication. A production service must evaluate identity, MFA, account
state, assignment, geography, programme, record, field, lifecycle state,
classification, purpose, delegation, separation of duties and expiry.

## Production requirements

Production protected access requires server-side sessions and policy evaluation,
secure document custody, immutable audit, malware controls, access reviews,
retention/deletion, incident response and denial by default when policy services
are unavailable.

Do not commit passwords, tokens, applicant records, unpublished decisions,
personal data, confidential documents or internal diagnostics. Follow
[SECURITY.md](../SECURITY.md) for vulnerability reporting.
