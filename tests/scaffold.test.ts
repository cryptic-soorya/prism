import { describe, it, expect } from 'vitest';

describe('scaffold', () => {
  it('vitest is configured correctly', () => {
    expect(true).toBe(true);
  });

  it('TypeScript types work', () => {
    const greet = (name: string): string => `hello ${name}`;
    expect(greet('prism')).toBe('hello prism');
  });
});
