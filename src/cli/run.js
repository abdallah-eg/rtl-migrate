import fs from 'node:fs/promises';
import path from 'node:path';
import { ESLint } from 'eslint';
import tsParser from '@typescript-eslint/parser';
import plugin from '../index.js';
import { applyEdits, collectCssEdits, lineColumn } from '../transform.js';
import { resolveTargets } from './files.js';

const CODE_EXTENSIONS = '**/*.{js,jsx,mjs,cjs,ts,tsx}';

function quotedParts(message) {
  const parts = [...message.matchAll(/"([^"]+)"/g)].map((match) => match[1]);
  return { from: parts[0] ?? null, to: parts[1] ?? null };
}

function createEslint(cwd, { fix, tailwind, exclude }) {
  return new ESLint({
    cwd,
    fix,
    errorOnUnmatchedPattern: false,
    overrideConfigFile: true,
    overrideConfig: [
      { ignores: exclude.map((pattern) => (pattern.includes('/') ? pattern : `**/${pattern}/**`)) },
      {
        files: [CODE_EXTENSIONS],
        // Never inherit the project's own config: results must not depend on it,
        // and its plugins may not be installed.
        linterOptions: { reportUnusedDisableDirectives: 'off' },
        languageOptions: {
          parser: tsParser,
          parserOptions: { ecmaVersion: 'latest', sourceType: 'module', ecmaFeatures: { jsx: true } },
        },
        plugins: { rtl: plugin },
        rules: {
          'rtl/no-physical-classes': ['warn', { tailwind }],
          'rtl/no-physical-inline-styles': 'warn',
          'rtl/no-hardcoded-dir': 'warn',
          'rtl/no-physical-review': ['warn', { tailwind }],
        },
      },
    ],
  });
}

const CHANGE_RULES = new Set(['rtl/no-physical-classes', 'rtl/no-physical-inline-styles']);

// The only rules this tool owns. A file that disables a rule from another
// project's config ("// eslint-disable-next-line react/no-children-prop")
// makes ESLint emit "Definition for rule ... was not found", which is about
// that project's setup, not about direction. Never report those.
const OWN_RULES = new Set([
  'rtl/no-physical-classes',
  'rtl/no-physical-inline-styles',
  'rtl/no-hardcoded-dir',
  'rtl/no-physical-review',
]);

/**
 * ESLint matches its `files` patterns against paths relative to its own cwd,
 * and a path outside that cwd starts with ".." and matches nothing. So when a
 * target sits outside the directory we were started in (an absolute path, or
 * ../other-app), lint from the deepest directory that contains both.
 */
function lintBase(cwd, targets) {
  let base = path.resolve(cwd);
  for (const target of targets) {
    const absolute = path.resolve(target);
    while (absolute !== base && !absolute.startsWith(base + path.sep)) {
      const parent = path.dirname(base);
      if (parent === base) return base;
      base = parent;
    }
  }
  return base;
}

function collectEslintIssues(results, cwd) {
  const issues = [];
  for (const result of results) {
    for (const message of result.messages) {
      // Ignore notices that are not about the code itself (unused disable
      // directives and similar); only a fatal parse error is worth reporting.
      if (!message.fatal && !OWN_RULES.has(message.ruleId)) continue;
      const { from, to } = CHANGE_RULES.has(message.ruleId) ? quotedParts(message.message) : { from: null, to: null };
      issues.push({
        file: path.relative(cwd, result.filePath),
        line: message.line ?? 1,
        column: message.column ?? 1,
        rule: message.ruleId ?? 'parse-error',
        fatal: Boolean(message.fatal),
        message: message.message,
        from,
        to,
        kind: message.fatal ? 'review' : message.fix ? 'fix' : 'review',
        fixable: Boolean(message.fix),
        severity: message.severity === 2 ? 'error' : 'warning',
        lang: path.extname(result.filePath).slice(1),
      });
    }
  }
  return issues;
}

function collectCssIssues(entries) {
  const issues = [];
  for (const { file, text } of entries) {
    const { edits, reviews } = collectCssEdits(text, { tailwind: 4 });
    for (const edit of edits) {
      const { line, column } = lineColumn(text, edit.start);
      issues.push({
        file,
        line,
        column,
        rule: 'rtl/no-physical-css',
        message: `"${edit.from}" is physical. Use "${edit.to}".`,
        from: edit.from,
        to: edit.to,
        kind: 'fix',
        fixable: true,
        severity: 'warning',
        lang: path.extname(file).slice(1),
      });
    }
    for (const review of reviews) {
      const { line, column } = lineColumn(text, review.start);
      issues.push({
        file,
        line,
        column,
        rule: 'rtl/no-physical-review',
        message: `"${review.token}" needs a human: ${review.reason}. ${review.hint}.`,
        from: review.token,
        to: null,
        kind: 'review',
        fixable: false,
        severity: 'warning',
        lang: path.extname(file).slice(1),
      });
    }
  }
  return issues;
}

export async function run(options, { cwd = process.cwd() } = {}) {
  const startedAt = Date.now();
  const { styleFiles, lintTargets } = await resolveTargets(options.paths, cwd, options.exclude);

  const base = lintBase(cwd, lintTargets);
  const linter = createEslint(base, { ...options, fix: false });
  const results = await linter.lintFiles(lintTargets);

  const issues = [...collectEslintIssues(results, cwd)];

  const styleEntries = [];
  for (const file of styleFiles) {
    styleEntries.push({ file: path.relative(cwd, file), absolute: file, text: await fs.readFile(file, 'utf8') });
  }
  issues.push(...collectCssIssues(styleEntries));

  let fixed = 0;
  if (options.fix) {
    // JS/TS: let ESLint apply its own fixes and write the files.
    const fixer = createEslint(base, { ...options, fix: true });
    const fixedResults = await fixer.lintFiles(lintTargets);
    await ESLint.outputFixes(fixedResults);
    for (const issue of issues) {
      if (issue.fixable && !issue.file.match(/\.(css|scss|pcss)$/)) {
        issue.fixed = true;
        fixed += 1;
      }
    }

    // CSS: apply our own edits.
    for (const entry of styleEntries) {
      const { edits } = collectCssEdits(entry.text, { tailwind: options.tailwind });
      if (edits.length === 0) continue;
      await fs.writeFile(entry.absolute, applyEdits(entry.text, edits), 'utf8');
      for (const issue of issues) {
        if (issue.file === entry.file && issue.kind === 'fix') {
          issue.fixed = true;
          fixed += 1;
        }
      }
    }
  }

  const remaining = issues.filter((issue) => !issue.fixed);
  const summary = {
    filesScanned: results.length + styleFiles.length,
    total: issues.length,
    fixable: issues.filter((issue) => issue.fixable).length,
    review: issues.filter((issue) => issue.kind === 'review').length,
    fixed,
    remaining: remaining.length,
    durationMs: Date.now() - startedAt,
  };

  let reportPath = null;
  if (options.report) {
    const { renderHtmlReport } = await import('./report.js');
    reportPath = path.resolve(cwd, options.report);
    await fs.mkdir(path.dirname(reportPath), { recursive: true });
    await fs.writeFile(
      reportPath,
      renderHtmlReport({ issues, summary, options, cwd, generatedAt: new Date(), version: plugin.meta.version }),
      'utf8',
    );
  }

  return { issues, summary, reportPath, version: plugin.meta.version, cwd, options };
}
