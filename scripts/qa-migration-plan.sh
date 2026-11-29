#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

files=(
  20261118000100_owner_operations
  20261118000200_owner_insights
  20261119000100_atomic_onboarding
  20261123000100_restrict_public_truncate
  20261123000200_commercial_subscriptions
  20261123000300_mercadopago_saas_adapter
  20261123000400_privacy_requests
  20261123000500_superadmin_directory
  20261124000100_qa_security_gates
  20261129052459_booking_cash_permissions
  20261129054721_staff_assignments
)

case "${1:-}" in
  --versions)
    for file in "${files[@]}"; do printf '%s\n' "${file%%_*}"; done
    ;;
  --checksums)
    for file in "${files[@]}"; do sha256sum "supabase/migrations/$file.sql"; done
    ;;
  --sql)
    for file in "${files[@]}"; do
      printf '\n-- %s\n' "$file"
      sed -E '/^(begin|commit);$/Id' "supabase/migrations/$file.sql"
    done
    ;;
  *)
    echo 'Uso: bash scripts/qa-migration-plan.sh --sql|--checksums|--versions' >&2
    exit 2
    ;;
esac
