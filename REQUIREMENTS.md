# Requirements — prism

This document defines what prism must do (functional), how well it must do it (non-functional), and what it must never do (constraints). Use this when making design decisions or scoping new features.

---

## Functional Requirements

### Core — must work in v1.0

#### FR-01: Hook installation
- `prism init` must install a git pre-push hook into the current repository's `.git/hooks/` directory
- Must work on any valid git repository regardless of remote type (GitHub, GitLab, self-hosted)
- Must warn and ask for confirmation if a pre-push hook already exists
- Must not modify any other project files

#### FR-02: Diff extraction
- Must extract the diff of changes being pushed (not just staged, but the actual delta vs remote)
- Must parse the diff by file, separating additions from deletions
- Must detect and skip binary files silently
- Must detect and skip generated files (lock files, build artifacts) by default
- Must handle empty diffs (nothing to push) gracefully — print "nothing to review" and exit 0

#### FR-03: LLM review
- Must send parsed diff to a local Ollama instance
- Must stream output to the terminal progressively (not wait for full response)
- Must produce file-specific and line-specific feedback where possible
- Must categorize feedback by severity: error / warning / suggestion
- Must NOT produce feedback on style or formatting (that's what linters are for)

#### FR-04: User decision
- After displaying the review, must prompt the user: "Push anyway? (y/N)"
- Default (pressing Enter) must be NO — don't push
- Must exit 0 (allow push) if user types y/Y
- Must exit 1 (abort push) if user types n/N or presses Enter

#### FR-05: Manual review
- `prism review` must trigger a review of the current staged diff without a push
- Must work outside of a hook context (i.e. at any time)

#### FR-06: Hook management
- `prism disable` must prevent the hook from running without uninstalling it
- `prism enable` must re-enable a disabled hook
- `prism uninstall` must remove the hook entirely and clean up any prism files
- All three must confirm the action before executing

#### FR-07: Configuration
- Must load `.prismrc` from the current directory if it exists
- Must work with zero configuration (sensible defaults for everything)
- Must support at minimum: model name, strictness level, ignore patterns

#### FR-08: Error handling
- If Ollama is not running: show a clear error with instructions to start it
- If the model is not pulled: show the exact `ollama pull <model>` command to run
- If the diff is too large (> `maxFilesPerPush`): skip with a warning, don't block the push
- If the network call fails: fail gracefully and ask user if they want to push anyway

---

## Non-Functional Requirements

### NFR-01: Performance
- Review of a typical diff (5–10 files, 100–300 lines changed) must complete in **under 15 seconds** on a modern laptop (Apple M2 or equivalent)
- The hook must add **zero latency** when Ollama is not running (fail fast, don't hang)
- Startup time (from `git push` to first output) must be **under 1 second**

### NFR-02: Privacy
- **No code must ever leave the user's machine by default**
- The default configuration must use a local Ollama model
- Cloud provider support must require explicit opt-in via `.prismrc`
- The tool must never phone home, send telemetry, or check for updates automatically

### NFR-03: Reliability
- The hook must **never block a push due to its own errors** — if prism crashes, the push should proceed with a warning
- Must handle malformed diffs without crashing
- Must have a hard timeout (configurable, default 60s) after which it gives up and asks the user what to do

### NFR-04: Usability
- Setup must be achievable with **one command** (`prism init`)
- Error messages must be actionable — every error must tell the user what to do next
- Output must be readable in the terminal without scrolling for a typical diff

### NFR-05: Compatibility
- Must support **macOS** (Intel + Apple Silicon) and **Linux** (x86-64 + ARM)
- Must support **Windows** (stretch goal for v1.0, hard requirement for v1.1)
- Must work with any git remote type (GitHub, GitLab, Bitbucket, self-hosted Gitea, etc.)
- Must work in CI environments (detect CI and skip review automatically via `CI=true` env var)

### NFR-06: Installability
- Must be installable via `npx` without a global install
- Must be publishable to npm
- Must work with Node.js 18, 20, and 22

---

## Constraints (things prism must NEVER do)

| # | Constraint | Reason |
|---|---|---|
| C-01 | Never send code to a cloud service without explicit user opt-in | Core privacy promise |
| C-02 | Never block a push if prism itself crashes or errors | Reliability — prism must never become a blocker |
| C-03 | Never modify any project files other than `.git/hooks/pre-push` | Trust — users should be able to `prism uninstall` and leave zero trace |
| C-04 | Never require an API key to function | Accessibility — the tool works out of the box |
| C-05 | Never run in CI by default | CI environments are not interactive; hook would hang |
| C-06 | Never output more than 50 lines of review feedback | Quality over quantity — if everything is highlighted, nothing is |

---

## Acceptance Criteria for v1.0

The following scenarios must work end-to-end before tagging v1.0:

1. **Fresh install, no Ollama:** `npx prism init` installs the hook and shows a warning that Ollama is not detected, with instructions.

2. **Normal push, happy path:** Push 3 files of real TypeScript code → prism reviews them → shows 2 warnings → user types `y` → push succeeds.

3. **Clean diff:** Push a change with no issues → prism says "Looks good, no issues found" → push proceeds.

4. **Large diff:** Push 40 files → prism detects `maxFilesPerPush` exceeded → warns user → proceeds with push automatically.

5. **Ollama down mid-review:** Kill Ollama during review → prism detects the connection failure → asks user if they want to push anyway.

6. **Uninstall leaves no trace:** `prism uninstall` → delete `.prismrc` → the repo is identical to before `prism init` was run.

7. **CI environment:** Push in a GitHub Actions workflow with `CI=true` set → prism detects CI → skips review entirely → push proceeds.
