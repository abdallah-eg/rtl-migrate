const escape = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function groupByFile(issues) {
  const map = new Map();
  for (const issue of issues) {
    if (!map.has(issue.file)) map.set(issue.file, []);
    map.get(issue.file).push(issue);
  }
  return [...map.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
}

export function renderHtmlReport({ issues, summary, cwd, options, generatedAt, version }) {
  // Show what the user asked to scan, never an absolute home path.
  const targets = options && options.paths && options.paths.length ? options.paths.join(' ') : cwd;
  const files = groupByFile(issues);
  const rows = files
    .map(([file, fileIssues]) => {
      const fixed = fileIssues.filter((issue) => issue.fixed).length;
      const review = fileIssues.filter((issue) => issue.kind === 'review').length;
      const items = fileIssues
        .sort((a, b) => a.line - b.line || a.column - b.column)
        .map((issue) => {
          const status = issue.fixed
            ? '<span class="badge badge--fixed">fixed</span>'
            : issue.kind === 'review'
              ? '<span class="badge badge--review">needs you</span>'
              : '<span class="badge badge--open">to fix</span>';
          const change = issue.to
            ? `<code class="was">${escape(issue.from)}</code><span class="arrow">→</span><code class="now">${escape(issue.to)}</code>`
            : `<span class="note">${escape(issue.message)}</span>`;
          return `<tr>
            <td class="loc">${issue.line}:${issue.column}</td>
            <td>${status}</td>
            <td>${change}</td>
            <td class="rule">${escape(issue.rule)}</td>
          </tr>`;
        })
        .join('');

      return `<details class="file" ${fileIssues.length > 6 ? '' : 'open'}>
        <summary>
          <span class="path">${escape(file)}</span>
          <span class="counts">${fileIssues.length} issue${fileIssues.length === 1 ? '' : 's'}${fixed ? ` · ${fixed} fixed` : ''}${review ? ` · ${review} to review` : ''}</span>
        </summary>
        <table><tbody>${items}</tbody></table>
      </details>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="en" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>rtl-migrate report · ${escape(cwd)}</title>
<style>
  :root {
    color-scheme: light;
    --ink: #14181f;
    --muted: #5b6675;
    --line: #e3e7ee;
    --bg: #f6f7f9;
    --card: #ffffff;
    --green: #0f7b4f;
    --green-bg: #e6f4ec;
    --amber: #8a5a00;
    --amber-bg: #fdf1d6;
    --red: #a3271f;
    --red-bg: #fbe9e7;
    --accent: #1f5eff;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 40px 20px 72px;
    background: var(--bg);
    color: var(--ink);
    font: 15px/1.55 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .wrap { max-width: 960px; margin-inline: auto; }
  header { margin-block-end: 28px; }
  .brand { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
  h1 { font-size: 24px; margin: 0; letter-spacing: -0.01em; }
  .version { font-size: 13px; color: var(--muted); }
  .meta { margin-block-start: 6px; font-size: 13px; color: var(--muted); }
  .meta code { font-size: 12px; }
  .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-block: 24px 28px; }
  .stat { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 14px 16px; }
  .stat .n { font-size: 26px; font-weight: 650; letter-spacing: -0.02em; display: block; }
  .stat .l { font-size: 12.5px; color: var(--muted); }
  .stat--fixed .n { color: var(--green); }
  .stat--review .n { color: var(--amber); }
  .stat--open .n { color: var(--red); }
  .file { background: var(--card); border: 1px solid var(--line); border-radius: 12px; margin-block-end: 10px; overflow: hidden; }
  .file > summary { cursor: pointer; padding: 14px 16px; display: flex; justify-content: space-between; gap: 16px; align-items: baseline; list-style: none; }
  .file > summary::-webkit-details-marker { display: none; }
  .file[open] > summary { border-block-end: 1px solid var(--line); }
  .path { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13.5px; word-break: break-all; }
  .counts { font-size: 12.5px; color: var(--muted); white-space: nowrap; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 9px 16px; border-block-start: 1px solid var(--line); font-size: 13.5px; vertical-align: top; }
  tr:first-child td { border-block-start: 0; }
  .loc { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; color: var(--muted); width: 72px; white-space: nowrap; }
  .rule { color: var(--muted); font-size: 12px; white-space: nowrap; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12.5px; padding: 1px 5px; border-radius: 5px; }
  .was { background: var(--red-bg); color: var(--red); text-decoration: line-through; text-decoration-thickness: 1px; }
  .now { background: var(--green-bg); color: var(--green); }
  .arrow { color: var(--muted); padding-inline: 6px; }
  .badge { display: inline-block; font-size: 11.5px; font-weight: 600; padding: 2px 8px; border-radius: 999px; white-space: nowrap; }
  .badge--fixed { background: var(--green-bg); color: var(--green); }
  .badge--review { background: var(--amber-bg); color: var(--amber); }
  .badge--open { background: var(--red-bg); color: var(--red); }
  .note { color: var(--muted); }
  footer { margin-block-start: 28px; font-size: 12.5px; color: var(--muted); }
  footer a { color: var(--accent); }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div class="brand"><h1>rtl-migrate report</h1><span class="version">v${escape(version)}</span></div>
    <div class="meta"><code>${escape(targets)}</code> · ${escape(generatedAt.toISOString().replace('T', ' ').slice(0, 19))} UTC${summary.fixed > 0 ? ' · fixes applied' : ''}</div>
  </header>

  <section class="stats">
    <div class="stat"><span class="n">${summary.filesScanned}</span><span class="l">files scanned</span></div>
    <div class="stat stat--open"><span class="n">${summary.total}</span><span class="l">issues found</span></div>
    <div class="stat stat--fixed"><span class="n">${summary.fixed}</span><span class="l">auto-fixed</span></div>
    <div class="stat stat--review"><span class="n">${summary.review}</span><span class="l">need a human</span></div>
  </section>

  ${files.length ? rows : '<p>No physical direction found. Nothing to do.</p>'}

  <footer>
    Physical utilities (<code>ml-4</code>, <code>left-0</code>, <code>text-left</code>) do not flip when <code>dir</code> changes.
    Logical ones (<code>ms-4</code>, <code>start-0</code>, <code>text-start</code>) do.
    Generated by rtl-migrate in ${summary.durationMs} ms.
  </footer>
</div>
</body>
</html>
`;
}
