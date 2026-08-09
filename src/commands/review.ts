import fs from 'fs';
import readline from 'readline';
import chalk from 'chalk';
import ora from 'ora';
import { getStagedDiff, getPushDiff } from '../core/diff.js';
import type { ParsedDiff } from '../core/diff.js';
import { loadConfig, assertSupportedProvider } from '../core/config.js';
import { checkSetup, generate } from '../core/ollama.js';
import { buildReviewPrompt, parseIssues } from '../core/prompt.js';
import type { ReviewIssue } from '../core/prompt.js';
import { getRepoRoot } from '../core/git.js';

export interface ReviewOptions {
  model?: string;
  staged?: boolean;
  hookMode?: boolean;
}

// In hook mode git feeds "<local_ref> <local_sha> <remote_ref> <remote_sha>"
// lines on stdin — one per ref being pushed.
async function readHookStdin(): Promise<Array<{ localSha: string; remoteSha: string }>> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks)
    .toString('utf8')
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean)
    .map(line => {
      const [, localSha, , remoteSha] = line.split(' ');
      return { localSha: localSha ?? '', remoteSha: remoteSha ?? '' };
    })
    .filter(r => r.localSha !== '' && !/^0+$/.test(r.localSha)); // all-zero local = branch deletion, nothing to review
}

// stdin belongs to git in hook mode, so the confirmation prompt must go
// through the controlling terminal instead.
async function confirmPush(): Promise<boolean> {
  // createReadStream never throws synchronously — open errors arrive as an
  // async 'error' event, so the no-terminal case (CI, sandboxes) must be
  // handled there. No terminal means no one to confirm: abort the push.
  const answer = await new Promise<string | null>(resolve => {
    const tty = fs.createReadStream('/dev/tty');

    tty.once('error', () => resolve(null));
    tty.once('open', () => {
      const rl = readline.createInterface({ input: tty, output: process.stderr });
      rl.question(chalk.bold('\n  Push anyway? [Y/n] '), reply => {
        rl.close();
        tty.close();
        resolve(reply);
      });
    });
  });

  if (answer === null) {
    console.error(chalk.dim('\n  No terminal available to confirm — aborting push.'));
    return false;
  }

  return answer.trim() === '' || /^y(es)?$/i.test(answer.trim());
}

async function reviewFiles(diff: ParsedDiff, model: string, baseUrl: string): Promise<ReviewIssue[]> {
  const allIssues: ReviewIssue[] = [];

  for (const file of diff.files) {
    const spinner = ora({ text: chalk.dim(file.path), indent: 2 }).start();

    try {
      const response = await generate({
        model,
        baseUrl,
        prompt: buildReviewPrompt(file),
      });
      const issues = parseIssues(response, file.path);
      allIssues.push(...issues);

      if (issues.length === 0) {
        spinner.succeed(chalk.dim(file.path));
      } else {
        spinner.stopAndPersist({ symbol: chalk.yellow('⚠'), text: file.path });
        const { printIssues } = await import('../ui/output.js');
        printIssues(issues);
      }
    } catch (err) {
      // A failed review on one file shouldn't kill the whole run — but we
      // surface it loudly rather than swallowing it.
      spinner.fail(`${file.path} — review failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return allIssues;
}

export async function reviewCommand(options: ReviewOptions): Promise<void> {
  const repoRoot = getRepoRoot();
  const config = loadConfig(repoRoot);
  assertSupportedProvider(config);
  const model = options.model ?? config.model;

  await checkSetup(model, config.ollamaBaseUrl);

  const parseOptions = {
    maxLines: config.maxFileSizeLines,
    skipPatterns: config.skipPatterns,
  };

  let diff: ParsedDiff;

  if (options.hookMode) {
    const refs = await readHookStdin();
    if (refs.length === 0) {
      process.exit(0); // nothing being pushed that we can review
    }
    // Review each pushed ref's range; typically there's exactly one.
    const files = refs.flatMap(r => getPushDiff(r.localSha, r.remoteSha, parseOptions).files);
    diff = { files, isMergeCommit: false };
  } else {
    diff = getStagedDiff(options.staged ?? false, parseOptions);
  }

  if (diff.isMergeCommit) {
    console.log(chalk.dim('\n  Merge commit detected — skipping review (merge diffs are mostly noise).\n'));
    process.exit(0);
  }

  if (diff.files.length === 0) {
    console.log(chalk.dim('\n  No reviewable changes found.\n'));
    process.exit(0);
  }

  console.log(chalk.bold(`\n  prism — reviewing ${diff.files.length} file${diff.files.length === 1 ? '' : 's'} with ${model}\n`));

  const issues = await reviewFiles(diff, model, config.ollamaBaseUrl);

  const { printSummary } = await import('../ui/output.js');
  printSummary(diff.files.length, issues);

  if (!options.hookMode) {
    process.exit(0); // manual review is informational, never blocks
  }

  if (issues.length === 0) {
    process.exit(0);
  }

  const proceed = await confirmPush();
  process.exit(proceed ? 0 : 1);
}
