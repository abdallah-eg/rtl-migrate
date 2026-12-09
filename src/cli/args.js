const HELP = `rtl-migrate - find and auto-fix what breaks Arabic (RTL) layouts

Usage
  rtl-migrate [paths...] [options]

  paths                files or directories to scan (default: .)

Options
  --fix                rewrite the files in place
  --report [file]      write a standalone HTML report (default: rtl-report.html)
  --json               print the result as JSON
  --tailwind <3|4>     Tailwind version in the project (default: 4)
  --exclude <globs>    comma-separated globs to skip
  --fail-on <what>     all | fixable | none  (default: all)
  --no-color           disable colors
  -h, --help           show this help
  -v, --version        show the version

What it changes
  ml-4 -> ms-4   pl-2 -> ps-2   left-0 -> start-0   right-0 -> end-0
  text-left -> text-start   float-right -> float-end
  rounded-l -> rounded-s   rounded-tl -> rounded-ss   border-r -> border-e
  margin-left -> margin-inline-start   text-align: left -> start
  style={{ marginLeft: 8 }} -> style={{ marginInlineStart: 8 }}

What it only reports (a human has to decide)
  -translate-x-*, origin-left/right, bg-left/right, gradient direction,
  object-left/right, dir="ltr"/"rtl", CSS shorthands like padding: 0 8px,
  and space-x-*/divide-x-* when the project is on Tailwind v3.

Docs: https://github.com/abdullahprocom/rtl-migrate
`;

export function parseArgs(argv) {
  const options = {
    paths: [],
    fix: false,
    report: null,
    json: false,
    tailwind: 4,
    exclude: [],
    failOn: 'all',
    color: true,
    help: false,
    version: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith('--')) return undefined;
      i += 1;
      return value;
    };

    switch (arg) {
      case '--fix':
        options.fix = true;
        break;
      case '--report': {
        const value = next();
        options.report = value ?? 'rtl-report.html';
        break;
      }
      case '--json':
        options.json = true;
        break;
      case '--tailwind': {
        const value = next();
        if (value !== '3' && value !== '4') throw new Error('--tailwind must be 3 or 4');
        options.tailwind = Number(value);
        break;
      }
      case '--exclude': {
        const value = next();
        if (!value) throw new Error('--exclude needs at least one glob');
        options.exclude.push(...value.split(',').map((part) => part.trim()).filter(Boolean));
        break;
      }
      case '--fail-on': {
        const value = next();
        if (!['all', 'fixable', 'none'].includes(value)) throw new Error('--fail-on must be all, fixable or none');
        options.failOn = value;
        break;
      }
      case '--no-color':
        options.color = false;
        break;
      case '-h':
      case '--help':
        options.help = true;
        break;
      case '-v':
      case '--version':
        options.version = true;
        break;
      default:
        if (arg.startsWith('-')) throw new Error(`Unknown option: ${arg}`);
        options.paths.push(arg);
    }
  }

  if (options.paths.length === 0) options.paths.push('.');
  if (process.env.NO_COLOR) options.color = false;
  return options;
}

export { HELP };
