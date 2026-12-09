# rtl-migrate

**Find and auto-fix what breaks Arabic (RTL) layouts in Tailwind + React.**

Physical utilities like `ml-4`, `left-0`, `text-left` and `rounded-l` point at the
left and right of the screen. When the page switches to `dir="rtl"` they keep
pointing the same way, so the layout mirrors wrong: padding on the wrong side,
icons on the wrong side, text aligned to the wrong edge.

Their logical twins (`ms-4`, `start-0`, `text-start`, `rounded-s`) follow the text
direction automatically. `rtl-migrate` finds the physical ones and rewrites them.

```bash
npx rtl-migrate ./src --report    # see what is wrong, open rtl-report.html
npx rtl-migrate ./src --fix       # rewrite the files
```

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

## In ESLint

The same rules ship as an ESLint plugin, so editors underline the problem while
you type.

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

## What it will not touch

- strings that are not class strings (`const id = "ml-4"` is left alone)
- comments in CSS
- anything already logical (`ms-4`, `text-start`, `rounded-s`)
- `dir` attributes, which are reported only

## Measured on a real project

A private Next.js + Tailwind ERP with Arabic UI (22 files, ~2,500 lines of
`.tsx` and CSS): 36 physical spots found, 23 rewritten automatically across 4
files, 13 left as decisions for a human (`dir="ltr"` on numeric cells,
`-translate-x-1/2` centering, four-value shorthands). The run takes under a
second.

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

117 tests: the transform table, every rule through ESLint's `RuleTester`, and
the CLI end to end (report, `--fix`, exit codes, `node_modules` skipped).

## License

MIT
