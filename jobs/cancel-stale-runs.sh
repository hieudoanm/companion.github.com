#!/usr/bin/env bash
# cancel-stale-runs — fleet-wide GitHub Actions queue sweeper.
#
# Cancels two classes of stale workflow runs across all public, non-fork
# repositories of an owner:
#
#   1. zombies — queued/in-progress runs whose branch no longer exists
#      (merged/deleted PR branches; GitHub never garbage-collects these)
#   2. duplicates — older active runs of the same workflow on the same
#      branch, keeping only the newest
#
# Requires: bash, gh (authenticated or GH_TOKEN/GITHUB_TOKEN in env), jq.
#
# Optional env:
#   OWNER    — user/org to scan (default: hieudoanm)
#   REPO     — scan only this repository instead of the whole owner fleet
#   DRY_RUN=1 — report without cancelling

set -euo pipefail

OWNER="${OWNER:-hieudoanm}"
case "${DRY_RUN:-0}" in 1|true) DRY_RUN=1 ;; *) DRY_RUN=0 ;; esac

for tool in gh jq; do
  command -v "$tool" >/dev/null 2>&1 || {
    echo "error: $tool is required" >&2
    exit 1
  }
done

zombies=0
dupes=0
kept=0

cancel_run() {
  local repo="$1" run_id="$2"
  if [[ "$DRY_RUN" == "1" ]]; then
    return 0
  fi
  if ! gh api -X POST "repos/${OWNER}/${repo}/actions/runs/${run_id}/cancel" >/dev/null 2>&1; then
    # Already finished or cancelled — not a failure.
    echo "  warn: cancel ${repo}#${run_id} failed (already done?)" >&2
    return 1
  fi
  return 0
}

if [[ -n "${REPO:-}" ]]; then
  repos="$REPO"
else
  repos="$(
    gh api "users/${OWNER}/repos?per_page=100" --paginate \
      --jq '.[] | select(.fork == false and .private == false) | .name' | sort
  )"
fi

repo_count=$(grep -c . <<<"$repos" || true)

echo "scanning ${repo_count} public non-fork repos of ${OWNER}$([[ "$DRY_RUN" == "1" ]] && echo ' (dry run)')"

for repo in $repos; do
  active="$(
    gh api "repos/${OWNER}/${repo}/actions/runs?per_page=50" \
      --jq '.workflow_runs[] | select(.status == "queued" or .status == "in_progress" or .status == "waiting") | [.id, .name, .head_branch, .created_at] | @tsv' \
      2>/dev/null
  )" || continue
  [[ -z "$active" ]] && continue

  branches="$(
    gh api "repos/${OWNER}/${repo}/branches?per_page=100" --paginate \
      --jq '.[].name' 2>/dev/null
  )"

  # Group by workflow+branch: iterate groups, newest run (by created_at) last.
  keys="$(printf '%s\n' "$active" | cut -f2,3 | sort -u)"
  while IFS= read -r key; do
    [[ -z "$key" ]] && continue
    wf="${key%$'\t'*}"
    branch="${key#*$'\t'}"
    alive=1
    grep -qxF "$branch" <<<"$branches" || alive=0

    group="$(
      printf '%s\n' "$active" \
        | awk -F '\t' -v wf="$wf" -v br="$branch" '$2 == wf && $3 == br' \
        | sort -t $'\t' -k4 \
        | cut -f1
    )"

    run_count=$(grep -c . <<<"$group" || true)
    i=0
    while IFS= read -r run_id; do
      [[ -z "$run_id" ]] && continue
      last_index=$((run_count - 1))
      kind=""
      if [[ "$alive" == "0" ]]; then
        kind=zombie
      elif [[ "$i" != "$last_index" ]]; then
        kind=dupe
      fi

      if [[ -n "$kind" ]]; then
        suffix=""
        [[ "$DRY_RUN" == "1" ]] && suffix=" (would cancel)"
        if cancel_run "$repo" "$run_id"; then
          if [[ "$kind" == zombie ]]; then
            zombies=$((zombies + 1))
          else
            dupes=$((dupes + 1))
          fi
        fi
        printf '  %-6s %s#%s — %s @ %s%s\n' "$kind" "$repo" "$run_id" "$wf" "$branch" "$suffix"
        sleep 0.2 # stay friendly to the secondary rate limit
      else
        kept=$((kept + 1))
      fi
      i=$((i + 1))
    done <<<"$group"
  done <<<"$keys"
done

echo "done: ${zombies} zombies + ${dupes} duplicates cancelled, ${kept} active runs kept"
