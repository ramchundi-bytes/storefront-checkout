#!/usr/bin/env bash
# Resets the demo: closes any open fix pull request, puts main back to healthy, and re-opens the
# "Simplify discount rounding" pull request with the bug, ready to merge on stage.
# Needs: git with push access to this repository, and the GitHub CLI (gh) signed in.
set -euo pipefail
cd "$(dirname "$0")/.."
BUG_BRANCH=simplify-discount-rounding
TITLE="Simplify discount rounding"

git fetch -q origin --prune
git checkout -q main
git reset -q --hard origin/main

# 1. Close open pull requests (an earlier fix, an earlier bug) and delete their branches.
for number in $(gh pr list --state open --json number -q '.[].number'); do
  gh pr close "$number" --delete-branch >/dev/null
  echo "Closed pull request $number"
done
for branch in $(git branch -r --format '%(refname:short)' | sed -n 's#^origin/##p' | grep -E '^max/' || true); do
  git push -q origin --delete "$branch" && echo "Deleted branch $branch"
done

# 2. main back to the original code and tests (a fix from an earlier run may have added a test that would catch the bug).
root_commit="$(git rev-list --max-parents=0 HEAD)"
git checkout "$root_commit" -- src test
if ! git diff --cached --quiet; then
  git commit -q -m "Reset the demo: original checkout code and tests"
  git push -q origin main
  echo "main reset to the original code (the release turns the board green in about a minute)"
else
  echo "main is already the original code"
fi

# 3. The bug, as an open pull request that passes its tests.
git checkout -q -B "$BUG_BRANCH" main
python3 - <<'PY'
import re
p = 'src/pricing.js'
s = open(p).read()
s = s.replace("if (promo.type === 'percent') return Math.round((amount * promo.value) / 100);",
              "if (promo.type === 'percent') return (amount * promo.value) / 100;")
s = s.replace("/** What a promo code takes off the discounted subtotal, in cents. */",
              "/** What a promo code takes off the discounted subtotal. Rounded once, with the order's totals. */")
s = re.sub(r"return \{ subtotal, discount, shipping, tax, total \};",
           "return { subtotal, discount: Math.round(discount), shipping, tax, total };", s)
open(p, 'w').write(s)
PY
npm test >/dev/null 2>&1 || { echo "The bug branch should pass its tests"; exit 1; }
if node monitor/synthetic.js >/dev/null; then echo "The bug didn't break the monitor; check src/pricing.js"; exit 1; fi
git commit -q -am "$TITLE" -m "Round the order's discount once, with its totals, instead of in each discount helper."
git push -q -f origin "$BUG_BRANCH"
git checkout -q main
# GitHub sometimes refuses to open a pull request for a while (a server error): try a few times, then say how to do it by hand.
BODY="Round the order's discount once, with its totals, instead of in each discount helper. No behaviour change intended; tests pass."
for attempt in 1 2 3 4; do
  if url="$(gh pr create --base main --head "$BUG_BRANCH" --title "$TITLE" --body "$BODY" 2>/dev/null)"; then
    echo "$url"
    echo "Ready: merge the pull request above on stage."
    exit 0
  fi
  [ "$attempt" -lt 4 ] && { echo "GitHub didn't open the pull request; trying again in 20 seconds."; sleep 20; }
done
repo="$(gh repo view --json nameWithOwner -q .nameWithOwner)"
echo "GitHub still won't open the pull request. The bug branch is pushed; open it by hand (title: $TITLE):"
echo "  https://github.com/$repo/compare/main...$BUG_BRANCH?expand=1"
exit 1
