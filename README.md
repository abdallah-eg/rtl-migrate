# rtl-migrate

**Find and auto-fix what breaks Arabic (RTL) layouts in Tailwind + React.**

Physical utilities like `ml-4`, `left-0`, `text-left` and `rounded-l` point at the
left and right of the screen. When the page switches to `dir="rtl"` they keep
pointing the same way, so the layout mirrors wrong: padding on the wrong side,
icons on the wrong side, text aligned to the wrong edge.

Their logical twins (`ms-4`, `start-0`, `text-start`, `rounded-s`) follow the text
direction automatically. `rtl-migrate` finds the physical ones and rewrites them.

```bash
git clone https://github.com/abdallah-eg/rtl-migrate
cd rtl-migrate && npm install
node bin/cli.js ./src --report    # list what is wrong, write rtl-report.html
node bin/cli.js ./src --fix       # rewrite the files
```

0.1.0 is not on npm yet, so `npx rtl-migrate` does not resolve today. From a
clone, `node bin/cli.js` is the same command the package installs as
`rtl-migrate`.

No config file, no setup. It reads `.tsx`, `.ts`, `.jsx`, `.js`, `.css`, `.scss`.

## What it fixes

| Physical | Logical | What it was doing wrong |
| --- | --- | --- |
| `ml-4` `mr-4` `pl-2` `pr-2` | `ms-4` `me-4` `ps-2` `pe-2` | margin/padding stayed on the left in RTL |
| `left-0` `right-0` `-left-40` | `start-0` `end-0` `-start-40` | absolutely positioned elements stayed on the left |
| `text-left` `text-right` | `text-start` `text-end` | text stayed aligned to the left edge |
| `float-left` `float-right` | `float-start` `float-end` | floats did not mirror |
| `rounded-l` `rounded-tl-lg` | `rounded-s` `rounded-ss-lg` | the rounded corner stayed on the left |
| `border-l` `border-r-2` | `border-s` `border-e-2` | the border stayed on the left |
| `scroll-ml-2` `scroll-pr-4` | `scroll-ms-2` `scroll-pe-4` | scroll offset stayed on the left |
| `[margin-left:10px]` | `[margin-inline-start:10px]` | arbitrary CSS values |
| `margin-left: 4px` | `margin-inline-start: 4px` | plain CSS, and `@apply` lists |
| `text-align: left` | `text-align: start` | plain CSS values |
| `style={{ marginLeft: 8 }}` | `style={{ marginInlineStart: 8 }}` | React inline styles |
| `style={{ textAlign: 'left' }}` | `style={{ textAlign: 'start' }}` | React inline styles |

Variants, `!important` and negatives are kept: `md:hover:pl-4` becomes
`md:hover:ps-4`, `-mr-2` becomes `-me-2`.

## What it only reports

Some things cannot be rewritten without knowing what the design meant, so the
tool points at them and stops:

- `-translate-x-1/2` (centering), `origin-left`, `bg-left`, gradient direction,
  `object-left`
- `dir="ltr"` / `dir="rtl"` written by hand: a phone number or a code block
  really is LTR, so this stays a human decision
- four-value CSS shorthands such as `padding: 0 8px 0 12px`
- `space-x-*` and `divide-x-*` when the project is on Tailwind **v3** (v4 already
  compiles those to `margin-inline-start` / `border-inline-start-width`)

## See it run

The repo ships a small broken demo app (`examples/demo-app`, no dependencies), so
the two-minute check needs no project of your own:

```bash
npm install
node bin/cli.js examples/demo-app --report
```

That prints the list and writes `rtl-report.html`:

![rtl-migrate report](docs/report.png)

```
37 issues · 6 files scanned · 37 left
Run with --fix to rewrite the 34 fixable ones automatically.
3 need a human decision (translate, gradient, dir="ltr", shorthands).
```

Then `node bin/cli.js examples/demo-app --fix` rewrites 34 of them, and this is
a real diff from that run:

```diff
 .card {
-  margin-left: 12px;
-  padding-right: 8px;
-  border-left: 1px solid #e2e8f0;
-  border-top-left-radius: 8px;
-  text-align: right;
+  margin-inline-start: 12px;
+  padding-inline-end: 8px;
+  border-inline-start: 1px solid #e2e8f0;
+  border-start-start-radius: 8px;
+  text-align: end;
 }
```

```diff
-<div className="absolute -top-40 -left-40 w-96 h-96 rounded-full" />
-<span className="absolute left-3 top-2.5 text-slate-400">@</span>
-<input className="w-full border pl-10 pr-3 py-2 text-left" />
+<div className="absolute -top-40 -start-40 w-96 h-96 rounded-full" />
+<span className="absolute start-3 top-2.5 text-slate-400">@</span>
+<input className="w-full border ps-10 pe-3 py-2 text-start" />
```

The same report after `--fix` (`docs/report-after.png`):

![rtl-migrate report after --fix](docs/report-after.png)

The three it leaves alone are the ones that need a human: `dir="ltr"` on the
email field and on the amount cell, and one four-value `padding` shorthand.


## In ESLint

The same rules ship as an ESLint plugin, so editors underline the problem while
you type. Install it into the project first (`npm i -D <path-to-this-repo>` until
0.1.0 is on npm, then `npm i -D rtl-migrate`).

```js
// eslint.config.js
import rtl from 'rtl-migrate';

export default [
  {
    plugins: { rtl },
    rules: {
      ...rtl.configs.recommended.rules,
    },
  },
];
```

Rules: `rtl/no-physical-classes`, `rtl/no-physical-inline-styles`,
`rtl/no-hardcoded-dir`, `rtl/no-physical-review`.
On Tailwind v3, pass `['warn', { tailwind: 3 }]` to the two that take options.

## CLI

```
rtl-migrate [paths...] [options]

  --fix                rewrite the files in place
  --report [file]      write a standalone HTML report (default rtl-report.html)
  --json               print the result as JSON
  --tailwind <3|4>     Tailwind version in the project (default: 4)
  --exclude <globs>    comma-separated globs to skip
  --fail-on <what>     all | fixable | none  (default: all)
  --no-color           disable colors
```

Exit code is `1` when something is still wrong, so it works as a CI check:

```yaml
- run: npx rtl-migrate ./src --fail-on fixable
```

`node_modules`, `.next`, `dist`, `build`, `out` and `coverage` are skipped.

## Tailwind v3 vs v4

One utility changed sides between versions, so the CLI takes a flag. Compiled
with the real compilers:

```css
/* Tailwind 3.4.18: physical, breaks in RTL */
.space-x-2 > :not([hidden]) ~ :not([hidden]) {
  --tw-space-x-reverse: 0;
  margin-right: calc(0.5rem * var(--tw-space-x-reverse));
  margin-left: calc(0.5rem * calc(1 - var(--tw-space-x-reverse)));
}

/* Tailwind 4.3.5: logical, flips with the direction */
:where(.space-x-2 > :not(:last-child)) {
  --tw-space-x-reverse: 0;
  margin-inline-start: calc(calc(var(--spacing) * 2) * var(--tw-space-x-reverse));
  margin-inline-end: calc(calc(var(--spacing) * 2) * calc(1 - var(--tw-space-x-reverse)));
}
```

So on v4 `space-x-*` and `divide-x-*` are fine and stay quiet. On v3 they are
real bugs that need `gap-*`, and `--tailwind 3` makes the tool say so. Checked on
`vercel/commerce` (67 files, now on Tailwind v4): `--tailwind 3` adds exactly one
finding, the `space-x-4` in `components/cart/modal.tsx`, and without the flag
that file looks clean.


## What it will not touch

- strings that are not class strings (`const id = "ml-4"` is left alone)
- comments in CSS
- anything already logical (`ms-4`, `text-start`, `rounded-s`)
- `dir` attributes, which are reported only

## Measured on a real project

- A private Next.js + Tailwind ERP with an Arabic UI (22 files, ~2,500 lines of
  `.tsx` and CSS): 36 physical spots found, 23 rewritten automatically across 4
  files, 13 left as decisions for a human (`dir="ltr"` on numeric cells,
  `-translate-x-1/2` centering, four-value shorthands). Under a second.
- `shadcn-ui/ui` (Tailwind v4, 4,668 files): 3,321 findings, no crash, no parse
  errors, and no `space-x` false alarms, which is the version flag doing its job.
- `vercel/commerce` (67 files): 36 findings, plus the `space-x-4` in
  `components/cart/modal.tsx` when run with `--tailwind 3`.

The report from that first run, before and after `--fix`:
`docs/real-project-before.png`, `docs/real-project-after.png`.

## Why logical properties

Tailwind v4 compiles `ms-*` to `margin-inline-start`, `start-*` to
`inset-inline-start`, `text-start` to `text-align: start`, `float-start` to
`float: inline-start` and `rounded-s-*` to `border-start-start-radius`
([tailwindcss.com/docs/margin](https://tailwindcss.com/docs/margin),
[/top-right-bottom-left](https://tailwindcss.com/docs/top-right-bottom-left),
[/text-align](https://tailwindcss.com/docs/text-align),
[/float](https://tailwindcss.com/docs/float),
[/border-radius](https://tailwindcss.com/docs/border-radius)). The browser
resolves `inline-start` from the element's direction, which is exactly the
behaviour a mirrored layout needs.

## بالعربي

أداة تجد كل الأماكن اللي بتكسر الواجهة العربي في مشاريع Tailwind وReact
(`ml-4` و`left-0` و`text-left` و`rounded-l` و`margin-left` و`dir="ltr"`)،
وتحوّلها تلقائيًا للبدائل المنطقية (`ms-4` و`start-0` و`text-start` و`rounded-s`)
اللي بتتقلب لوحدها مع اتجاه الصفحة.

```bash
npx rtl-migrate ./src --report   # تقرير HTML بكل مكان محتاج تعديل
npx rtl-migrate ./src --fix      # التعديل التلقائي
```

## Tests

```bash
npm test
```

118 tests: the transform table, every rule through ESLint's `RuleTester`, and
the CLI end to end (report, `--fix`, exit codes, `node_modules` skipped, a
directory given as an absolute path).

## License

MIT
