import chalk from 'chalk';

const OLLAMA_BASE = 'http://localhost:11434';
const DEFAULT_MODEL = 'llama3';

interface TagsResponse {
  models: Array<{ name: string }>;
}

export async function isOllamaRunning(): Promise<boolean> {
  try {
    const res = await fetch(`${OLLAMA_BASE}/api/tags`);
    return res.ok;
  } catch {
    return false;
  }
}

export async function getAvailableModels(): Promise<string[]> {
  const res = await fetch(`${OLLAMA_BASE}/api/tags`);
  if (!res.ok) {
    throw new Error(`Ollama returned ${res.status}`);
  }
  const data = (await res.json()) as TagsResponse;
  return data.models.map(m => m.name);
}

export async function checkSetup(): Promise<void> {
  const running = await isOllamaRunning();

  if (!running) {
    console.error(`
  ${chalk.red('✗')} Ollama is not running.

  Start it with:    ${chalk.cyan('ollama serve')}
  Install it from:  ${chalk.cyan('https://ollama.ai')}

  Or use a cloud model by adding to ${chalk.dim('.prismrc')}:
    ${chalk.dim('{ "provider": "anthropic", "apiKey": "env:ANTHROPIC_API_KEY" }')}
`);
    process.exit(1);
  }

  const models = await getAvailableModels();
  const hasDefaultModel = models.some(name => name.startsWith(DEFAULT_MODEL));

  if (!hasDefaultModel) {
    console.error(`
  ${chalk.yellow('⚠')}  Ollama is running but ${chalk.bold(DEFAULT_MODEL)} is not installed.

  Pull it with:  ${chalk.cyan(`ollama pull ${DEFAULT_MODEL}`)}

  Or set a different model in ${chalk.dim('.prismrc')}:
    ${chalk.dim(`{ "model": "mistral" }`)}
`);
    process.exit(1);
  }

  console.log(`  ${chalk.green('✓')} Ollama is running with ${chalk.bold(DEFAULT_MODEL)}`);
}
