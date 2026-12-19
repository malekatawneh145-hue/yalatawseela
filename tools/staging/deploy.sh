#!/bin/bash
# ينشر فرع claude/fixes-review كنسخة تجربة على main/staging/ (التطبيق الحقيقي ما بيتأثر)
set -e
BR=${BR:-claude/fixes-review}
W=$(mktemp -d)
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=${ROOT:-$(cd "$HERE/../../.." && pwd)}
for R in yalatawseela captain; do
  cd $ROOT/$R
  git fetch -q origin main:refs/remotes/origin/main
  rm -rf $W/$R; git worktree prune
  git worktree add -q --detach $W/$R origin/main
  rm -rf $W/$R/staging; mkdir -p $W/$R/staging
  git archive $BR | tar -x -C $W/$R/staging --exclude=docs --exclude=sql --exclude=.github --exclude=staging --exclude=tools
  python3 -I "$HERE/mark.py" $W/$R/staging $R "$(git rev-parse --short $BR)"
  cd $W/$R
  git add -A staging
  if git diff --cached --quiet; then echo "$R: no change"; else
    git commit -qm "staging: update from $BR $(git -C $ROOT/$R rev-parse --short $BR)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01FCHeGw7Jp89Y7QEnjidE4V"
    git push -q origin HEAD:main && echo "$R: pushed staging"
  fi
  cd $ROOT/$R; git worktree remove --force $W/$R
done
