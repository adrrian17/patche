#!/usr/bin/env bash
# Destroys one pull request preview stage, and nothing else.
# Both workflows that destroy a preview call this script, so the stage guard and the resource allowlist live here only:
#   - .github/workflows/preview-cleanup.yml, when a pull request closes.
#   - .github/workflows/ci.yml, when a queued deploy finds its pull request already closed.
# Run it from packages/infra with the preview secrets in the environment.
#
# Usage: guarded-destroy.sh <stage> <pull-request-number>
set -euo pipefail

stage="${1:-}"
pull_request="${2:-}"

if [[ ! "$pull_request" =~ ^[0-9]+$ || ! "$stage" =~ ^pr-[0-9]+$ || "$stage" != "pr-${pull_request}" ]]; then
  echo "Refusing to destroy unexpected stage '$stage' for PR '$pull_request'."
  exit 1
fi

# The resources `alchemy destroy` deletes for a preview. Any other resource means the stack changed or the stage is wrong.
expected_resources="$(printf '%s\n' \
  Database \
  DigitalBucket \
  MediaBucket \
  preview-comment \
  Web | sort)"

alchemy() {
  vp exec varlock run --path ../../.env.schema -- alchemy "$@"
}

plan="$(alchemy destroy --stage "$stage" --dry-run --no-input)"
printf '%s\n' "$plan"

actual_resources="$(printf '%s\n' "$plan" |
  sed -E 's/\x1B\[[0-9;]*[[:alpha:]]//g' |
  sed -nE 's/^.*\[([^]]+)\] delete$/\1/p' | sort)"

if [[ "$actual_resources" != "$expected_resources" ]]; then
  echo "Refusing to destroy unexpected preview resources."
  printf 'Expected:\n%s\nActual:\n%s\n' "$expected_resources" "$actual_resources"
  exit 1
fi

alchemy destroy --stage "$stage" --yes --no-input
