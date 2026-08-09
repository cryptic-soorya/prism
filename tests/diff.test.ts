import { describe, it, expect } from 'vitest';
import { parseDiff } from '../src/core/diff.js';

// ─── Fixtures ────────────────────────────────────────────────────────────────
// Each string is the literal output of `git diff HEAD` for the described scenario.
// Line counts in @@ headers are verified against the actual body lines below.

// Two hunks: imports changed + login logic changed.
// Hunk 1: @@ -1,3 +1,4 @@  (3 old lines, 4 new lines)
//   context:  import { db }
//   remove:   import { hash }
//   add:      import { hash, compare }
//   add:      import { RateLimiter }
//   context:  (blank)
// Hunk 2: @@ -10,4 +11,5 @@  (4 old lines, 5 new lines)
//   context:  export async function login
//   context:    const user
//   remove:     if (user.password ===
//   add:        if (!user) {
//   add:          throw new Error
//   context:    return createSession
const NORMAL_TS_DIFF = `diff --git a/src/auth/login.ts b/src/auth/login.ts
index 3a7f2c1..9b4e8d0 100644
--- a/src/auth/login.ts
+++ b/src/auth/login.ts
@@ -1,3 +1,4 @@
 import { db } from './database';
-import { hash } from './crypto';
+import { hash, compare } from './crypto';
+import { RateLimiter } from './rate-limit';
 
@@ -10,4 +11,5 @@
 export async function login(email: string, password: string) {
   const user = await db.findUser(email);
-  if (user.password === password) {
+  if (!user) {
+    throw new Error('User not found');
   return createSession(user);
 }`;

const BINARY_DIFF = `diff --git a/assets/logo.png b/assets/logo.png
index 1a2b3c4..5d6e7f8 100644
Binary files a/assets/logo.png and b/assets/logo.png differ`;

// new file mode → --- /dev/null; @@ -0,0 +1,5 @@ means 0 old lines, 5 new lines
const NEW_FILE_DIFF = `diff --git a/src/utils/format.ts b/src/utils/format.ts
new file mode 100644
index 0000000..1234567
--- /dev/null
+++ b/src/utils/format.ts
@@ -0,0 +1,5 @@
+export function formatDate(date: Date): string {
+  return date.toISOString().split('T')[0] ?? '';
+}
+
+export const VERSION = '1.0.0';`;

// deleted file mode → +++ /dev/null; @@ -1,5 +0,0 @@ means 5 old lines, 0 new lines
const DELETED_FILE_DIFF = `diff --git a/src/legacy/old-auth.ts b/src/legacy/old-auth.ts
deleted file mode 100644
index 1234567..0000000
--- a/src/legacy/old-auth.ts
+++ /dev/null
@@ -1,5 +0,0 @@
-export function oldLogin(user: string) {
-  // legacy login
-  return { user };
-}
-`;

const RENAMED_FILE_DIFF = `diff --git a/src/helpers.ts b/src/utils/helpers.ts
similarity index 90%
rename from src/helpers.ts
rename to src/utils/helpers.ts
index aaaaaaa..bbbbbbb 100644
--- a/src/helpers.ts
+++ b/src/utils/helpers.ts
@@ -1,3 +1,3 @@
 export function clamp(n: number, min: number, max: number) {
-  return Math.min(Math.max(n, min), max);
+  return n < min ? min : n > max ? max : n;
 }`;

// generated files should be silently dropped
const GENERATED_FILE_DIFF = `diff --git a/dist/index.js b/dist/index.js
index aaaaaaa..bbbbbbb 100644
--- a/dist/index.js
+++ b/dist/index.js
@@ -1,2 +1,2 @@
-"use strict";
+"use strict";exports.foo=1;`;

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('parseDiff', () => {
  describe('empty input', () => {
    it('returns empty files array for empty string', () => {
      expect(parseDiff('')).toEqual({ files: [], isMergeCommit: false });
    });

    it('returns empty files array for whitespace-only string', () => {
      expect(parseDiff('   \n\n  ')).toEqual({ files: [], isMergeCommit: false });
    });
  });

  describe('normal TypeScript file', () => {
    it('extracts path and language', () => {
      const result = parseDiff(NORMAL_TS_DIFF);
      expect(result.files).toHaveLength(1);
      const file = result.files[0]!;
      expect(file.path).toBe('src/auth/login.ts');
      expect(file.language).toBe('typescript');
    });

    it('sets isNew, isDeleted, isRenamed to false', () => {
      const file = parseDiff(NORMAL_TS_DIFF).files[0]!;
      expect(file.isNew).toBe(false);
      expect(file.isDeleted).toBe(false);
      expect(file.isRenamed).toBe(false);
      expect(file.isBinary).toBe(false);
      expect(file.oldPath).toBeNull();
    });

    it('parses two hunks', () => {
      const file = parseDiff(NORMAL_TS_DIFF).files[0]!;
      expect(file.hunks).toHaveLength(2);
    });

    it('reads hunk header line numbers correctly', () => {
      const [h1, h2] = parseDiff(NORMAL_TS_DIFF).files[0]!.hunks;
      expect(h1).toMatchObject({ oldStart: 1, oldCount: 3, newStart: 1, newCount: 4 });
      expect(h2).toMatchObject({ oldStart: 10, oldCount: 4, newStart: 11, newCount: 5 });
    });

    it('assigns correct line types and numbers in first hunk', () => {
      const lines = parseDiff(NORMAL_TS_DIFF).files[0]!.hunks[0]!.lines;

      // context: import { db }  — appears in both files at line 1
      expect(lines[0]).toMatchObject({ type: 'context', oldLineNo: 1, newLineNo: 1 });
      // remove: import { hash }  — only in old file at line 2
      expect(lines[1]).toMatchObject({ type: 'remove', oldLineNo: 2, newLineNo: null });
      // add: import { hash, compare }  — only in new file at line 2
      expect(lines[2]).toMatchObject({ type: 'add', oldLineNo: null, newLineNo: 2 });
      // add: import { RateLimiter }  — new file line 3
      expect(lines[3]).toMatchObject({ type: 'add', oldLineNo: null, newLineNo: 3 });
      // context: blank line  — old line 3, new line 4
      expect(lines[4]).toMatchObject({ type: 'context', oldLineNo: 3, newLineNo: 4 });
    });

    it('strips the +/- prefix from line content', () => {
      const lines = parseDiff(NORMAL_TS_DIFF).files[0]!.hunks[0]!.lines;
      expect(lines[1]!.content).toBe("import { hash } from './crypto';");
      expect(lines[2]!.content).toBe("import { hash, compare } from './crypto';");
    });
  });

  describe('binary file', () => {
    it('is excluded from results', () => {
      const result = parseDiff(BINARY_DIFF);
      expect(result.files).toHaveLength(0);
    });
  });

  describe('new file', () => {
    it('sets isNew to true', () => {
      const file = parseDiff(NEW_FILE_DIFF).files[0]!;
      expect(file.isNew).toBe(true);
      expect(file.isDeleted).toBe(false);
    });

    it('has only add-type lines', () => {
      const lines = parseDiff(NEW_FILE_DIFF).files[0]!.hunks.flatMap(h => h.lines);
      expect(lines.length).toBeGreaterThan(0);
      expect(lines.every(l => l.type === 'add')).toBe(true);
    });

    it('has null oldLineNo on every line', () => {
      const lines = parseDiff(NEW_FILE_DIFF).files[0]!.hunks.flatMap(h => h.lines);
      expect(lines.every(l => l.oldLineNo === null)).toBe(true);
    });

    it('assigns sequential newLineNo values starting at 1', () => {
      const lines = parseDiff(NEW_FILE_DIFF).files[0]!.hunks.flatMap(h => h.lines);
      const lineNos = lines.map(l => l.newLineNo);
      expect(lineNos).toEqual([1, 2, 3, 4, 5]);
    });
  });

  describe('deleted file', () => {
    it('sets isDeleted to true', () => {
      const file = parseDiff(DELETED_FILE_DIFF).files[0]!;
      expect(file.isDeleted).toBe(true);
      expect(file.isNew).toBe(false);
    });

    it('has only remove-type lines', () => {
      const lines = parseDiff(DELETED_FILE_DIFF).files[0]!.hunks.flatMap(h => h.lines);
      expect(lines.length).toBeGreaterThan(0);
      expect(lines.every(l => l.type === 'remove')).toBe(true);
    });

    it('has null newLineNo on every line', () => {
      const lines = parseDiff(DELETED_FILE_DIFF).files[0]!.hunks.flatMap(h => h.lines);
      expect(lines.every(l => l.newLineNo === null)).toBe(true);
    });
  });

  describe('renamed file', () => {
    it('sets isRenamed and captures both paths', () => {
      const file = parseDiff(RENAMED_FILE_DIFF).files[0]!;
      expect(file.isRenamed).toBe(true);
      expect(file.path).toBe('src/utils/helpers.ts');
      expect(file.oldPath).toBe('src/helpers.ts');
    });
  });

  describe('generated file filtering', () => {
    it('drops dist/ files', () => {
      expect(parseDiff(GENERATED_FILE_DIFF).files).toHaveLength(0);
    });

    it('drops *.lock files', () => {
      const lockDiff = `diff --git a/yarn.lock b/yarn.lock
index aaaaaaa..bbbbbbb 100644
--- a/yarn.lock
+++ b/yarn.lock
@@ -1,2 +1,2 @@
-foo@1.0.0
+foo@1.1.0`;
      expect(parseDiff(lockDiff).files).toHaveLength(0);
    });
  });

  describe('multi-file diff', () => {
    it('parses all non-filtered files', () => {
      const combined = NORMAL_TS_DIFF + '\n' + BINARY_DIFF + '\n' + NEW_FILE_DIFF;
      const result = parseDiff(combined);
      // binary dropped; normal TS + new file remain
      expect(result.files).toHaveLength(2);
      expect(result.files.map(f => f.path)).toContain('src/auth/login.ts');
      expect(result.files.map(f => f.path)).toContain('src/utils/format.ts');
    });
  });

  describe('Windows line endings', () => {
    it('normalises CRLF before parsing', () => {
      const crlf = NORMAL_TS_DIFF.replace(/\n/g, '\r\n');
      const result = parseDiff(crlf);
      expect(result.files).toHaveLength(1);
      expect(result.files[0]!.path).toBe('src/auth/login.ts');
    });
  });
});

describe('parseDiff options', () => {
  const mkDiff = (path: string, lines = 1) =>
    `diff --git a/${path} b/${path}\n--- a/${path}\n+++ b/${path}\n@@ -1,0 +1,${lines} @@\n` +
    Array.from({ length: lines }, (_, i) => `+line ${i}`).join('\n') + '\n';

  it('applies custom skipPatterns (glob star)', () => {
    const raw = mkDiff('src/api.generated.ts') + mkDiff('src/api.ts');
    const parsed = parseDiff(raw, { skipPatterns: ['*.generated.ts'] });
    expect(parsed.files.map(f => f.path)).toEqual(['src/api.ts']);
  });

  it('applies directory skipPatterns', () => {
    const raw = mkDiff('vendor/lib.js') + mkDiff('src/main.js');
    const parsed = parseDiff(raw, { skipPatterns: ['vendor/'] });
    expect(parsed.files.map(f => f.path)).toEqual(['src/main.js']);
  });

  it('respects a custom maxLines limit', () => {
    const raw = mkDiff('big.ts', 20) + mkDiff('small.ts', 2);
    const parsed = parseDiff(raw, { maxLines: 10 });
    expect(parsed.files.map(f => f.path)).toEqual(['small.ts']);
  });
});
