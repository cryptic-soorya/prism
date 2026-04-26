#!/usr/bin/env bash
set -euo pipefail

echo "hook triggered"

# Git passes pushed ref info via stdin — read and echo it so we can see the format.
while IFS=' ' read -r local_ref local_sha remote_ref remote_sha; do
  echo "  local_ref:  $local_ref"
  echo "  local_sha:  $local_sha"
  echo "  remote_ref: $remote_ref"
  echo "  remote_sha: $remote_sha"
done

exit 0
