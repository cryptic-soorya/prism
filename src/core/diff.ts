import { spawnSync } from 'child_process';
import path from 'path';

export interface HunkLine {
  type: 'add' | 'remove' | 'context';
  content: string;
  oldLineNo: number | null;
  newLineNo: number | null;
}

export interface DiffHunk {
  oldStart: number;
  oldCount: number;
  newStart: number;
  newCount: number;
  header: string;
  lines: HunkLine[];
}

export interface FileDiff {
  path: string;
  oldPath: string | null;
  language: string;
  hunks: DiffHunk[];
  isNew: boolean;
  isDeleted: boolean;
  isRenamed: boolean;
  isBinary: boolean;
}

export interface ParsedDiff {
  files: FileDiff[];
  isMergeCommit: boolean;
}

const EXTENSION_TO_LANGUAGE: Record<string, string> = {
  ts: 'typescript',
  tsx: 'typescript',
  js: 'javascript',
  jsx: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  py: 'python',
  rb: 'ruby',
  go: 'go',
  rs: 'rust',
  java: 'java',
  cs: 'csharp',
  cpp: 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  c: 'c',
  h: 'c',
  hpp: 'cpp',
  php: 'php',
  swift: 'swift',
  kt: 'kotlin',
  sh: 'shell',
  bash: 'shell',
  zsh: 'shell',
  yaml: 'yaml',
  yml: 'yaml',
  json: 'json',
  jsonc: 'json',
  md: 'markdown',
  mdx: 'markdown',
  html: 'html',
  htm: 'html',
  css: 'css',
  scss: 'scss',
  sass: 'sass',
  less: 'less',
  sql: 'sql',
  graphql: 'graphql',
  gql: 'graphql',
  toml: 'toml',
  ini: 'ini',
};

const GENERATED_PATTERNS: RegExp[] = [
  /\.lock$/,
  /^dist\//,
  /^node_modules\//,
  /^\.next\//,
  /^build\//,
  /^coverage\//,
  /package-lock\.json$/,
  /yarn\.lock$/,
  /pnpm-lock\.yaml$/,
  /\.min\.(js|css)$/,
];

function inferLanguage(filePath: string): string {
  const ext = path.extname(filePath).replace(/^\./, '').toLowerCase();
  return EXTENSION_TO_LANGUAGE[ext] ?? 'unknown';
}

function isGenerated(filePath: string): boolean {
  return GENERATED_PATTERNS.some(p => p.test(filePath));
}

const HUNK_HEADER_RE = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(.*)/;

function parseHunk(hunkLines: string[]): DiffHunk {
  const headerLine = hunkLines[0] ?? '';
  const m = HUNK_HEADER_RE.exec(headerLine);
  if (!m) throw new Error(`Invalid hunk header: ${headerLine}`);

  const oldStart = parseInt(m[1]!, 10);
  const oldCount = m[2] !== undefined ? parseInt(m[2], 10) : 1;
  const newStart = parseInt(m[3]!, 10);
  const newCount = m[4] !== undefined ? parseInt(m[4], 10) : 1;

  let oldLine = oldStart;
  let newLine = newStart;
  const lines: HunkLine[] = [];

  for (const line of hunkLines.slice(1)) {
    if (line === '') continue; // trailing artifact from split('\n')
    if (line.startsWith('\\')) continue; // "\ No newline at end of file"

    const prefix = line[0];
    const content = line.slice(1);

    if (prefix === '+') {
      lines.push({ type: 'add', content, oldLineNo: null, newLineNo: newLine++ });
    } else if (prefix === '-') {
      lines.push({ type: 'remove', content, oldLineNo: oldLine++, newLineNo: null });
    } else {
      // space prefix = context line; blank code lines appear as ' ' not ''
      lines.push({ type: 'context', content, oldLineNo: oldLine++, newLineNo: newLine++ });
    }
  }

  return { oldStart, oldCount, newStart, newCount, header: headerLine, lines };
}

function parseFileSection(section: string): FileDiff | null {
  const lines = section.replace(/\r\n/g, '\n').split('\n');

  const firstLine = lines[0] ?? '';
  const diffMatch = /^diff --git a\/(.*) b\/(.*)/.exec(firstLine);
  if (!diffMatch) return null;

  let filePath = diffMatch[2]!;
  let oldPath: string | null = null;
  let isNew = false;
  let isDeleted = false;
  let isRenamed = false;
  let isBinary = false;

  // Walk metadata lines before the first @@ or Binary marker
  let i = 1;
  while (i < lines.length) {
    const line = lines[i]!;

    if (line.startsWith('Binary files')) {
      isBinary = true;
      break;
    } else if (line.startsWith('rename from ')) {
      oldPath = line.slice('rename from '.length);
      isRenamed = true;
    } else if (line.startsWith('rename to ')) {
      filePath = line.slice('rename to '.length);
    } else if (line === '--- /dev/null') {
      isNew = true;
    } else if (line === '+++ /dev/null') {
      isDeleted = true;
    } else if (line.startsWith('@@ ')) {
      break;
    }
    i++;
  }

  const hunks: DiffHunk[] = [];

  if (!isBinary) {
    let currentHunkLines: string[] = [];

    for (let j = i; j < lines.length; j++) {
      const line = lines[j]!;
      if (line.startsWith('@@ ')) {
        if (currentHunkLines.length > 0) {
          try {
            hunks.push(parseHunk(currentHunkLines));
          } catch {
            // skip malformed hunk
          }
        }
        currentHunkLines = [line];
      } else {
        currentHunkLines.push(line);
      }
    }

    if (currentHunkLines.length > 0) {
      try {
        hunks.push(parseHunk(currentHunkLines));
      } catch {
        // skip malformed hunk
      }
    }
  }

  return {
    path: filePath,
    oldPath,
    language: inferLanguage(filePath),
    hunks,
    isNew,
    isDeleted,
    isRenamed,
    isBinary,
  };
}

// Exported for direct use in tests and the hook pipeline.
export function parseDiff(rawDiff: string): ParsedDiff {
  if (!rawDiff.trim()) {
    return { files: [], isMergeCommit: false };
  }

  const normalized = rawDiff.replace(/\r\n/g, '\n');
  const sections = normalized
    .split(/(?=^diff --git )/m)
    .filter(s => s.trimStart().startsWith('diff --git '));

  const files: FileDiff[] = [];

  for (const section of sections) {
    const file = parseFileSection(section);
    if (!file) continue;
    if (file.isBinary) continue;
    if (isGenerated(file.path)) continue;
    files.push(file);
  }

  return { files, isMergeCommit: false };
}

function checkIsMergeCommit(): boolean {
  // A merge commit has 2+ parent SHAs; %P prints them space-separated.
  const result = spawnSync('git', ['show', '-s', '--format=%P', 'HEAD'], {
    encoding: 'utf8',
  });
  if (result.error || result.status !== 0) return false;
  return result.stdout.trim().split(' ').filter(Boolean).length > 1;
}

// spawnSync chosen over execSync for two reasons:
// 1. Args are an array — no shell interpolation, so no injection surface.
// 2. Non-throwing — we inspect `status` explicitly instead of wrapping in try/catch.
export async function getStagedDiff(): Promise<ParsedDiff> {
  const isMergeCommit = checkIsMergeCommit();

  const result = spawnSync('git', ['diff', 'HEAD'], {
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
  });

  if (result.error) {
    throw new Error(`Failed to run git diff: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(
      `git diff exited with status ${result.status ?? 'unknown'}: ${result.stderr}`,
    );
  }

  return { ...parseDiff(result.stdout), isMergeCommit };
}
