import fs from 'node:fs/promises';
import path from 'node:path';

export const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  '.next',
  '.nuxt',
  '.svelte-kit',
  '.turbo',
  '.vercel',
  'dist',
  'build',
  'out',
  'coverage',
  'vendor',
  '.cache',
]);

const STYLE_EXTENSIONS = new Set(['.css', '.scss', '.pcss']);

/** Turn a simple glob into a RegExp: ** = any depth, * = within a segment. */
export function globToRegExp(glob) {
  let out = '';
  for (let i = 0; i < glob.length; i += 1) {
    const ch = glob[i];
    if (ch === '*') {
      if (glob[i + 1] === '*') {
        out += '.*';
        i += 1;
        if (glob[i + 1] === '/') i += 1;
      } else {
        out += '[^/]*';
      }
    } else if (ch === '?') {
      out += '[^/]';
    } else {
      out += ch.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(`(^|/)${out}$`);
}

export function isExcluded(relativePath, patterns) {
  return patterns.some((pattern) => globToRegExp(pattern).test(relativePath.split(path.sep).join('/')));
}

async function statSafe(target) {
  try {
    return await fs.stat(target);
  } catch {
    return null;
  }
}

/**
 * Resolve the files to scan. Returns absolute paths for style files and the
 * list of paths handed to ESLint (files and directories as given).
 */
export async function resolveTargets(paths, cwd, exclude) {
  const styleFiles = [];
  const lintTargets = [];

  const walk = async (dir) => {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      const relative = path.relative(cwd, full);
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name) || isExcluded(relative, exclude)) continue;
        await walk(full);
      } else if (STYLE_EXTENSIONS.has(path.extname(entry.name))) {
        if (isExcluded(relative, exclude)) continue;
        styleFiles.push(full);
      }
    }
  };

  for (const target of paths) {
    const absolute = path.resolve(cwd, target);
    const stats = await statSafe(absolute);
    if (!stats) continue;
    if (stats.isDirectory()) {
      lintTargets.push(absolute);
      await walk(absolute);
    } else if (STYLE_EXTENSIONS.has(path.extname(absolute))) {
      styleFiles.push(absolute);
    } else {
      lintTargets.push(absolute);
    }
  }

  return { styleFiles, lintTargets };
}
