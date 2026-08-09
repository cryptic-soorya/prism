import type { FileDiff } from './diff.js';

export type IssueSeverity = 'error' | 'warning' | 'info';

export interface ReviewIssue {
  file: string;
  line: number | null;
  severity: IssueSeverity;
  category: string;
  message: string;
}

// Categories are deliberately narrow. Asking a small local model for general
// "code quality" opinions produces noise; asking for specific defect classes
// produces signal.
const CATEGORIES = ['bug', 'security', 'logic', 'naming'] as const;

const SYSTEM_INSTRUCTIONS = `You are a precise code reviewer running locally before a git push.
Review ONLY the changed lines shown. Report ONLY concrete problems in these categories: ${CATEGORIES.join(', ')}.
Do NOT comment on style, formatting, or general code quality.
Do NOT invent issues. If the change looks fine, output <ok/> and nothing else.

For each real problem, output exactly one issue block:
<issue>
<line>NEW line number the problem is on, or 0 if unknown</line>
<severity>error|warning|info</severity>
<category>bug|security|logic|naming</category>
<message>One or two short, direct sentences. No hedging.</message>
</issue>`;

function renderHunks(file: FileDiff): string {
  // Rebuild a compact annotated diff: the model gets NEW line numbers inline
  // so it can cite them back to us accurately.
  const parts: string[] = [];
  for (const hunk of file.hunks) {
    const lines = hunk.lines.map(l => {
      const marker = l.type === 'add' ? '+' : l.type === 'remove' ? '-' : ' ';
      const lineNo = l.newLineNo ?? l.oldLineNo ?? 0;
      return `${String(lineNo).padStart(4)} ${marker} ${l.content}`;
    });
    parts.push(lines.join('\n'));
  }
  return parts.join('\n...\n');
}

export function buildReviewPrompt(file: FileDiff): string {
  return `${SYSTEM_INSTRUCTIONS}

<file path="${file.path}" language="${file.language}"${file.isNew ? ' new="true"' : ''}>
${renderHunks(file)}
</file>

Review the changes above.`;
}

// Tolerate a missing </issue> at the end of the response — models sometimes
// stop mid-block.
const ISSUE_BLOCK_RE = /<issue>([\s\S]*?)(?:<\/issue>|$)/g;

function normalizeSeverity(raw: string | undefined): IssueSeverity {
  return raw === 'error' || raw === 'warning' || raw === 'info' ? raw : 'warning';
}

// Local models don't always follow instructions perfectly, so each field is
// extracted independently with a fallback. A finding with a mangled category
// tag is still a finding — dropping it silently is worse than showing it with
// a default. Only blocks with no salvageable message are dropped.
function parseIssueBlock(block: string, filePath: string): ReviewIssue | null {
  const line = parseInt(/<line>\s*(\d+)/.exec(block)?.[1] ?? '0', 10);
  const severity = normalizeSeverity(/<severity>\s*(\w+)/.exec(block)?.[1]);

  // Models sometimes write the category as its own tag (`<naming>` instead of
  // `<category>naming</category>`), so accept both spellings.
  const category =
    /<category>\s*(\w+)/.exec(block)?.[1] ??
    new RegExp(`<(${CATEGORIES.join('|')})>`).exec(block)?.[1] ??
    'bug';

  let message = /<message>([\s\S]*?)(?:<\/message>|$)/.exec(block)?.[1];
  if (message === undefined) {
    // No <message> tag at all — strip the structured fields and any remaining
    // markup, and treat whatever prose is left as the message.
    message = block
      .replace(/<line>[\s\S]*?(<\/line>|$)/g, '')
      .replace(/<severity>[\s\S]*?(<\/severity>|$)/g, '')
      .replace(/<category>[\s\S]*?(<\/category>|$)/g, '');
  }
  message = message.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

  if (message === '') {
    return null;
  }

  return {
    file: filePath,
    line: line > 0 ? line : null,
    severity,
    category,
    message,
  };
}

export function parseIssues(response: string, filePath: string): ReviewIssue[] {
  const issues: ReviewIssue[] = [];
  let m: RegExpExecArray | null;

  while ((m = ISSUE_BLOCK_RE.exec(response)) !== null) {
    const issue = parseIssueBlock(m[1]!, filePath);
    if (issue !== null) {
      issues.push(issue);
    }
  }

  return issues;
}
