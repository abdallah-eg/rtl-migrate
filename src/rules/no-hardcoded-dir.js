/**
 * A hardcoded dir="ltr" pins a subtree to left-to-right and is the usual reason
 * a single component stays LTR inside an Arabic app. It is never auto-fixed:
 * the right answer depends on the content (a phone number or a code block
 * really is LTR), so this rule reports and lets a human decide.
 */
/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow hardcoded dir="ltr" / dir="rtl" on JSX elements',
      recommended: true,
    },
    schema: [
      {
        type: 'object',
        properties: {
          ignoreElements: { type: 'array', items: { type: 'string' } },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      ltr: 'Hardcoded dir="ltr" ignores the page direction. Use dir from the active locale, or keep it where LTR is correct (numbers, code) with an eslint-disable comment.',
      rtl: 'Hardcoded dir="rtl" ignores the page direction. Use dir from the active locale, or keep it where RTL is correct with an eslint-disable comment.',
    },
  },

  create(context) {
    const options = context.options[0] ?? {};
    const ignore = new Set(options.ignoreElements ?? ['html']);

    const literalValue = (node) => {
      if (!node.value) return null;
      if (node.value.type === 'Literal') return node.value.value;
      if (node.value.type === 'JSXExpressionContainer' && node.value.expression.type === 'Literal') {
        return node.value.expression.value;
      }
      return null;
    };

    return {
      JSXAttribute(node) {
        if (!node.name || node.name.type !== 'JSXIdentifier' || node.name.name !== 'dir') return;
        const element = node.parent;
        const tag = element && element.name && element.name.type === 'JSXIdentifier' ? element.name.name : null;
        if (tag && ignore.has(tag)) return;

        const value = literalValue(node);
        if (value === 'ltr') context.report({ node, messageId: 'ltr' });
        else if (value === 'rtl') context.report({ node, messageId: 'rtl' });
      },
    };
  },
};

export default rule;
