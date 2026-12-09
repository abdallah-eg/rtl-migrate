/**
 * Class-string and CSS transformers.
 *
 * Both return plain data (new text + a list of individual changes with their
 * character offsets) so the ESLint rules and the CLI can report per-token and
 * fix a whole string in one pass.
 */
import {
  CORNER_MAP,
  SIDE_CLASS_MAP,
  mapCssDeclaration,
} from './mapping.js';

/** Utilities that cannot be auto-fixed, only flagged for a human. */
const REVIEW_RULES = [
  {
    re: /^-?translate-x-/,
    reason: 'translate-x moves on the physical X axis',
    hint: 'flip the sign under RTL, or animate a wrapper that follows direction',
  },
  {
    re: /^origin-(left|right)$/,
    reason: 'transform origin is physical',
    hint: 'use origin-center, or set the origin per direction',
  },
  {
    re: /^bg-(left|right)(-|$)/,
    reason: 'background-position is physical',
    hint: 'set background-position per direction',
  },
  {
    re: /^bg-(gradient|linear|radial|conic)-to-(l|r)$/,
    reason: 'gradient direction is physical',
    hint: 'pick the direction per locale, or use a symmetric gradient',
  },
  {
    re: /^object-(left|right)$/,
    reason: 'object-position is physical',
    hint: 'use object-center, or set it per direction',
  },
];

/** Extra review rules that only apply to Tailwind v3. */
const REVIEW_RULES_V3 = [
  {
    re: /^space-x-/,
    reason: 'space-x-* uses margin-left in Tailwind v3, so it does not flip',
    hint: 'use gap-* (logical in v3 and v4)',
  },
  {
    re: /^divide-x-/,
    reason: 'divide-x-* uses a physical border in Tailwind v3',
    hint: 'use gap-* or a logical border',
  },
];

/**
 * Split a class token into its variants and its utility.
 * "md:hover:ml-4" -> { variants: "md:hover:", base: "ml-4" }
 * "[&>*]:ml-4"    -> { variants: "[&>*]:", base: "ml-4" }
 */
export function splitVariants(token) {
  let depth = 0;
  let lastColon = -1;
  for (let i = 0; i < token.length; i += 1) {
    const ch = token[i];
    if (ch === '[' || ch === '(') depth += 1;
    else if (ch === ']' || ch === ')') depth -= 1;
    else if (ch === ':' && depth === 0) lastColon = i;
  }
  if (lastColon === -1) return { variants: '', base: token };
  return { variants: token.slice(0, lastColon + 1), base: token.slice(lastColon + 1) };
}

/** Rewrite a physical CSS property inside an arbitrary-value utility. */
function mapArbitraryProperty(inner) {
  const colon = inner.indexOf(':');
  if (colon === -1) return null;
  const property = inner.slice(0, colon);
  const value = inner.slice(colon + 1);
  const mapped = mapCssDeclaration(property, value);
  if (!mapped) return null;
  if (mapped.property === property && mapped.value === value) return null;
  return `${mapped.property}:${mapped.value}`;
}

/**
 * Map one utility (no variants, no leading "!", no leading "-").
 * Returns the logical equivalent, or null when the utility is not physical.
 */
function mapUtility(base) {
  let match;

  // border-l / border-r / border-l-2 / border-l-red-500
  if ((match = /^border-([lr])(?:-(.+))?$/.exec(base))) {
    const side = match[1] === 'l' ? 's' : 'e';
    return `border-${side}${match[2] ? `-${match[2]}` : ''}`;
  }

  // scroll-ml-4 / scroll-pr-2
  if ((match = /^scroll-(ml|mr|pl|pr)-(.+)$/.exec(base))) {
    return `scroll-${SIDE_CLASS_MAP.get(match[1])}-${match[2]}`;
  }

  // rounded-l / rounded-l-md / rounded-tl / rounded-br-lg
  if ((match = /^rounded-(tl|tr|bl|br|l|r)(?:-(.+))?$/.exec(base))) {
    return `rounded-${CORNER_MAP.get(match[1])}${match[2] ? `-${match[2]}` : ''}`;
  }

  // ml-4 / mr-auto / pl-2 / left-0 / right-1/2 / -left-40
  if ((match = /^(ml|mr|pl|pr|left|right)-(.+)$/.exec(base))) {
    return `${SIDE_CLASS_MAP.get(match[1])}-${match[2]}`;
  }

  // text-left / text-right
  if ((match = /^text-(left|right)$/.exec(base))) {
    return `text-${match[1] === 'left' ? 'start' : 'end'}`;
  }

  // float-left / float-right
  if ((match = /^float-(left|right)$/.exec(base))) {
    return `float-${match[1] === 'left' ? 'start' : 'end'}`;
  }

  // [margin-left:10px]
  if ((match = /^\[(.+)\]$/.exec(base))) {
    const rewritten = mapArbitraryProperty(match[1]);
    return rewritten ? `[${rewritten}]` : null;
  }

  return null;
}

/** Map a whole class token, keeping variants, "!" and "-". */
export function mapClassToken(token) {
  const { variants, base } = splitVariants(token);
  let rest = base;
  let importantPrefix = '';
  let importantSuffix = '';
  let negative = '';

  if (rest.startsWith('!')) {
    importantPrefix = '!';
    rest = rest.slice(1);
  }
  if (rest.endsWith('!') && rest.length > 1) {
    importantSuffix = '!';
    rest = rest.slice(0, -1);
  }
  if (rest.startsWith('-')) {
    negative = '-';
    rest = rest.slice(1);
  }

  const mapped = mapUtility(rest);
  if (!mapped) return null;
  return `${variants}${importantPrefix}${negative}${mapped}${importantSuffix}`;
}

/** Find the utilities that need a human, for a single token. */
export function reviewClassToken(token, options = {}) {
  const { base } = splitVariants(token);
  const bare = base.replace(/^!/, '').replace(/!$/, '').replace(/^-/, '');
  const rules = options.tailwind === 3 ? [...REVIEW_RULES, ...REVIEW_RULES_V3] : REVIEW_RULES;
  for (const rule of rules) {
    if (rule.re.test(bare)) return { reason: rule.reason, hint: rule.hint };
  }
  return null;
}

/**
 * Transform a class string.
 * Returns the rewritten string plus per-token changes and review items, each
 * with the character index of the token inside the input.
 */
export function transformClassString(input, options = {}) {
  if (typeof input !== 'string' || input.length === 0) {
    return { code: input ?? '', changes: [], reviews: [] };
  }
  const changes = [];
  const reviews = [];
  const parts = [];
  let last = 0;
  const tokenRe = /\S+/g;
  let match;

  while ((match = tokenRe.exec(input)) !== null) {
    const token = match[0];
    parts.push(input.slice(last, match.index));
    const mapped = mapClassToken(token);
    if (mapped) {
      changes.push({ token, fixed: mapped, index: match.index });
      parts.push(mapped);
    } else {
      const review = reviewClassToken(token, options);
      if (review) reviews.push({ token, index: match.index, ...review });
      parts.push(token);
    }
    last = match.index + token.length;
  }
  parts.push(input.slice(last));

  return { code: parts.join(''), changes, reviews };
}

/** Comment ranges, so the CSS scanner never edits inside a comment. */
function commentRanges(css) {
  const ranges = [];
  const re = /\/\*[\s\S]*?\*\//g;
  let match;
  while ((match = re.exec(css)) !== null) ranges.push([match.index, match.index + match[0].length]);
  return ranges;
}

const inRanges = (ranges, index) => ranges.some(([start, end]) => index >= start && index < end);

/** Physical shorthands and values that need a human in CSS. */
function reviewDeclaration(property, value) {
  const prop = property.toLowerCase();
  const values = value.trim().split(/\s+/).filter(Boolean);

  // Only the 4-value shorthand (top right bottom left) can differ between
  // directions; 2- and 3-value shorthands are symmetric on the inline axis.
  if (['margin', 'padding', 'inset', 'scroll-margin', 'scroll-padding'].includes(prop) && values.length === 4) {
    return {
      reason: `${property} sets left and right separately`,
      hint: 'use the logical longhands (margin-inline-start / margin-inline-end) or margin-inline / padding-inline',
    };
  }
  if (prop === 'background-position' && values.some((v) => /^(left|right)$/i.test(v))) {
    return { reason: 'background-position is physical', hint: 'set it per direction' };
  }
  if (prop === 'transform' && /translateX\s*\(/i.test(value)) {
    return { reason: 'translateX moves on the physical X axis', hint: 'flip the sign for RTL, or use a logical wrapper' };
  }
  if (prop === 'border' && /\b(left|right)\b/i.test(value)) {
    return { reason: 'border shorthand names a physical side', hint: 'use border-inline-start / border-inline-end' };
  }
  return null;
}

/**
 * Collect edits for a CSS/SCSS file: @apply class strings and physical
 * declarations. Returns edits (with start/end offsets) and review items.
 */
export function collectCssEdits(css, options = {}) {
  const edits = [];
  const reviews = [];
  const comments = commentRanges(css);

  const addEdit = (start, end, text, from, to, kind) => {
    if (css.slice(start, end) === text) return; // nothing to do
    edits.push({ start, end, text, from, to, kind });
  };

  // 1) @apply class strings
  const applyRe = /@apply\s+([^;{}]+)/g;
  let match;
  while ((match = applyRe.exec(css)) !== null) {
    if (inRanges(comments, match.index)) continue;
    const classes = match[1];
    const classesStart = match.index + match[0].length - classes.length;
    const result = transformClassString(classes, options);
    for (const change of result.changes) {
      addEdit(
        classesStart + change.index,
        classesStart + change.index + change.token.length,
        change.fixed,
        change.token,
        change.fixed,
        'class',
      );
    }
    for (const review of result.reviews) {
      reviews.push({ start: classesStart + review.index, token: review.token, reason: review.reason, hint: review.hint });
    }
  }

  // 2) declarations
  const declRe = /(^|[;{}])(\s*)(-?[a-zA-Z][a-zA-Z-]*)(\s*:\s*)([^;{}]+)/g;
  while ((match = declRe.exec(css)) !== null) {
    const [, lead, whitespace, property, colon, value] = match;
    const propertyStart = match.index + lead.length + whitespace.length;
    if (inRanges(comments, propertyStart)) continue;
    const valueStart = propertyStart + property.length + colon.length;

    const mapped = mapCssDeclaration(property, value);
    if (mapped) {
      if (mapped.property !== property) {
        addEdit(propertyStart, propertyStart + property.length, mapped.property, property, mapped.property, 'property');
      }
      if (mapped.value !== value) {
        addEdit(valueStart, valueStart + value.length, mapped.value, `${property}: ${value.trim()}`, `${property}: ${mapped.value.trim()}`, 'value');
      }
      continue;
    }

    const review = reviewDeclaration(property, value);
    if (review) reviews.push({ start: propertyStart, token: `${property}: ${value.trim()}`, ...review });
  }

  return { edits, reviews };
}

/** Apply non-overlapping edits (sorted by position, last first). */
export function applyEdits(text, edits) {
  const ordered = [...edits].sort((a, b) => b.start - a.start);
  let out = text;
  for (const edit of ordered) {
    out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
  }
  return out;
}

/** 1-based line and column for a character offset. */
export function lineColumn(text, index) {
  let line = 1;
  let lineStart = 0;
  for (let i = 0; i < index && i < text.length; i += 1) {
    if (text[i] === '\n') {
      line += 1;
      lineStart = i + 1;
    }
  }
  return { line, column: index - lineStart + 1 };
}
