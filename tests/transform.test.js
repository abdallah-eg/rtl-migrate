import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyEdits,
  collectCssEdits,
  lineColumn,
  mapClassToken,
  splitVariants,
  transformClassString,
} from '../src/transform.js';

describe('mapClassToken', () => {
  const cases = [
    // spacing
    ['ml-4', 'ms-4'],
    ['mr-4', 'me-4'],
    ['pl-2', 'ps-2'],
    ['pr-2', 'pe-2'],
    ['-ml-1', '-ms-1'],
    ['ml-auto', 'ms-auto'],
    ['ml-0.5', 'ms-0.5'],
    ['ml-[13px]', 'ms-[13px]'],
    ['ml-1/2', 'ms-1/2'],
    // already logical: untouched
    ['ms-4', null],
    ['me-4', null],
    ['mx-4', null],
    ['my-4', null],
    ['mt-4', null],
    ['mb-4', null],
    ['px-2', null],
    // inset
    ['left-0', 'start-0'],
    ['right-0', 'end-0'],
    ['-left-40', '-start-40'],
    ['-right-40', '-end-40'],
    ['left-1/2', 'start-1/2'],
    ['left-[calc(50%-1rem)]', 'start-[calc(50%-1rem)]'],
    ['inset-x-0', null],
    // text / float
    ['text-left', 'text-start'],
    ['text-right', 'text-end'],
    ['text-center', null],
    ['float-left', 'float-start'],
    ['float-right', 'float-end'],
    ['float-none', null],
    // radius
    ['rounded-l', 'rounded-s'],
    ['rounded-r', 'rounded-e'],
    ['rounded-l-md', 'rounded-s-md'],
    ['rounded-tl', 'rounded-ss'],
    ['rounded-tl-lg', 'rounded-ss-lg'],
    ['rounded-tr', 'rounded-se'],
    ['rounded-bl', 'rounded-es'],
    ['rounded-br-xl', 'rounded-ee-xl'],
    ['rounded-lg', null],
    ['rounded-s-md', null],
    ['rounded-full', null],
    // borders
    ['border-l', 'border-s'],
    ['border-r', 'border-e'],
    ['border-l-2', 'border-s-2'],
    ['border-r-red-500', 'border-e-red-500'],
    ['border-2', null],
    ['border-x', null],
    // scroll
    ['scroll-ml-2', 'scroll-ms-2'],
    ['scroll-pr-4', 'scroll-pe-4'],
    // arbitrary property
    ['[margin-left:10px]', '[margin-inline-start:10px]'],
    ['[padding-right:1rem]', '[padding-inline-end:1rem]'],
    ['[color:red]', null],
    // variants, important
    ['md:ml-4', 'md:ms-4'],
    ['dark:hover:pl-1', 'dark:hover:ps-1'],
    ['[&>*]:ml-2', '[&>*]:ms-2'],
    ['!ml-4', '!ms-4'],
    ['-ml-4!', '-ms-4!'],
    ['rtl:ml-4', 'rtl:ms-4'],
    // unrelated
    ['flex', null],
    ['bg-white', null],
    ['w-96', null],
    ['shadow-lg', null],
    ['', null],
  ];

  for (const [input, expected] of cases) {
    it(`${input || '(empty)'} -> ${expected ?? 'unchanged'}`, () => {
      assert.equal(mapClassToken(input), expected);
    });
  }
});

describe('splitVariants', () => {
  it('splits plain utilities', () => {
    assert.deepEqual(splitVariants('ml-4'), { variants: '', base: 'ml-4' });
  });
  it('splits stacked variants', () => {
    assert.deepEqual(splitVariants('md:hover:ml-4'), { variants: 'md:hover:', base: 'ml-4' });
  });
  it('keeps colons inside brackets', () => {
    assert.deepEqual(splitVariants('[&:hover]:ml-4'), { variants: '[&:hover]:', base: 'ml-4' });
  });
});

describe('transformClassString', () => {
  it('rewrites every physical utility in a long className', () => {
    const input = 'absolute -left-40 top-0 ml-4 rounded-tl-lg border-r text-left';
    const result = transformClassString(input);
    assert.equal(result.code, 'absolute -start-40 top-0 ms-4 rounded-ss-lg border-e text-start');
    assert.equal(result.changes.length, 5);
  });

  it('keeps whitespace exactly as written', () => {
    const result = transformClassString('  ml-4\n\tpr-2  ');
    assert.equal(result.code, '  ms-4\n\tpe-2  ');
  });

  it('reports token offsets in the input string', () => {
    const result = transformClassString('flex ml-4');
    assert.equal(result.changes[0].index, 5);
    assert.equal(result.changes[0].token, 'ml-4');
  });

  it('flags translate-x for a human instead of fixing it', () => {
    const result = transformClassString('-translate-x-1/2');
    assert.equal(result.code, '-translate-x-1/2');
    assert.equal(result.changes.length, 0);
    assert.match(result.reviews[0].reason, /physical X axis/);
  });

  it('treats space-x as logical in Tailwind v4 but flags it for v3', () => {
    assert.equal(transformClassString('space-x-2').reviews.length, 0);
    assert.equal(transformClassString('space-x-2', { tailwind: 3 }).reviews.length, 1);
  });

  it('flags gradient and origin utilities', () => {
    const tokens = ['bg-gradient-to-r', 'origin-left', 'bg-left', 'object-right']
      .flatMap((token) => transformClassString(token).reviews.map((r) => r.token));
    assert.deepEqual(tokens, ['bg-gradient-to-r', 'origin-left', 'bg-left', 'object-right']);
  });

  it('is idempotent', () => {
    const once = transformClassString('ml-4 rounded-tl-lg text-left').code;
    const twice = transformClassString(once).code;
    assert.equal(once, twice);
  });
});

describe('collectCssEdits', () => {
  it('rewrites physical properties and values', () => {
    const css = '.a { margin-left: 4px; text-align: left; float: right; left: 0; }';
    const { edits } = collectCssEdits(css);
    assert.equal(
      applyEdits(css, edits),
      '.a { margin-inline-start: 4px; text-align: start; float: inline-end; inset-inline-start: 0; }',
    );
  });

  it('rewrites border sides and corners', () => {
    const css = '.b { border-left: 1px solid red; border-top-left-radius: 8px; border-bottom-right-radius: 4px; }';
    const { edits } = collectCssEdits(css);
    assert.equal(
      applyEdits(css, edits),
      '.b { border-inline-start: 1px solid red; border-start-start-radius: 8px; border-end-end-radius: 4px; }',
    );
  });

  it('rewrites @apply class lists', () => {
    const css = '.c { @apply ml-2 pl-4 text-left; }';
    const { edits } = collectCssEdits(css);
    assert.equal(applyEdits(css, edits), '.c { @apply ms-2 ps-4 text-start; }');
  });

  it('leaves comments alone', () => {
    const css = '/* margin-left: 0 */\n.a { color: red; }';
    const { edits } = collectCssEdits(css);
    assert.equal(applyEdits(css, edits), css);
  });

  it('does not touch already logical CSS', () => {
    const css = '.a { margin-inline-start: 4px; text-align: start; }';
    const { edits } = collectCssEdits(css);
    assert.equal(edits.length, 0);
  });

  it('flags 4-value shorthands for review', () => {
    const { reviews } = collectCssEdits('.a { padding: 0 4px 0 8px; }');
    assert.equal(reviews.length, 1);
    assert.match(reviews[0].reason, /left and right/);
  });

  it('does not flag symmetric shorthands', () => {
    const { reviews } = collectCssEdits('.a { margin: 0 auto; padding: 2px 0; }');
    assert.deepEqual(reviews, []);
  });
});

describe('lineColumn', () => {
  it('reports 1-based line and column', () => {
    assert.deepEqual(lineColumn('ab\ncd', 4), { line: 2, column: 2 });
  });
});
