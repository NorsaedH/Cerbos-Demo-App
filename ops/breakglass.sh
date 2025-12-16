#!/bin/bash
if [[ -f .env ]]; then
  set -a
  source .env
  set +a
fi

set -euo pipefail

TEMPLATE_FILE="breakglass-principal.yaml"

# Check for required input
if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <principal_name> [--yes]"
  exit 1
fi

PRINCIPAL="$1"
AUTO_CONFIRM="${2:-}"

# Check required environment variables
: "${CERBOS_HUB_CLIENT_ID:?Need to set CERBOS_HUB_CLIENT_ID}"
: "${CERBOS_HUB_CLIENT_SECRET:?Need to set CERBOS_HUB_CLIENT_SECRET}"
: "${CERBOS_HUB_STORE_ID:?Need to set CERBOS_HUB_STORE_ID}"

# Ensure template exists
if [[ ! -f "$TEMPLATE_FILE" ]]; then
  echo "Error: Template file '$TEMPLATE_FILE' not found."
  exit 1
fi

# Set cutoff timestamp (1 hour from now)
CUTOFF=$(date -v+1H +"%Y-%m-%dT%H:%M:%S%z")

# Create a temp file for the rendered YAML
OUTPUT_FILE="breakglass-$PRINCIPAL.yaml"
trap 'rm -f "$OUTPUT_FILE"' EXIT

# Perform template substitution
sed -e "s|{{PRINCIPAL}}|$PRINCIPAL|g" \
    -e "s|{{CUTOFF}}|$CUTOFF|g" \
    "$TEMPLATE_FILE" > "$OUTPUT_FILE"

# Print policy preview
echo
echo "====== Rendered Policy File ======"
cat "$OUTPUT_FILE"
echo "=================================="
echo

# Confirm unless --yes is passed
if [[ "$AUTO_CONFIRM" != "--yes" ]]; then
  read -p "Proceed with applying this policy? [y/N]: " CONFIRM
  if [[ ! "$CONFIRM" =~ ^[Yy]$ ]]; then
    echo "Aborted."
    exit 1
  fi
fi

# Apply the policy
echo "Applying policy to Cerbos Hub..."
cerbosctl hub store \
  --client-id="$CERBOS_HUB_CLIENT_ID" \
  --client-secret="$CERBOS_HUB_CLIENT_SECRET" \
  --store-id="$CERBOS_HUB_STORE_ID" \
  add-files \
  --message="Breakglass policy for $PRINCIPAL" \
  "ops/$PRINCIPAL.yaml=$OUTPUT_FILE"

echo "Policy applied successfully. Access granted for $PRINCIPAL until $CUTOFF."
rm -f "$OUTPUT_FILE"
echo "Remember to remove the breakglass policy after use."
