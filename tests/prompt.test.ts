import { describe, it, expect } from 'vitest';
import { buildReviewPrompt, parseIssues } from '../src/core/prompt.js';
import type { FileDiff } from '../src/core/diff.js';

const sampleFile: FileDiff = {
  path: 'src/auth/login.ts',
  oldPath: null,
  language: 'typescript',
  isNew: false,
  isDeleted: false,
  isRenamed: false,
  isBinary: false,
  hunks: [
    {
      oldStart: 30,
      oldCount: 4,
      newStart: 30,
      newCount: 5,
      header: '@@ -30,4 +30,5 @@',
      lines: [
        { type: 'context', content: 'function login(email: string) {', oldLineNo: 30, newLineNo: 30 },
        { type: 'remove', content: '  const user = users[email];', oldLineNo: 31, newLineNo: null },
        { type: 'add', content: '  const user = db.find(email);', oldLineNo: null, newLineNo: 31 },
        { type: 'add', content: '  return user.token;', oldLineNo: null, newLineNo: 32 },
      ],
    },
  ],
};

describe('buildReviewPrompt', () => {
  it('includes the file path and language', () => {
    const prompt = buildReviewPrompt(sampleFile);
    expect(prompt).toContain('src/auth/login.ts');
    expect(prompt).toContain('typescript');
  });

  it('annotates lines with new line numbers and +/- markers', () => {
    const prompt = buildReviewPrompt(sampleFile);
    expect(prompt).toContain('31 + ');
    expect(prompt).toContain('- ');
    expect(prompt).toContain('const user = db.find(email);');
  });

  it('asks for structured <issue> output and forbids style nits', () => {
    const prompt = buildReviewPrompt(sampleFile);
    expect(prompt).toContain('<issue>');
    expect(prompt).toMatch(/do not comment on style/i);
  });

  it('marks new files', () => {
    const prompt = buildReviewPrompt({ ...sampleFile, isNew: true });
    expect(prompt).toContain('new="true"');
  });
});

describe('parseIssues', () => {
  it('parses a well-formed issue block', () => {
    const response = `<issue>
<line>31</line>
<severity>warning</severity>
<category>bug</category>
<message>user may be undefined; accessing .token will throw.</message>
</issue>`;
    const issues = parseIssues(response, 'src/auth/login.ts');
    expect(issues).toHaveLength(1);
    expect(issues[0]).toEqual({
      file: 'src/auth/login.ts',
      line: 31,
      severity: 'warning',
      category: 'bug',
      message: 'user may be undefined; accessing .token will throw.',
    });
  });

  it('parses multiple issues with chatter around them', () => {
    const response = `Here is my review:
<issue><line>3</line><severity>error</severity><category>security</category><message>SQL injection.</message></issue>
Some rambling.
<issue><line>9</line><severity>info</severity><category>naming</category><message>Rename x.</message></issue>`;
    const issues = parseIssues(response, 'a.ts');
    expect(issues).toHaveLength(2);
    expect(issues[0]!.severity).toBe('error');
    expect(issues[1]!.category).toBe('naming');
  });

  it('returns empty for <ok/> or free-text responses', () => {
    expect(parseIssues('<ok/>', 'a.ts')).toHaveLength(0);
    expect(parseIssues('Looks fine to me!', 'a.ts')).toHaveLength(0);
  });

  it('treats line 0 as unknown line', () => {
    const response = '<issue><line>0</line><severity>warning</severity><category>logic</category><message>m</message></issue>';
    expect(parseIssues(response, 'a.ts')[0]!.line).toBeNull();
  });

  it('normalizes unknown severities to warning', () => {
    const response = '<issue><line>1</line><severity>critical</severity><category>bug</category><message>m</message></issue>';
    expect(parseIssues(response, 'a.ts')[0]!.severity).toBe('warning');
  });

  // Real llama3 output observed in testing: category written as its own tag,
  // no <message> open tag, prose spilling outside the mangled markup.
  it('salvages a block with a mangled category tag and missing <message>', () => {
    const response = `<issue>
<line>4</line>
<severity>warning</severity>
<naming>Method returns additional property without clear indication.</message>
The new property has no documentation.
</issue>`;
    const issues = parseIssues(response, 'a.ts');
    expect(issues).toHaveLength(1);
    expect(issues[0]!.line).toBe(4);
    expect(issues[0]!.category).toBe('naming');
    expect(issues[0]!.message).toContain('Method returns additional property');
    expect(issues[0]!.message).toContain('no documentation');
  });

  it('defaults missing severity and category instead of dropping the issue', () => {
    const response = '<issue><line>7</line><message>Token is predictable.</message></issue>';
    const issues = parseIssues(response, 'a.ts');
    expect(issues).toHaveLength(1);
    expect(issues[0]!.severity).toBe('warning');
    expect(issues[0]!.category).toBe('bug');
    expect(issues[0]!.message).toBe('Token is predictable.');
  });

  it('tolerates a missing closing </issue> at end of response', () => {
    const response = '<issue><line>2</line><severity>error</severity><category>bug</category><message>Crash on null.</message>';
    const issues = parseIssues(response, 'a.ts');
    expect(issues).toHaveLength(1);
    expect(issues[0]!.message).toBe('Crash on null.');
  });

  it('drops blocks with no salvageable message', () => {
    expect(parseIssues('<issue><line>3</line></issue>', 'a.ts')).toHaveLength(0);
  });
});
