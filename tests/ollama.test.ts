import { describe, it, expect, vi, afterEach } from 'vitest';
import { isOllamaRunning, getAvailableModels, generate } from '../src/core/ollama.js';

// Build a fetch Response whose body streams the given NDJSON lines chunk by
// chunk — mirrors how Ollama actually delivers /api/generate output.
function ndjsonResponse(lines: string[]): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const line of lines) {
        controller.enqueue(encoder.encode(line + '\n'));
      }
      controller.close();
    },
  });
  return new Response(stream, { status: 200 });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('isOllamaRunning', () => {
  it('returns true when /api/tags responds ok', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 200 })));
    expect(await isOllamaRunning()).toBe(true);
  });

  it('returns false when fetch throws (server down)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('ECONNREFUSED')));
    expect(await isOllamaRunning()).toBe(false);
  });
});

describe('getAvailableModels', () => {
  it('returns model names', async () => {
    const body = JSON.stringify({ models: [{ name: 'llama3:latest' }, { name: 'mistral:7b' }] });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(body, { status: 200 })));
    expect(await getAvailableModels()).toEqual(['llama3:latest', 'mistral:7b']);
  });

  it('throws on non-ok response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 500 })));
    await expect(getAvailableModels()).rejects.toThrow('500');
  });
});

describe('generate', () => {
  it('concatenates streamed tokens and calls onToken per chunk', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        ndjsonResponse([
          JSON.stringify({ response: 'Hello' }),
          JSON.stringify({ response: ' world' }),
          JSON.stringify({ done: true }),
        ]),
      ),
    );

    const tokens: string[] = [];
    const result = await generate({
      model: 'llama3',
      prompt: 'hi',
      onToken: t => tokens.push(t),
    });

    expect(result).toBe('Hello world');
    expect(tokens).toEqual(['Hello', ' world']);
  });

  it('sends stream: true with model and prompt', async () => {
    const fetchMock = vi.fn().mockResolvedValue(ndjsonResponse([JSON.stringify({ done: true })]));
    vi.stubGlobal('fetch', fetchMock);

    await generate({ model: 'mistral', prompt: 'review this' });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:11434/api/generate');
    expect(JSON.parse(init.body as string)).toEqual({
      model: 'mistral',
      prompt: 'review this',
      stream: true,
    });
  });

  it('throws when Ollama reports an error mid-stream', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(ndjsonResponse([JSON.stringify({ error: 'model not found' })])),
    );
    await expect(generate({ model: 'nope', prompt: 'x' })).rejects.toThrow('model not found');
  });

  it('throws on non-ok HTTP status', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 404 })));
    await expect(generate({ model: 'llama3', prompt: 'x' })).rejects.toThrow('404');
  });
});
