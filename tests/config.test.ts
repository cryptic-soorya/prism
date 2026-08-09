import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { loadConfig, assertSupportedProvider } from '../src/core/config.js';

function makeTmpDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'prism-config-test-'));
}

describe('loadConfig', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = makeTmpDir();
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  describe('no .prismrc present', () => {
    it('returns all defaults', () => {
      const cfg = loadConfig(tmpDir);
      expect(cfg.model).toBe('llama3');
      expect(cfg.maxFileSizeLines).toBe(500);
      expect(cfg.skipPatterns).toEqual([]);
      expect(cfg.provider).toBe('ollama');
      expect(cfg.ollamaBaseUrl).toBe('http://localhost:11434');
      expect(cfg.apiKey).toBeUndefined();
    });
  });

  describe('valid .prismrc', () => {
    it('overrides model', () => {
      fs.writeFileSync(path.join(tmpDir, '.prismrc'), JSON.stringify({ model: 'mistral' }));
      expect(loadConfig(tmpDir).model).toBe('mistral');
    });

    it('overrides maxFileSizeLines', () => {
      fs.writeFileSync(path.join(tmpDir, '.prismrc'), JSON.stringify({ maxFileSizeLines: 200 }));
      expect(loadConfig(tmpDir).maxFileSizeLines).toBe(200);
    });

    it('overrides skipPatterns', () => {
      const patterns = ['src/generated/**', '*.snap'];
      fs.writeFileSync(path.join(tmpDir, '.prismrc'), JSON.stringify({ skipPatterns: patterns }));
      expect(loadConfig(tmpDir).skipPatterns).toEqual(patterns);
    });

    it('overrides provider and apiKey', () => {
      fs.writeFileSync(
        path.join(tmpDir, '.prismrc'),
        JSON.stringify({ provider: 'anthropic', apiKey: 'env:ANTHROPIC_API_KEY' }),
      );
      const cfg = loadConfig(tmpDir);
      expect(cfg.provider).toBe('anthropic');
      expect(cfg.apiKey).toBe('env:ANTHROPIC_API_KEY');
    });

    it('merges partial overrides — defaults survive for unset fields', () => {
      fs.writeFileSync(path.join(tmpDir, '.prismrc'), JSON.stringify({ model: 'codellama' }));
      const cfg = loadConfig(tmpDir);
      expect(cfg.model).toBe('codellama');
      expect(cfg.maxFileSizeLines).toBe(500);
      expect(cfg.provider).toBe('ollama');
    });

    it('accepts empty object (all defaults)', () => {
      fs.writeFileSync(path.join(tmpDir, '.prismrc'), '{}');
      const cfg = loadConfig(tmpDir);
      expect(cfg.model).toBe('llama3');
    });
  });

  describe('invalid .prismrc', () => {
    it('throws on malformed JSON', () => {
      fs.writeFileSync(path.join(tmpDir, '.prismrc'), '{ model: "missing-quotes" }');
      expect(() => loadConfig(tmpDir)).toThrow('.prismrc is not valid JSON');
    });

    it('throws when root value is an array', () => {
      fs.writeFileSync(path.join(tmpDir, '.prismrc'), '["model", "llama3"]');
      expect(() => loadConfig(tmpDir)).toThrow('.prismrc must be a JSON object');
    });

    it('throws when root value is a string', () => {
      fs.writeFileSync(path.join(tmpDir, '.prismrc'), '"llama3"');
      expect(() => loadConfig(tmpDir)).toThrow('.prismrc must be a JSON object');
    });

    it('throws when root value is null', () => {
      fs.writeFileSync(path.join(tmpDir, '.prismrc'), 'null');
      expect(() => loadConfig(tmpDir)).toThrow('.prismrc must be a JSON object');
    });
  });

  describe('assertSupportedProvider', () => {
    it('accepts the ollama provider', () => {
      expect(() => assertSupportedProvider(loadConfig(tmpDir))).not.toThrow();
    });

    it('rejects cloud providers with a roadmap message', () => {
      fs.writeFileSync(path.join(tmpDir, '.prismrc'), JSON.stringify({ provider: 'anthropic' }));
      expect(() => assertSupportedProvider(loadConfig(tmpDir))).toThrow(/not supported yet/);
    });
  });
});
