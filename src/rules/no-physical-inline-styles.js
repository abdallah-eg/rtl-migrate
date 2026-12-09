import { STYLE_KEY_MAP, STYLE_VALUE_MAP } from '../mapping.js';

/**
 * React style objects take camelCase CSS, so `{ marginLeft: 8 }` is just as
 * physical as `ml-2`. Both the property and the direction-carrying values
 * (textAlign: 'left', float: 'right') are fixable.
 */
/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow physical direction properties in inline style objects',
      recommended: true,
    },
    fixable: 'code',
    schema: [],
    messages: {
      property: 'Inline style "{{from}}" is physical. Use "{{to}}".',
      value: 'Inline style {{property}}="{{from}}" is physical. Use "{{to}}".',
    },
  },

  create(context) {
    const sourceCode = context.sourceCode ?? context.getSourceCode();

    const keyName = (property) => {
      const key = property.key;
      if (!key) return null;
      if (key.type === 'Identifier') return key.name;
      if (key.type === 'Literal' && typeof key.value === 'string') return key.value;
      return null;
    };

    const checkObject = (node) => {
      for (const property of node.properties) {
        if (property.type !== 'Property' || property.computed) continue;
        const name = keyName(property);
        if (!name) continue;

        const mapped = STYLE_KEY_MAP.get(name);
        if (mapped) {
          context.report({
            node: property.key,
            messageId: 'property',
            data: { from: name, to: mapped },
            fix: (fixer) => fixer.replaceText(property.key, mapped),
          });
          continue;
        }

        const valueMap = STYLE_VALUE_MAP.get(name);
        if (!valueMap) continue;
        if (property.value.type !== 'Literal' || typeof property.value.value !== 'string') continue;
        const replacement = valueMap.get(property.value.value.toLowerCase());
        if (!replacement) continue;

        context.report({
          node: property.value,
          messageId: 'value',
          data: { property: name, from: property.value.value, to: replacement },
          fix: (fixer) => fixer.replaceText(property.value, sourceCode.getText(property.value).replace(property.value.value, replacement)),
        });
      }
    };

    return {
      JSXAttribute(node) {
        if (!node.name || node.name.type !== 'JSXIdentifier' || node.name.name !== 'style') return;
        if (!node.value || node.value.type !== 'JSXExpressionContainer') return;
        const expression = node.value.expression;
        if (!expression) return;
        if (expression.type === 'ObjectExpression') checkObject(expression);
        if (expression.type === 'ArrayExpression') {
          for (const element of expression.elements) {
            if (element && element.type === 'ObjectExpression') checkObject(element);
          }
        }
      },
    };
  },
};

export default rule;
