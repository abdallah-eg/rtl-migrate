/**
 * Shared visitor that finds every class string in a file: the value of a
 * className / class attribute, the arguments of a class-combining helper
 * (cn, clsx, classNames, twMerge, cva, ...) and tw`` tagged templates.
 *
 * Strings are reported with their raw source text and the offset where that
 * text starts, so a rule can point at the exact utility and replace the whole
 * string in one fix.
 */

export const DEFAULT_ATTRIBUTES = ['className', 'class'];
export const DEFAULT_COMBINERS = [
  'cn',
  'cx',
  'clsx',
  'classNames',
  'classnames',
  'twMerge',
  'twJoin',
  'cva',
  'tv',
  'clsxMerge',
];

function calleeName(callee) {
  if (!callee) return null;
  switch (callee.type) {
    case 'Identifier':
      return callee.name;
    case 'MemberExpression':
      return callee.property && !callee.computed && callee.property.type === 'Identifier'
        ? callee.property.name
        : null;
    case 'ChainExpression':
      return calleeName(callee.expression);
    case 'CallExpression':
      return calleeName(callee.callee);
    default:
      return null;
  }
}

export function visitClassStrings(context, options, onString) {
  const sourceCode = context.sourceCode ?? context.getSourceCode();
  const attributes = new Set(options.attributes ?? DEFAULT_ATTRIBUTES);
  const combiners = new Set(options.combiners ?? DEFAULT_COMBINERS);
  const scopes = [];
  const seen = new Set();

  const push = (node) => scopes.push(node.range);
  const pop = () => scopes.pop();
  const inside = (node) => scopes.some((range) => node.range[0] >= range[0] && node.range[1] <= range[1]);

  const emit = (node, raw, start) => {
    const key = `${node.range[0]}:${node.range[1]}`;
    if (seen.has(key)) return;
    seen.add(key);
    onString(node, raw, start, start + raw.length);
  };

  const attributeName = (node) => (node.name && node.name.type === 'JSXIdentifier' ? node.name.name : null);
  const isClassAttribute = (node) => {
    const name = attributeName(node);
    if (!name || !attributes.has(name)) return false;
    return Boolean(node.value) && (node.value.type === 'Literal' || node.value.type === 'JSXExpressionContainer');
  };
  const isCombinerCall = (node) => {
    const name = calleeName(node.callee);
    return Boolean(name) && combiners.has(name);
  };
  const isCombinerTag = (node) => {
    const name = calleeName(node.tag);
    return Boolean(name) && combiners.has(name);
  };

  return {
    JSXAttribute(node) {
      if (isClassAttribute(node)) push(node);
    },
    'JSXAttribute:exit'(node) {
      if (isClassAttribute(node)) pop();
    },
    CallExpression(node) {
      if (isCombinerCall(node)) push(node);
    },
    'CallExpression:exit'(node) {
      if (isCombinerCall(node)) pop();
    },
    TaggedTemplateExpression(node) {
      if (isCombinerTag(node)) push(node);
    },
    'TaggedTemplateExpression:exit'(node) {
      if (isCombinerTag(node)) pop();
    },
    Literal(node) {
      if (typeof node.value !== 'string' || !inside(node)) return;
      const raw = sourceCode.getText(node);
      const quote = raw[0];
      if (raw.length >= 2 && (quote === '"' || quote === "'") && raw[raw.length - 1] === quote) {
        emit(node, raw.slice(1, -1), node.range[0] + 1);
      } else {
        emit(node, node.value, node.range[0]);
      }
    },
    TemplateLiteral(node) {
      if (!inside(node)) return;
      // Walk the quasis ourselves: a TemplateElement's own range includes the
      // backtick / "${" delimiters, so the raw text offset has to be computed.
      let cursor = node.range[0] + 1;
      for (const quasi of node.quasis) {
        const raw = quasi.value.raw;
        if (raw) emit(quasi, raw, cursor);
        cursor += raw.length + (quasi.tail ? 1 : 2);
      }
    },
  };
}

/**
 * Build a report location for an offset inside a string, falling back to the
 * node itself when the offset does not line up with the expected text.
 */
export function locate(sourceCode, node, offset, length, expected) {
  if (typeof offset !== 'number' || typeof length !== 'number') return undefined;
  const text = sourceCode.getText();
  if (text.slice(offset, offset + length) !== expected) return undefined;
  return {
    start: sourceCode.getLocFromIndex(offset),
    end: sourceCode.getLocFromIndex(offset + length),
  };
}
