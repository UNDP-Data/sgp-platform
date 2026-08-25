# Controlled workflows

YAML files are the reviewable policy source for allowed states, actors and guards. Implementation loads
an approved version and persists its identifier on each workflow instance/event. A guard is evaluated
inside the same database transaction as the transition. UI buttons are derived from server-provided
available actions and are not an authorization boundary.
