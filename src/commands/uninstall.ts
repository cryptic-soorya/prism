import fs from 'fs';
import path from 'path';
import readline from 'readline';
import chalk from 'chalk';
import { getHooksDir } from '../core/git.js';

const MARKER = '# prism pre-push hook';

async function confirm(question: string): Promise<boolean> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await new Promise<string>(resolve => rl.question(question, resolve));
  rl.close();
  return /^y(es)?$/i.test(answer.trim());
}

export async function uninstallCommand(options: { yes?: boolean }): Promise<void> {
  const hooksDir = getHooksDir();
  const hookPath = path.join(hooksDir, 'pre-push');

  if (!fs.existsSync(hookPath)) {
    console.log(`  ${chalk.dim('No prism hook found — nothing to remove.')}`);
    return;
  }

  const contents = fs.readFileSync(hookPath, 'utf8');
  if (!contents.includes(MARKER)) {
    // Someone else's hook lives here — refuse to delete what we didn't install.
    console.log(`  ${chalk.yellow('⚠')}  The pre-push hook was not installed by prism — leaving it alone.`);
    return;
  }

  if (!options.yes) {
    const proceed = await confirm(`  Remove the prism pre-push hook? [y/N] `);
    if (!proceed) {
      console.log(chalk.dim('  Cancelled.'));
      return;
    }
  }

  fs.unlinkSync(hookPath);

  // Clean up the disable marker and restore any backed-up original hook.
  const marker = path.join(path.dirname(hooksDir), 'prism-disabled');
  if (fs.existsSync(marker)) fs.unlinkSync(marker);

  const backupPath = `${hookPath}.backup`;
  if (fs.existsSync(backupPath)) {
    fs.renameSync(backupPath, hookPath);
    console.log(`  ${chalk.green('✓')} prism hook removed — your previous pre-push hook was restored`);
    return;
  }

  console.log(`  ${chalk.green('✓')} prism hook removed`);
}
