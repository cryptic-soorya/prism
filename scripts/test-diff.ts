import { getStagedDiff } from '../src/core/diff.ts';

const parsed = await getStagedDiff();

console.log(JSON.stringify(parsed, null, 2));

const additions = parsed.files
  .flatMap(f => f.hunks)
  .flatMap(h => h.lines)
  .filter(l => l.type === 'add').length;

const deletions = parsed.files
  .flatMap(f => f.hunks)
  .flatMap(h => h.lines)
  .filter(l => l.type === 'remove').length;

console.log(`\n--- summary ---`);
console.log(`files changed : ${parsed.files.length}`);
console.log(`additions     : ${additions}`);
console.log(`deletions     : ${deletions}`);
if (parsed.isMergeCommit) console.log(`merge commit  : yes`);
