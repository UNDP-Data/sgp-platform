# PostgreSQL reference build

Apply numbered scripts in order with a migration role. PostgreSQL 15 or later is required because the
schema uses `UNIQUE NULLS NOT DISTINCT`. The application role receives only required schema/table/function
privileges; it must not own tables or bypass row-level security. Production uses a connection pool in
transaction mode and sets `SET LOCAL app.user_id = '<uuid>'` after token validation.

`001_schema.sql` establishes normalized records, immutable revisions and staging lineage. Its expenditure
model separates grant delivery, management fees and other/excluded classes; requires voucher plus stable
source distribution key, currency, posting date and source fingerprint; and preserves credits/reversals.
Import controls use Accepted, Quarantined, Duplicate and Ignored row and signed-amount buckets. `002` shows the
defense-in-depth RLS pattern; production migrations extend it to every scoped child table using security-
barrier views or parent lookups. `003` contains governed views. `004` seeds draft/in-review policy data;
no QA rule is automatically activated by seed. `005` provides integrity helpers.

Before go-live: obtain and sign the ONEUNOPS_EXP v1.1.0 query manifest and distribution-key contract; create monthly audit partitions; configure grants; confirm extensions; bind document/source
URIs to object-storage policy; load approved reference mappings; activate reviewed QA versions; run RLS
cross-scope tests; validate backups and PITR; and capture schema hash in the release manifest.
