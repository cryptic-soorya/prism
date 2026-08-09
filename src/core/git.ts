import { spawnSync } from 'child_process';
import path from 'path';

function git(args: string[]): string {
  const result = spawnSync('git', args, { encoding: 'utf8' });
  if (result.error) {
    throw new Error(`Failed to run git: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(`Not inside a git repository (git ${args[0]} failed: ${result.stderr.trim()})`);
  }
  return result.stdout.trim();
}

export function getRepoRoot(): string {
  return git(['rev-parse', '--show-toplevel']);
}

// --git-dir can be relative (".git") or absolute (worktrees, GIT_DIR) —
// resolve against the repo root so callers always get an absolute path.
export function getHooksDir(): string {
  const gitDir = git(['rev-parse', '--git-dir']);
  const absoluteGitDir = path.isAbsolute(gitDir) ? gitDir : path.join(getRepoRoot(), gitDir);
  return path.join(absoluteGitDir, 'hooks');
}
