# Import templates

These UTF-8 CSV headers define the minimum portable file contracts for migration and contingency
uploads. Production integrations should send the same logical fields through the versioned API or
governed batch interface. Files are staged, checksummed, schema-validated and transformed; every row
receives an Accepted, Quarantined, Duplicate or Ignored disposition before an atomic apply. Files never
update canonical tables directly.
