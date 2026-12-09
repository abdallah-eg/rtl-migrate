#!/usr/bin/env node
import { parseArgs, HELP } from '../src/cli/args.js';
import { run } from '../src/cli/run.js';
import { printJson, printReport } from '../src/cli/output.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(path.join(here, '..', 'package.json'), 'utf8'));

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`rtl-migrate: ${error.message}\n\n${HELP}`);
    process.exitCode = 2;
    return;
  }

  if (options.help) {
    process.stdout.write(HELP);
    return;
  }
  if (options.version) {
    process.stdout.write(`${pkg.version}\n`);
    return;
  }

  const result = await run(options);

  if (options.json) printJson(result);
  else printReport(result);

  if (options.failOn === 'none') return;
  const failing =
    options.failOn === 'fixable'
      ? result.issues.filter((issue) => !issue.fixed && issue.fixable).length
      : result.issues.filter((issue) => !issue.fixed).length;
  if (failing > 0) process.exitCode = 1;
}

main().catch((error) => {
  process.stderr.write(`rtl-migrate: ${error.stack || error.message}\n`);
  process.exitCode = 2;
});
