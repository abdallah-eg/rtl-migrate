import { transformClassString } from '../transform.js';
import { DEFAULT_ATTRIBUTES, DEFAULT_COMBINERS, locate, visitClassStrings } from './class-strings.js';

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Flag direction-sensitive utilities that cannot be fixed automatically (translate-x, gradient direction, ...)',
      recommended: true,
    },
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
      review: '"{{token}}" needs a human: {{reason}}. {{hint}}.',
    },
  },

  create(context) {
    const options = context.options[0] ?? {};
    const tailwind = options.tailwind === 3 ? 3 : 4;
    const sourceCode = context.sourceCode ?? context.getSourceCode();

    return visitClassStrings(
      context,
      { attributes: options.attributes ?? DEFAULT_ATTRIBUTES, combiners: options.combiners ?? DEFAULT_COMBINERS },
      (node, raw, start) => {
        const { reviews } = transformClassString(raw, { tailwind });
        for (const review of reviews) {
          context.report({
            node,
            loc: locate(sourceCode, node, start + review.index, review.token.length, review.token),
            messageId: 'review',
            data: { token: review.token, reason: review.reason, hint: review.hint },
          });
        }
      },
    );
  },
};

export default rule;
