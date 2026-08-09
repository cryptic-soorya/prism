import fs from 'fs';
import path from 'path';
import chalk from 'chalk';
import { getHooksDir } from '../core/git.js';

// Disabling drops a marker file the hook script checks, rather than touching
// the hook itself — enable/disable can't corrupt or lose the installed hook.
function markerPath(): string {
  return path.join(path.dirname(getHooksDir()), 'prism-disabled');
}

export function disableCommand(): void {
  const hookPath = path.join(getHooksDir(), 'pre-push');
  if (!fs.existsSync(hookPath)) {
    console.log(`  ${chalk.yellow('⚠')}  No prism hook installed — run ${chalk.cyan('prism init')} first`);
    return;
  }
  fs.writeFileSync(markerPath(), '');
  console.log(`  ${chalk.green('✓')} prism disabled — pushes will not be reviewed until 'prism enable'`);
}

export function enableCommand(): void {
  const marker = markerPath();
  if (fs.existsSync(marker)) {
    fs.unlinkSync(marker);
  }
  console.log(`  ${chalk.green('✓')} prism enabled`);
}
