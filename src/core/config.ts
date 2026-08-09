import fs from 'fs';
import path from 'path';

export interface PrismConfig {
  model: string;
  maxFileSizeLines: number;
  skipPatterns: string[];
  provider: 'ollama' | 'anthropic';
  apiKey?: string;
  ollamaBaseUrl: string;
}

const DEFAULTS: PrismConfig = {
  model: 'llama3',
  maxFileSizeLines: 500,
  skipPatterns: [],
  provider: 'ollama',
  ollamaBaseUrl: 'http://localhost:11434',
};

export function loadConfig(repoRoot: string): PrismConfig {
  const rcPath = path.join(repoRoot, '.prismrc');

  if (!fs.existsSync(rcPath)) {
    return DEFAULTS;
  }

  const raw = fs.readFileSync(rcPath, 'utf8');
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(`.prismrc is not valid JSON`);
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error(`.prismrc must be a JSON object`);
  }

  return { ...DEFAULTS, ...parsed as Partial<PrismConfig> };
}

// Cloud providers are accepted in .prismrc (forward-compatible) but not
// implemented yet — fail loudly at use time instead of silently reviewing
// with Ollama anyway.
export function assertSupportedProvider(config: PrismConfig): void {
  if (config.provider !== 'ollama') {
    throw new Error(
      `provider "${config.provider}" is not supported yet — cloud fallback is on the roadmap.\n` +
        `Remove "provider" from .prismrc to review with local Ollama.`,
    );
  }
}
