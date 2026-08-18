# prism

A git pre-push hook that runs your diff past a local LLM (via [Ollama](https://ollama.ai)) before it leaves your machine. It catches the stuff a second pair of eyes usually catches — a missing edge case, an unsafe comparison, a rate limit you forgot — right before you push, not after CI or a teammate finds it.

Nothing leaves your machine. There's no API key, no account, and no network call except to `localhost:11434`.

```bash
npx git-prism init
```

## Example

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

## Requirements

- [Node.js](https://nodejs.org) v18+
- [Ollama](https://ollama.ai) installed and running
- A pulled model, e.g. `ollama pull llama3`

## Install

```bash
# 1. Install Ollama
brew install ollama              # macOS
curl -fsSL https://ollama.ai/install.sh | sh   # Linux

# 2. Pull a model
ollama pull llama3

# 3. Install the hook in your repo
cd your-project
npx git-prism init
```

That's it — the pre-push hook is now active. You can also install globally with `npm i -g git-prism`; the command is `prism` either way.

## Usage

Once installed, `prism` runs automatically on every `git push`, reviewing exactly the commits being pushed. If it finds something, it asks before letting the push through.

```bash
npx git-prism review            # review your uncommitted changes
npx git-prism review --staged   # review only staged changes
npx git-prism review -m mistral # one-off model override
npx git-prism disable           # temporarily disable the hook
npx git-prism enable            # re-enable
npx git-prism uninstall         # remove the hook from this repo
```

Manual `review` runs are informational only — they never block anything.

If Ollama isn't running when you push, prism warns and lets the push through. It fails open; it never holds your work hostage.

## Configuration

Optional. Add a `.prismrc` (JSON) to your repo root:

```json
{
  "model": "llama3",
  "maxFileSizeLines": 500,
  "skipPatterns": ["*.generated.ts", "vendor/"],
  "ollamaBaseUrl": "http://localhost:11434"
}
```

| Option | Description | Default |
|---|---|---|
| `model` | any Ollama model name | `"llama3"` |
| `maxFileSizeLines` | files with more changed lines are skipped with a warning | `500` |
| `skipPatterns` | glob patterns (`*.snap`) or directory prefixes (`vendor/`) to skip | `[]` |
| `ollamaBaseUrl` | where Ollama listens | `"http://localhost:11434"` |

See [`.prismrc.example`](./.prismrc.example) for a starting point.

Cloud models aren't supported yet — local-first is the point of the tool. `.prismrc` accepts a `provider` field for forward compatibility, but setting it to anything other than `"ollama"` currently fails with an explicit error rather than silently doing something else.

## How it works

1. `git push` triggers the pre-push hook.
2. prism diffs the range being pushed (your local SHA against the remote's).
3. The diff is parsed and chunked by file; binary files, merge commits, and oversized files are skipped.
4. Each file goes to your local Ollama instance with line-number context.
5. Issues print inline — file, line, and what's wrong.
6. You decide whether to push anyway or go fix it.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for local setup and PR guidelines. Issues and feature requests go [here](https://github.com/cryptic-soorya/prism/issues).

## License

[MIT](./LICENSE)
