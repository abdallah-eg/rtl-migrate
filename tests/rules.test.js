import { describe, it } from 'node:test';
import { RuleTester } from 'eslint';
import tsParser from '@typescript-eslint/parser';
import plugin from '../src/index.js';

RuleTester.describe = describe;
RuleTester.it = it;

const ruleTester = new RuleTester({
  languageOptions: {
    parser: tsParser,
    parserOptions: { ecmaVersion: 'latest', sourceType: 'module', ecmaFeatures: { jsx: true } },
  },
});

const jsx = (code) => `const App = () => ${code};`;

ruleTester.run('no-physical-classes', plugin.rules['no-physical-classes'], {
  valid: [
    { code: jsx('<div className="ms-4 ps-2 text-start rounded-s border-e" />') },
    { code: jsx('<div className={styles.card} />') },
    { code: jsx('<div className="mx-auto my-2 gap-2 space-x-2 divide-x" />') },
    // a plain string that is not a class string is left alone
    { code: 'const notAClass = "ml-4";' },
    { code: 'const notAClass = ["ml-4", "pr-2"];' },
    // already-logical inline styles
    { code: jsx('<div style={{ marginInlineStart: 8 }} />') },
  ],
  invalid: [
    {
      code: jsx('<div className="ml-4" />'),
      output: jsx('<div className="ms-4" />'),
      errors: [{ messageId: 'physical', data: { from: 'ml-4', to: 'ms-4' } }],
    },
    {
      code: jsx('<div className="flex ml-4 pl-2" />'),
      output: jsx('<div className="flex ms-4 ps-2" />'),
      errors: [{ messageId: 'physical' }, { messageId: 'physical' }],
    },
    {
      code: jsx("<div className={cn('ml-4', on && 'pr-2')} />"),
      output: jsx("<div className={cn('ms-4', on && 'pe-2')} />"),
      errors: [{ messageId: 'physical' }, { messageId: 'physical' }],
    },
    {
      code: jsx('<div className={`ml-4 ${x}`} />'),
      output: jsx('<div className={`ms-4 ${x}`} />'),
      errors: [{ messageId: 'physical' }],
    },
    {
      code: jsx('<div className="-mr-2 rounded-tl-lg border-r-2 text-left" />'),
      output: jsx('<div className="-me-2 rounded-ss-lg border-e-2 text-start" />'),
      errors: [{ messageId: 'physical' }, { messageId: 'physical' }, { messageId: 'physical' }, { messageId: 'physical' }],
    },
    {
      code: 'type Props = { on: boolean };\nconst C = ({ on }: Props) => <div className={on ? "ml-4" : "mr-2"} />;',
      output: 'type Props = { on: boolean };\nconst C = ({ on }: Props) => <div className={on ? "ms-4" : "me-2"} />;',
      errors: [{ messageId: 'physical' }, { messageId: 'physical' }],
    },
    {
      code: jsx('<div className="left-0 top-0 right-0" />'),
      output: jsx('<div className="start-0 top-0 end-0" />'),
      errors: [{ messageId: 'physical' }, { messageId: 'physical' }],
    },
    {
      code: jsx('<div className="[margin-left:10px]" />'),
      output: jsx('<div className="[margin-inline-start:10px]" />'),
      errors: [{ messageId: 'physical' }],
    },
  ],
});

ruleTester.run('no-physical-review', plugin.rules['no-physical-review'], {
  valid: [
    { code: jsx('<div className="translate-y-2 space-x-2" />') },
    { code: jsx('<div className="ml-4" />') },
  ],
  invalid: [
    {
      code: jsx('<div className="-translate-x-1/2" />'),
      errors: [{ message: '"-translate-x-1/2" needs a human: translate-x moves on the physical X axis. flip the sign under RTL, or animate a wrapper that follows direction.' }],
    },
    {
      code: jsx('<div className="bg-gradient-to-r origin-left" />'),
      errors: [{ messageId: 'review' }, { messageId: 'review' }],
    },
    {
      code: jsx('<div className="space-x-2" />'),
      options: [{ tailwind: 3 }],
      errors: [{ messageId: 'review' }],
    },
  ],
});

ruleTester.run('no-hardcoded-dir', plugin.rules['no-hardcoded-dir'], {
  valid: [
    { code: jsx('<div dir={dir} />') },
    { code: jsx('<div dir="auto" />') },
    { code: '<html dir="rtl"><body /></html>' },
  ],
  invalid: [
    {
      code: jsx('<div dir="ltr">123</div>'),
      errors: [{ messageId: 'ltr' }],
    },
    {
      code: jsx('<section dir="rtl" />'),
      errors: [{ messageId: 'rtl' }],
    },
    {
      code: jsx("<div dir={'ltr'} />"),
      errors: [{ messageId: 'ltr' }],
    },
    {
      code: jsx('<main dir="ltr" />'),
      options: [{ ignoreElements: [] }],
      errors: [{ messageId: 'ltr' }],
    },
  ],
});

ruleTester.run('no-physical-inline-styles', plugin.rules['no-physical-inline-styles'], {
  valid: [
    { code: jsx('<div style={{ marginInlineStart: 8, textAlign: "start" }} />') },
    { code: jsx('<div style={styles.box} />') },
  ],
  invalid: [
    {
      code: jsx('<div style={{ marginLeft: 8, textAlign: "left" }} />'),
      output: jsx('<div style={{ marginInlineStart: 8, textAlign: "start" }} />'),
      errors: [{ messageId: 'property' }, { messageId: 'value' }],
    },
    {
      code: jsx('<div style={{ left: 0, borderTopLeftRadius: 4 }} />'),
      output: jsx('<div style={{ insetInlineStart: 0, borderStartStartRadius: 4 }} />'),
      errors: [{ messageId: 'property' }, { messageId: 'property' }],
    },
    {
      code: jsx('<div style={{ float: "right" }} />'),
      output: jsx('<div style={{ float: "inline-end" }} />'),
      errors: [{ messageId: 'value' }],
    },
  ],
});
