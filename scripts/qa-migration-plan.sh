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

post_qa_files=(
  20261201000100_staff_assignment_revocation
  20261223000100_prevent_double_settlement
)

full_files=()
for path in supabase/migrations/*.sql; do
  name="${path##*/}"
  name="${name%.sql}"
  # Exclude legacy plural-table lockdown intended only for Tunero 2.
  [[ "$name" == "20261109002302_legacy_sandbox_surface_lockdown" ]] && continue
  full_files+=("$name")
done

emit() {
  local mode="$1"
  shift
  local selected=("$@")
  case "$mode" in
    versions)
      for file in "${selected[@]}"; do printf '%s\n' "${file%%_*}"; done
      ;;
    checksums)
      for file in "${selected[@]}"; do sha256sum "supabase/migrations/$file.sql"; done
      ;;
    sql)
      for file in "${selected[@]}"; do
        printf '\n-- %s\n' "$file"
        sed -E '/^(begin|commit);$/Id' "supabase/migrations/$file.sql"
      done
      ;;
  esac
}

case "${1:-}" in
  --versions) emit versions "${files[@]}" ;;
  --checksums) emit checksums "${files[@]}" ;;
  --sql) emit sql "${files[@]}" ;;
  --post-qa-versions) emit versions "${post_qa_files[@]}" ;;
  --post-qa-checksums) emit checksums "${post_qa_files[@]}" ;;
  --post-qa-sql) emit sql "${post_qa_files[@]}" ;;
  --full-versions) emit versions "${full_files[@]}" ;;
  --full-checksums) emit checksums "${full_files[@]}" ;;
  --full-sql) emit sql "${full_files[@]}" ;;
  *)
    echo 'Uso: bash scripts/qa-migration-plan.sh --sql|--checksums|--versions|--post-qa-sql|--post-qa-checksums|--post-qa-versions|--full-sql|--full-checksums|--full-versions' >&2
    exit 2
    ;;
esac
