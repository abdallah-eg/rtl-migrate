import path from 'node:path';

const COLORS = {
  reset: '\u001b[0m',
  bold: '\u001b[1m',
  dim: '\u001b[2m',
  red: '\u001b[31m',
  green: '\u001b[32m',
  yellow: '\u001b[33m',
  blue: '\u001b[34m',
  cyan: '\u001b[36m',
};

const trim = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

function painter(enabled) {
  return (color, text) => (enabled ? `${COLORS[color]}${text}${COLORS.reset}` : text);
}

export function printReport({ issues, summary, reportPath, version, options, cwd }) {
  const paint = painter(options.color && process.stdout.isTTY !== false);
  const lines = [];

  lines.push(`${paint('bold', `rtl-migrate ${version}`)}  ${paint('dim', path.relative(process.cwd(), cwd) || '.')}`);
  lines.push('');

  const byFile = new Map();
  for (const issue of issues) {
    if (!byFile.has(issue.file)) byFile.set(issue.file, []);
    byFile.get(issue.file).push(issue);
  }

  for (const [file, fileIssues] of [...byFile.entries()].sort()) {
    const open = fileIssues.filter((issue) => !issue.fixed);
    if (open.length === 0) continue;
    lines.push(paint('bold', file));
    for (const issue of open) {
      const where = `${issue.line}:${issue.column}`.padEnd(9);
      const tag = issue.kind === 'review' ? paint('yellow', 'review ') : paint('red', 'fix    ');
      const change = issue.to ? `${issue.from} -> ${issue.to}` : trim(issue.message, 110);
      lines.push(`  ${paint('dim', where)}${tag}${change}  ${paint('dim', issue.rule)}`);
    }
    lines.push('');
  }

  if (summary.total === 0) {
    lines.push(paint('green', 'No physical direction left. Nothing to do.'));
  } else {
    const parts = [
      `${summary.total} issue${summary.total === 1 ? '' : 's'}`,
      `${summary.filesScanned} file${summary.filesScanned === 1 ? '' : 's'} scanned`,
    ];
    if (summary.fixed > 0) parts.push(paint('green', `${summary.fixed} fixed`));
    if (summary.remaining > 0) parts.push(paint('yellow', `${summary.remaining} left`));
    lines.push(parts.join(' · '));
    if (summary.remaining > 0 && !options.fix && summary.fixable > 0) {
      lines.push(paint('dim', `Run with --fix to rewrite the ${summary.fixable} fixable ones automatically.`));
    }
    if (summary.review > 0) {
      lines.push(paint('dim', `${summary.review} need a human decision (translate, gradient, dir="ltr", shorthands).`));
    }
  }

  if (reportPath) lines.push('', `Report: ${reportPath}`);

  process.stdout.write(`${lines.join('\n')}\n`);
}

export function printJson(result) {
  const payload = {
    tool: 'rtl-migrate',
    version: result.version,
    cwd: result.cwd,
    summary: result.summary,
    report: result.reportPath,
    issues: result.issues.map((issue) => ({
      file: issue.file,
      line: issue.line,
      column: issue.column,
      rule: issue.rule,
      kind: issue.kind,
      from: issue.from,
      to: issue.to,
      fixed: Boolean(issue.fixed),
      message: issue.message,
    })),
  };
  process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
}
