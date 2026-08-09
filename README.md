# prism 🔍

> Your code gets reviewed. Before it ever leaves your machine.

`prism` is a zero-config git pre-push hook that runs a **local LLM** over your diff and catches bugs, missing edge cases, and bad patterns — before they hit CI, before your teammates see them, before they become production incidents.

**No cloud. No API keys. No code leaves your machine.**

```bash
npx git-prism init
```

---

## What it looks like

```
$ git push origin main

  prism — reviewing 2 files with llama3

  ⚠  src/auth/login.ts — line 34
     No rate limiting on login attempts. A simple loop could brute-force this.

  ⚠  src/auth/login.ts — line 61
     Password compared with ==. Use a timing-safe comparison (crypto.timingSafeEqual).

  ✓  src/auth/session.ts

  Push anyway? [Y/n]
```

---

## Why this exists

Code review catches bugs. But code review happens *after* you push — after CI runs, after your teammates get a notification, after context is lost. By then, fixing it is friction.

`prism` moves the review to the moment that matters: **right before you push.**

It's not trying to replace your teammates. It's trying to make sure you never send them something embarrassing again.

---

## Features

- 🔒 **Fully local** — runs on Ollama (llama3, mistral, codellama, your choice)
- ⚡ **Fast** — streams output as the model thinks; reviews a typical diff in seconds
- 🎯 **Diff-aware** — reviews exactly the commits being pushed, nothing else
- 🛠 **Configurable** — set model, skip patterns, and size limits via `.prismrc`
- 📦 **Zero friction setup** — one command installs the hook into any repo
- 🚦 **Never traps you** — "Push anyway? [Y/n]" is always available, and `prism disable` pauses it instantly

---

## Requirements

- [Node.js](https://nodejs.org) v18+
- [Ollama](https://ollama.ai) installed and running locally
- A pulled model: `ollama pull llama3` (or mistral, codellama, etc.)
- A git repo (obviously)

---

## Installation

### 1. Install Ollama

```bash
# macOS
brew install ollama

# Linux
curl -fsSL https://ollama.ai/install.sh | sh
```

### 2. Pull a model

```bash
ollama pull llama3        # recommended — best balance of speed and quality
# or
ollama pull mistral       # faster, slightly less thorough
# or
ollama pull codellama     # code-specialized, great for typed languages
```

### 3. Install prism into your repo

```bash
cd your-project
npx git-prism init
```

That's it. The pre-push hook is now active. (Or install globally with `npm i -g git-prism` — the command is `prism` either way.)

---

## Configuration

Optional. Create a `.prismrc` file (JSON) in your repo root:

```json
{
  "model": "llama3",
  "maxFileSizeLines": 500,
  "skipPatterns": ["*.generated.ts", "vendor/"],
  "ollamaBaseUrl": "http://localhost:11434"
}
```

| Option | What it does | Default |
|---|---|---|
| `model` | any Ollama model name | `"llama3"` |
| `maxFileSizeLines` | files with more changed lines are skipped with a warning | `500` |
| `skipPatterns` | glob patterns (`*.snap`) or directory prefixes (`vendor/`) to skip | `[]` |
| `ollamaBaseUrl` | where Ollama listens | `"http://localhost:11434"` |

See [`.prismrc.example`](./.prismrc.example) for a starting point.

> **Cloud models?** Not yet — local-first is the point. A `provider: "anthropic"` fallback for machines that can't run a local model is on the roadmap; setting it today fails with a clear error rather than silently reviewing in the cloud.

---

## Usage

Once installed, `prism` runs automatically on every `git push` and reviews exactly the commits being pushed. If it finds issues, it asks before letting the push through. That's the whole UX.

You can also run it manually:

```bash
npx git-prism review            # review your uncommitted changes
npx git-prism review --staged   # review only staged changes
npx git-prism review -m mistral # one-off model override
npx git-prism disable           # temporarily disable the hook
npx git-prism enable            # re-enable
npx git-prism uninstall         # remove hook from this repo
```

Manual reviews are informational only — they never block anything.

---

## How it works

1. `git push` triggers the pre-push hook
2. prism diffs the range being pushed (local SHA against the remote's)
3. The diff is parsed and chunked by file; binary files, merge commits, and oversized files are skipped
4. Each file's changes go to your local Ollama instance with line-number context
5. Issues are printed inline in the terminal — file, line, and what's wrong
6. You decide: push anyway, or fix first

If Ollama isn't running, the hook warns and lets the push through — prism fails open, never holds your work hostage. The entire review happens on your machine. No data leaves.

---

## vs. other tools

| | prism | GitHub Copilot Review | SonarQube | Manual review |
|---|---|---|---|---|
| Runs before push | ✅ | ❌ | ❌ | ❌ |
| 100% local / private | ✅ | ❌ | ❌ | ✅ |
| Zero config | ✅ | ❌ | ❌ | ✅ |
| Catches logic bugs | ✅ | ✅ | ⚠️ | ✅ |
| Free | ✅ | ❌ | ⚠️ | ✅ |

---

## Roadmap

- [ ] Windows support
- [ ] Cloud model fallback (Anthropic / OpenAI) for machines without a local GPU
- [ ] VS Code extension with inline annotations
- [ ] Review summary in PR description (GitHub Action)
- [ ] Team-level `.prismrc` via remote config URL
- [ ] Custom review personas ("review like a security engineer")

---

## Contributing

PRs welcome. See [CONTRIBUTING.md](./CONTRIBUTING.md) for setup instructions.

Issues, feature requests, and feedback: [open an issue](https://github.com/cryptic-soorya/prism/issues)

---

## License

[MIT](./LICENSE) — do whatever you want with it.

---

<p align="center">Built by <a href="https://github.com/cryptic-soorya">@cryptic-soorya</a></p>
