import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const cli = fileURLToPath(new URL('../bin/cli.js', import.meta.url));

let dir;

const files = {
  'src/App.tsx': `export default function App({ on }: { on: boolean }) {
  return (
    <div dir="ltr" className="flex ml-4 pl-2 rounded-tl-lg -translate-x-1/2">
      <p className="text-left">مرحبا</p>
      <span style={{ marginLeft: 8, textAlign: 'left' }}>125</span>
    </div>
  );
}
`,
  'src/styles.css': `.card {
  margin-left: 12px;
  text-align: left;
  padding: 0 8px;
}
`,
  'src/clean.tsx': `export const Clean = () => <div className="ms-4 text-start" />;\n`,
  'src/legacy.tsx': `/* eslint-disable react/no-children-prop */\nexport const Legacy = () => <div className="ms-4" />;\n`,
  'node_modules/ignored/x.tsx': `export const X = () => <div className="ml-4" />;\n`,
};

async function call(args, options = {}) {
  try {
    const { stdout, stderr } = await run(process.execPath, [cli, ...args], { cwd: dir, ...options });
    return { code: 0, stdout, stderr };
  } catch (error) {
    return { code: error.code, stdout: error.stdout ?? '', stderr: error.stderr ?? '' };
  }
}

before(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'rtl-migrate-test-'));
  for (const [file, content] of Object.entries(files)) {
    const target = path.join(dir, file);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, content, 'utf8');
  }
});

after(async () => {
  await fs.rm(dir, { recursive: true, force: true });
});

describe('cli', () => {
  it('reports issues as JSON and exits 1', async () => {
    const { code, stdout } = await call(['src', '--json']);
    const result = JSON.parse(stdout);
    assert.equal(code, 1);
    assert.equal(result.tool, 'rtl-migrate');
    assert.ok(result.summary.filesScanned >= 3, `scanned ${result.summary.filesScanned}`);
    const rules = new Set(result.issues.map((issue) => issue.rule));
    assert.ok(rules.has('rtl/no-physical-classes'));
    assert.ok(rules.has('rtl/no-physical-inline-styles'));
    assert.ok(rules.has('rtl/no-hardcoded-dir'));
    assert.ok(rules.has('rtl/no-physical-css'));
    // node_modules is never scanned
    assert.ok(!result.issues.some((issue) => issue.file.includes('node_modules')));
    // a disable comment for another project's rule is not an RTL issue
    assert.ok(!result.issues.some((issue) => issue.rule === 'react/no-children-prop'));
  });

  it('fixes code and CSS in place with --fix', async () => {
    const { code } = await call(['src', '--fix', '--json', '--fail-on', 'none']);
    assert.equal(code, 0);

    const app = await fs.readFile(path.join(dir, 'src/App.tsx'), 'utf8');
    assert.match(app, /className="flex ms-4 ps-2 rounded-ss-lg -translate-x-1\/2"/);
    assert.match(app, /className="text-start"/);
    assert.match(app, /style=\{\{ marginInlineStart: 8, textAlign: 'start' \}\}/);
    // dir="ltr" is never auto-fixed
    assert.match(app, /dir="ltr"/);
    // the translate-x utility is left for a human
    assert.match(app, /-translate-x-1\/2/);

    const css = await fs.readFile(path.join(dir, 'src/styles.css'), 'utf8');
    assert.match(css, /margin-inline-start: 12px;/);
    assert.match(css, /text-align: start;/);
    assert.match(css, /padding: 0 8px;/);
  });

  it('leaves no fixable issue behind after --fix', async () => {
    const { stdout } = await call(['src', '--json', '--fail-on', 'none']);
    const result = JSON.parse(stdout);
    const fixable = result.issues.filter((issue) => issue.fixable);
    assert.deepEqual(fixable, []);
    const review = result.issues.filter((issue) => issue.kind === 'review');
    assert.ok(review.length >= 2, 'dir + translate-x stay as review items');
  });

  it('scans a directory given as an absolute path outside the cwd', async () => {
    // Regression: ESLint resolves its file patterns from its own cwd, so a
    // target outside that cwd used to match nothing and only the CSS files
    // were reported.
    const outside = await fs.mkdtemp(path.join(os.tmpdir(), 'rtl-migrate-outside-'));
    try {
      await fs.mkdir(path.join(outside, 'app'), { recursive: true });
      await fs.writeFile(
        path.join(outside, 'app/page.tsx'),
        'export default () => <div className="ml-4 text-left" />;\n',
        'utf8',
      );
      await fs.writeFile(path.join(outside, 'app/page.css'), '.x { margin-left: 4px; }\n', 'utf8');

      const { stdout } = await call([outside, '--json', '--fail-on', 'none'], { cwd: os.tmpdir() });
      const result = JSON.parse(stdout);
      assert.equal(result.summary.filesScanned, 2, `scanned ${result.summary.filesScanned}`);
      assert.ok(result.issues.some((issue) => issue.rule === 'rtl/no-physical-classes'));
      assert.ok(result.issues.some((issue) => issue.rule === 'rtl/no-physical-css'));
    } finally {
      await fs.rm(outside, { recursive: true, force: true });
    }
  });

  it('writes a standalone HTML report', async () => {
    const { stdout } = await call(['src', '--json', '--report', 'out/rtl.html', '--fail-on', 'none']);
    const result = JSON.parse(stdout);
    assert.ok(result.report.endsWith(path.join('out', 'rtl.html')));
    const html = await fs.readFile(result.report, 'utf8');
    assert.match(html, /<!doctype html>/);
    assert.match(html, /rtl-migrate report/);
    assert.match(html, /needs you/);
  });

  it('prints a readable summary without --json', async () => {
    const { stdout } = await call(['src', '--no-color', '--fail-on', 'none']);
    assert.match(stdout, /rtl-migrate \d+\.\d+\.\d+/);
    assert.match(stdout, /files scanned/);
  });

  it('rejects unknown options with exit code 2', async () => {
    const { code, stderr } = await call(['src', '--nope']);
    assert.equal(code, 2);
    assert.match(stderr, /Unknown option/);
  });
});
