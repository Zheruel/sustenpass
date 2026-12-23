#!/bin/bash
# Puts the committed state on GitHub, as one commit on top of the last release.
# The working history stays here: it is large and holds private notes.
#   bash tools/release.sh "What is new" [--dry]
set -e
KEEP_BACK=(TEAM.md HANDOFF.md src/sound/pack.py src/sound/discover.py)
# The engine recordings are cut from other people's videos.
[ "$SOUND" = 1 ] || KEEP_BACK+=(public/sound/gt3.js)
[ -n "$1" ] || { echo 'Say what is new'; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo 'Commit first'; exit 1; }
export GIT_INDEX_FILE=$(mktemp -u); trap 'rm -f "$GIT_INDEX_FILE"' EXIT
git read-tree HEAD; git rm -q --cached --ignore-unmatch "${KEEP_BACK[@]}"
tree=$(git write-tree)
private='/User''s/|@gmai''l'
if git grep -nIE "$private" "$tree" | cut -c1-160 | grep .; then echo 'Personal paths inside'; exit 1; fi
git fetch -q github main 2>/dev/null || true
last=$(git rev-parse -q --verify refs/remotes/github/main || true)
who=$(gh api user --jq .login); mail=$(gh api user --jq '"\(.id)+\(.login)@users.noreply.github.com"')
commit=$(GIT_AUTHOR_NAME=$who GIT_AUTHOR_EMAIL=$mail GIT_COMMITTER_NAME=$who GIT_COMMITTER_EMAIL=$mail git commit-tree "$tree" ${last:+-p $last} -m "$1")
git branch -f release "$commit"; echo "release is $commit"
[ "$2" = --dry ] || git push github release:main
