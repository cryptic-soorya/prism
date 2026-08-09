import chalk from 'chalk';
import type { ReviewIssue } from '../core/prompt.js';

const SEVERITY_ICON: Record<ReviewIssue['severity'], string> = {
  error: chalk.red('✗'),
  warning: chalk.yellow('⚠'),
  info: chalk.blue('ℹ'),
};

// Target format (from CLAUDE.md):
//   ⚠  src/auth/login.ts — line 34
//      No rate limiting on login attempts. A simple loop could brute-force this.
export function formatIssue(issue: ReviewIssue): string {
  const icon = SEVERITY_ICON[issue.severity];
  const location =
    issue.line !== null
      ? `${chalk.bold(issue.file)} — line ${issue.line}`
      : chalk.bold(issue.file);
  return `  ${icon}  ${location}\n     ${issue.message}`;
}

export function printIssues(issues: ReviewIssue[]): void {
  for (const issue of issues) {
    console.log(`\n${formatIssue(issue)}`);
  }
}

export function printSummary(fileCount: number, issues: ReviewIssue[]): void {
  const errors = issues.filter(i => i.severity === 'error').length;
  const warnings = issues.filter(i => i.severity === 'warning').length;

  console.log('');
  if (issues.length === 0) {
    console.log(`  ${chalk.green('✓')} ${fileCount} file${fileCount === 1 ? '' : 's'} reviewed — no issues found`);
    return;
  }

  const parts: string[] = [];
  if (errors > 0) parts.push(chalk.red(`${errors} error${errors === 1 ? '' : 's'}`));
  if (warnings > 0) parts.push(chalk.yellow(`${warnings} warning${warnings === 1 ? '' : 's'}`));
  const infos = issues.length - errors - warnings;
  if (infos > 0) parts.push(chalk.blue(`${infos} note${infos === 1 ? '' : 's'}`));

  console.log(`  ${fileCount} file${fileCount === 1 ? '' : 's'} reviewed — ${parts.join(', ')}`);
}

export function printSkipped(reason: string): void {
  console.log(`  ${chalk.dim(`— ${reason}`)}`);
}
