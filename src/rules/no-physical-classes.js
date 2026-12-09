import { transformClassString } from '../transform.js';
import { DEFAULT_ATTRIBUTES, DEFAULT_COMBINERS, locate, visitClassStrings } from './class-strings.js';

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow physical direction utilities (ml-, left-, text-left, rounded-l, ...) in class strings',
      recommended: true,
    },
    fixable: 'code',
    schema: [
      {
        type: 'object',
        properties: {
          tailwind: { enum: [3, 4] },
          attributes: { type: 'array', items: { type: 'string' } },
          combiners: { type: 'array', items: { type: 'string' } },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      physical: '"{{from}}" is physical, so it does not flip for RTL. Use "{{to}}".',
    },
  },

  create(context) {
    const options = context.options[0] ?? {};
    const tailwind = options.tailwind === 3 ? 3 : 4;
    const sourceCode = context.sourceCode ?? context.getSourceCode();

    return visitClassStrings(
      context,
      { attributes: options.attributes ?? DEFAULT_ATTRIBUTES, combiners: options.combiners ?? DEFAULT_COMBINERS },
      (node, raw, start, end) => {
        const { code, changes } = transformClassString(raw, { tailwind });
        if (changes.length === 0) return;

        // Replace exactly the raw text we transformed, so quotes, backticks and
        // ${} delimiters are never touched.
        const exact = sourceCode.getText().slice(start, end) === raw;
        const applyFix = (fixer) =>
          exact ? fixer.replaceTextRange([start, end], code) : fixer.replaceText(node, code);

        changes.forEach((change, index) => {
          context.report({
            node,
            loc: locate(sourceCode, node, start + change.index, change.token.length, change.token),
            messageId: 'physical',
            data: { from: change.token, to: change.fixed },
            // One fix per string, applied on the first reported utility: ESLint
            // re-lints after fixing, so the rest clear in the same run.
            fix: index === 0 ? applyFix : undefined,
          });
        });
      },
    );
  },
};

export default rule;
