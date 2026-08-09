import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import chalk from 'chalk';
import { getHooksDir } from '../core/git.js';
import { checkSetup } from '../core/ollama.js';
import { loadConfig, assertSupportedProvider } from '../core/config.js';
import { getRepoRoot } from '../core/git.js';

const MARKER = '# prism pre-push hook';

function loadHookTemplate(): string {
  // The template ships inside the package next to the built JS (tsup copies
  // src/hooks via the build config), so resolve relative to this module.
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.join(here, 'pre-push.sh'), // dist layout (tsup publicDir)
    path.join(here, 'hooks', 'pre-push.sh'),
    path.join(here, '..', 'src', 'hooks', 'pre-push.sh'),
    path.join(here, '..', 'hooks', 'pre-push.sh'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return fs.readFileSync(candidate, 'utf8');
    }
  }
  throw new Error('Could not locate the pre-push hook template in the prism package.');
}

export async function initCommand(): Promise<void> {
  const config = loadConfig(getRepoRoot());
  assertSupportedProvider(config);
  await checkSetup(config.model, config.ollamaBaseUrl);

  const hooksDir = getHooksDir();
  const hookPath = path.join(hooksDir, 'pre-push');

  if (fs.existsSync(hookPath)) {
    const existing = fs.readFileSync(hookPath, 'utf8');
    if (existing.includes(MARKER)) {
      console.log(`  ${chalk.green('✓')} prism hook is already installed`);
      return;
    }
    // Never clobber someone's custom hook — that's how trust dies.
    const backupPath = `${hookPath}.backup`;
    fs.renameSync(hookPath, backupPath);
    console.log(`  ${chalk.yellow('⚠')}  Existing pre-push hook moved to ${chalk.dim(backupPath)}`);
  }

  fs.mkdirSync(hooksDir, { recursive: true });
  fs.writeFileSync(hookPath, loadHookTemplate(), { mode: 0o755 });

  console.log(`  ${chalk.green('✓')} prism pre-push hook installed`);
  console.log(chalk.dim(`\n  Every git push will now be reviewed locally first.`));
  console.log(chalk.dim(`  Run 'prism disable' to pause it, 'prism uninstall' to remove it.\n`));
}
