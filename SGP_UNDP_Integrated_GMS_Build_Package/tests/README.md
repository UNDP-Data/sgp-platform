# Test pack

The acceptance matrix has one traceable case for every product/non-functional requirement. The QA file has
positive and negative cases for all rules; implementation expands each with boundary, NULL, version and
re-evaluation fixtures. Security tests exercise both API authorization and PostgreSQL RLS. Evidence is
stored by release and linked from the matrix; a passing UI test cannot replace database/API scope tests.
