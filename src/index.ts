#!/usr/bin/env node
import { createRequire } from 'module';
import { Command } from 'commander';
import { checkSetup } from './core/ollama.js';

const require = createRequire(import.meta.url);
const { version } = require('../package.json') as { version: string };

const program = new Command();

program
  .name('prism')
  .description('Local LLM code review for your git pre-push hook')
  .version(version, '-v, --version', 'print the current version');

program
  .command('init')
  .description('install the prism pre-push hook into the current git repo')
  .action(async () => {
    await checkSetup();
    console.log('prism init — coming soon');
  });

program
  .command('review')
  .description('manually run a code review on the current diff')
  .option('-m, --model <model>', 'ollama model to use (overrides .prismrc)')
  .option('--staged', 'review only staged changes')
  .option('--hook-mode', 'internal flag used when invoked by the git hook')
  .action(() => {
    console.log('prism review — coming soon');
  });

program
  .command('disable')
  .description('temporarily disable the prism hook without uninstalling it')
  .action(() => {
    console.log('prism disable — coming soon');
  });

program
  .command('enable')
  .description('re-enable the prism hook after it has been disabled')
  .action(() => {
    console.log('prism enable — coming soon');
  });

program
  .command('uninstall')
  .description('remove the prism hook from the current git repo')
  .option('-y, --yes', 'skip confirmation prompt')
  .action(() => {
    console.log('prism uninstall — coming soon');
  });

program.parse();
