# Tech Stack — prism

Every tool choice here is deliberate. This document explains what we use, why, and what we explicitly chose not to use.

---

## Language: TypeScript (Node.js)

**Why TypeScript and not Python?**

The obvious choice for an AI tool in 2025 would be Python. We chose TypeScript instead for three reasons:

1. **Distribution.** `npm install -g prism` or `npx prism init` is zero-friction for the target audience (web/fullstack devs). Python packaging (`pip`, `pipx`, virtualenvs) is a mess that kills adoption.

2. **Future roadmap.** The VS Code extension on the roadmap is TypeScript-native. Building the CLI in TypeScript means shared code between CLI and extension.

3. **Ecosystem momentum.** The AI tooling ecosystem is rapidly shifting to TypeScript. Vercel AI SDK, LangChain.js, Ollama's official JS client — the best libraries are TypeScript-first now.

**Node.js version requirement: 18+**

We use native `fetch` (available since Node 18) and avoid polyfills. Node 18 is widely installed and has LTS status.

---

## CLI Framework: commander.js

```bash
npm install commander
```

**Why commander and not yargs, meow, or oclif?**

- `commander` is the most widely used Node CLI framework (100M+ weekly downloads)
- Clean, readable API that's easy for contributors to understand
- No magic — does exactly what you tell it to
- `yargs` is powerful but the API is verbose
- `oclif` is for large CLIs with plugins — overkill for our scope
- `meow` is too minimal — no subcommand support

---

## LLM Runtime: Ollama

**Why Ollama?**

Privacy is the core value prop of prism. If we call a cloud API by default, we've broken the promise. Ollama is the best local model runner available:

- One-command install on all platforms
- Simple REST API (POST to localhost)
- Supports all the models we care about (llama3, mistral, codellama)
- Active development and good community support

**Default model: llama3 (8B)**

Balances speed and review quality. On a modern MacBook with Apple Silicon, llama3:8b reviews a typical diff in 5–10 seconds. Users with older hardware can switch to `mistral:7b` in `.prismrc` for faster (but slightly lower quality) results.

**Why not llama3:70b as default?**

Most users don't have 40GB of VRAM. The 8B model is good enough for the task and runs on any modern laptop.

**Cloud fallback**

Optional. Users can add their own API key to `.prismrc` to use Anthropic or OpenAI. We never ship with a default API key. The cloud path uses the same prompt templates as the local path.

---

## HTTP: Native fetch (Node 18+)

No library needed. Node 18's native `fetch` is fine for calling Ollama's local API.

For streaming responses from Ollama, we use the `ReadableStream` API:

```typescript
const response = await fetch('http://localhost:11434/api/generate', {
  method: 'POST',
  body: JSON.stringify({ model, prompt, stream: true }),
});

for await (const chunk of response.body) {
  // parse and print each chunk
}
```

---

## Terminal output: chalk + ora

```bash
npm install chalk ora
```

- `chalk` — terminal colors and formatting. v5 is ESM-only; we use it with `"type": "module"` in package.json.
- `ora` — spinner for "reviewing your diff..." loading state. Small, focused, does one thing well.

**Why not `ink` (React for CLIs)?**

Ink is great for complex interactive UIs. Our output is mostly linear text with some formatting — chalk + ora is significantly simpler and has zero startup overhead.

---

## Config: .prismrc (JSON)

No YAML. No TOML. Just JSON.

**Why JSON?**

Developers already know JSON. It has no ambiguities. Node can parse it with `JSON.parse`. Every editor has JSON schema support for autocomplete.

We'll publish a JSON schema for `.prismrc` so editors can validate and autocomplete it automatically.

---

## Build: tsup

```bash
npm install -D tsup
```

`tsup` bundles TypeScript into distributable JavaScript. Config:

```typescript
// tsup.config.ts
export default {
  entry: ['src/index.ts'],
  format: ['esm'],
  target: 'node18',
  clean: true,
  shims: true,
};
```

**Why tsup and not tsc directly?**

`tsc` outputs one file per source file. `tsup` bundles everything into a single file, which is what you want for a CLI — simpler to distribute, faster to start up.

**Why not esbuild directly?**

`tsup` uses esbuild under the hood but adds TypeScript type checking and sensible defaults. Same speed, less config.

---

## Testing: vitest

```bash
npm install -D vitest
```

**Why vitest and not Jest?**

- Native TypeScript support (no `ts-jest` config)
- ESM-compatible out of the box
- Same API as Jest — easy to learn if you know Jest
- Significantly faster test runner

**What we test:**

- `diff.ts` — unit tests for diff parsing (this is pure logic, easy to test)
- `config.ts` — loading, validation, defaults
- `ollama.ts` — mock the HTTP calls, test error handling
- `prompt.ts` — test that prompts include required context

**What we don't test:**

- The git hook installation (filesystem side effects, hard to unit test)
- LLM output quality (nondeterministic, can't unit test)
- Terminal output formatting (visual, test manually)

---

## Package distribution: npm

Published as `prism` on npm (pending name availability — have `@yourusername/prism` as fallback).

**`bin` field in package.json:**

```json
{
  "bin": {
    "prism": "./dist/index.js"
  }
}
```

This is what makes `npx prism init` work.

---

## What we intentionally did NOT use

| Tool | Why we skipped it |
|---|---|
| Python | Packaging friction kills adoption |
| LangChain.js | Overkill abstraction — we make one API call |
| Zod | Config validation is simple enough to do manually; avoid the dep |
| Docker | No reason to containerize a local CLI tool |
| Electron | This is a CLI, not a desktop app |
| SQLite | No persistence needed — stateless per invocation |
| ESLint + Prettier | Yes we use these but they're dev deps, not part of the shipped tool |

---

## Development setup

```bash
# Clone the repo
git clone https://github.com/yourusername/prism
cd prism

# Install dependencies
npm install

# Run in dev mode (tsx watch)
npm run dev

# Build
npm run build

# Install locally for testing
npm link
prism --version

# Run tests
npm test

# Lint
npm run lint
```

**Required local tools:**

- Node.js 18+
- npm 9+
- Ollama (for integration testing)
- A pulled model: `ollama pull llama3`

---

## Environment

No `.env` file needed for development. No secrets required to run the tool (unless testing the cloud fallback path).

If testing cloud providers, set env vars directly:
```bash
ANTHROPIC_API_KEY=sk-... npm run dev
```

Never commit API keys. Never.
