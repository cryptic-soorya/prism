#!/bin/sh
# prism pre-push hook — installed by `prism init`
# Reviews the diff being pushed with a local LLM before it leaves your machine.

# Respect `prism disable` without uninstalling.
GIT_DIR=$(git rev-parse --git-dir 2>/dev/null)
if [ -f "$GIT_DIR/prism-disabled" ]; then
  exit 0
fi

# 1. Node.js must be available.
if ! command -v node >/dev/null 2>&1; then
  echo "prism: node not found — skipping review" >&2
  exit 0
fi

# 2. Ollama must be up; if not, warn but don't block the push.
if ! curl -sf -o /dev/null --max-time 2 http://localhost:11434/api/tags; then
  echo "prism: Ollama is not running — skipping review (start it with 'ollama serve')" >&2
  exit 0
fi

# 3. Run the review. Git's ref info on our stdin is forwarded to prism.
#    Exit 0 allows the push, exit 1 aborts it.
#    Prefer the installed binary; fall back to a local npx resolve. Never let
#    npx auto-install here — the npm package is `git-prism`, and a bare
#    `npx prism` would fetch an unrelated package.
if command -v prism >/dev/null 2>&1; then
  prism review --hook-mode
elif npx --no-install git-prism --version >/dev/null 2>&1; then
  npx --no-install git-prism review --hook-mode
else
  echo "prism: git-prism is not installed — skipping review (npm i -g git-prism)" >&2
  exit 0
fi
exit $?
