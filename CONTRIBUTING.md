# Contributing to prism

First: thank you. Open source only works because people care enough to contribute.

This guide covers how to get set up, how we work, and how to get your first PR merged.

---

## Is this your first open source contribution?

No problem. Here's the TL;DR of how this works:

1. **Fork** this repo (click Fork on GitHub — makes your own copy)
2. **Clone** your fork: `git clone https://github.com/YOUR_USERNAME/prism.git`
3. **Make your changes** in a new branch: `git checkout -b my-fix`
4. **Push** your branch: `git push origin my-fix`
5. **Open a Pull Request** on GitHub from your fork to this repo

That's it. We'll review it, give feedback, and merge when it's ready.

---

## Getting set up locally

### 1. Prerequisites

Make sure you have these installed:

```bash
node --version    # needs to be v18 or higher
npm --version     # v9 or higher
git --version     # any recent version
```

Install Ollama (needed for integration testing):
- **macOS:** `brew install ollama`
- **Linux:** `curl -fsSL https://ollama.ai/install.sh | sh`
- **Windows:** download from https://ollama.ai

Pull a model:
```bash
ollama pull llama3
```

### 2. Fork and clone

```bash
# Fork on GitHub first, then:
git clone https://github.com/YOUR_USERNAME/prism.git
cd prism
```

### 3. Install dependencies

```bash
npm install
```

### 4. Build and link

```bash
npm run build
npm link          # makes `prism` available as a global command
prism --version   # should print the version
```

### 5. Run tests

```bash
npm test
```

All tests should pass on a clean clone. If they don't, open an issue — that's a bug on our end.

### 6. Run in dev mode

```bash
npm run dev       # watches src/ and recompiles on change
```

---

## How to find something to work on

**Start with issues labeled `good first issue`** — these are scoped specifically for new contributors and have clear acceptance criteria.

**Want to fix something you found?** Open an issue first describing the bug or feature. We'll confirm it's in scope before you spend time on it. There's nothing worse than writing code that doesn't get merged because it was never going to fit.

**Want to add a feature?** Same thing — open a discussion issue first. Features need to fit the scope and philosophy of the project: local-first, zero-config, and privacy-preserving by default.

---

## Code style

We use ESLint and Prettier. Run them before committing:

```bash
npm run lint        # check for issues
npm run lint:fix    # auto-fix what can be fixed
npm run format      # run prettier
```

Your PR will fail CI if lint has errors.

**General principles:**
- No `any` types. Define proper interfaces.
- Short functions. If a function is doing two things, split it.
- Comments explain *why*, not *what*. The code says what.
- Error messages should be human-readable, not stack traces.

---

## Writing tests

Every non-trivial change needs a test. We use `vitest`.

```bash
npm test              # run all tests once
npm run test:watch    # watch mode
npm test -- diff.test # run a specific test file
```

Where to put tests: `tests/` directory, mirroring the structure of `src/`.

What to test:
- Pure logic functions (diff parsing, config loading, prompt assembly)
- Error handling paths
- Edge cases (empty diffs, binary files, merge commits)

What not to test:
- Terminal output formatting (test visually)
- LLM output quality (nondeterministic)

---

## Commit messages

We follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat: add GitLab API support
fix: handle binary files in diff parser
docs: update Ollama setup instructions
chore: upgrade commander to v12
test: add edge cases for empty diff
```

This makes the changelog automatic and keeps the git history readable.

---

## Pull request checklist

Before submitting a PR, make sure:

- [ ] `npm run build` succeeds
- [ ] `npm test` passes
- [ ] `npm run lint` has no errors
- [ ] You've tested your change manually (not just with unit tests)
- [ ] The PR description explains *what* you changed and *why*
- [ ] New features have corresponding docs updates

---

## What happens after you open a PR

1. CI runs automatically (build + test + lint)
2. A maintainer reviews within a few days
3. We may ask for changes — this is normal and not a rejection
4. Once approved, we squash-merge and you're in the contributors list

---

## Things we will always accept

- Bug fixes with reproduction steps
- Documentation improvements
- Test coverage for existing code
- Performance improvements with benchmarks
- New integrations (GitLab, Jira, etc.) that follow the existing patterns

## Things we will not accept

- Breaking changes to the CLI interface without prior discussion
- New dependencies without a strong reason
- Features that only work on one platform
- Code that reduces privacy guarantees (e.g. sending code to cloud by default)

---

## Questions?

Open a [GitHub Discussion](https://github.com/cryptic-soorya/prism/discussions) or drop a comment on the relevant issue. We're friendly.

By participating you agree to our [Code of Conduct](./CODE_OF_CONDUCT.md).
