import chalk from 'chalk';

const DEFAULT_BASE = 'http://localhost:11434';
const DEFAULT_MODEL = 'llama3';

interface TagsResponse {
  models: Array<{ name: string }>;
}

// One JSON object per line arrives while streaming; `done: true` on the last.
interface GenerateChunk {
  response?: string;
  done?: boolean;
  error?: string;
}

export interface GenerateOptions {
  model: string;
  prompt: string;
  baseUrl?: string;
  // Called with each token as it streams in — lets the terminal show
  // progress instead of a dead 10-second pause.
  onToken?: (token: string) => void;
}

export async function isOllamaRunning(baseUrl = DEFAULT_BASE): Promise<boolean> {
  try {
    const res = await fetch(`${baseUrl}/api/tags`);
    return res.ok;
  } catch {
    return false;
  }
}

export async function getAvailableModels(baseUrl = DEFAULT_BASE): Promise<string[]> {
  const res = await fetch(`${baseUrl}/api/tags`);
  if (!res.ok) {
    throw new Error(`Ollama returned ${res.status}`);
  }
  const data = (await res.json()) as TagsResponse;
  return data.models.map(m => m.name);
}

// Streams a completion from Ollama and returns the full concatenated text.
// Streaming is non-negotiable per CLAUDE.md: a silent multi-second wait
// feels broken, progressive output feels fast.
export async function generate(options: GenerateOptions): Promise<string> {
  const baseUrl = options.baseUrl ?? DEFAULT_BASE;

  const res = await fetch(`${baseUrl}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: options.model,
      prompt: options.prompt,
      stream: true,
    }),
  });

  if (!res.ok || res.body === null) {
    throw new Error(`Ollama generate failed with status ${res.status}`);
  }

  const decoder = new TextDecoder();
  let full = '';
  let buffered = '';

  for await (const chunk of res.body) {
    buffered += decoder.decode(chunk as Uint8Array, { stream: true });

    // NDJSON: complete lines are parseable, the tail may be a partial object.
    const lines = buffered.split('\n');
    buffered = lines.pop() ?? '';

    for (const line of lines) {
      if (!line.trim()) continue;
      let parsed: GenerateChunk;
      try {
        parsed = JSON.parse(line) as GenerateChunk;
      } catch {
        continue; // partial or malformed line — wait for more data
      }
      if (parsed.error) {
        throw new Error(`Ollama error: ${parsed.error}`);
      }
      if (parsed.response) {
        full += parsed.response;
        options.onToken?.(parsed.response);
      }
    }
  }

  return full;
}

export async function checkSetup(model = DEFAULT_MODEL, baseUrl = DEFAULT_BASE): Promise<void> {
  const running = await isOllamaRunning(baseUrl);

  if (!running) {
    console.error(`
  ${chalk.red('✗')} Ollama is not running.

  Start it with:    ${chalk.cyan('ollama serve')}
  Install it from:  ${chalk.cyan('https://ollama.ai')}
`);
    process.exit(1);
  }

  const models = await getAvailableModels(baseUrl);
  const hasModel = models.some(name => name.startsWith(model));

  if (!hasModel) {
    console.error(`
  ${chalk.yellow('⚠')}  Ollama is running but ${chalk.bold(model)} is not installed.

  Pull it with:  ${chalk.cyan(`ollama pull ${model}`)}

  Or set a different model in ${chalk.dim('.prismrc')}:
    ${chalk.dim(`{ "model": "mistral" }`)}
`);
    process.exit(1);
  }

  console.log(`  ${chalk.green('✓')} Ollama is running with ${chalk.bold(model)}`);
}
