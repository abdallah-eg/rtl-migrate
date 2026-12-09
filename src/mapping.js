/**
 * The physical -> logical direction table.
 *
 * Tailwind v4 (and CSS logical properties) express direction-relative spacing
 * with inline-start / inline-end, which flip automatically when `dir` changes.
 * Physical utilities (ml-, left-, text-left, ...) do not flip, which is what
 * breaks Arabic (RTL) layouts.
 *
 * Verified against tailwindcss.com/docs (margin, top-right-bottom-left,
 * text-align, float, border-radius, border-width, space, 2026-12):
 *   ms-*        -> margin-inline-start
 *   start-*     -> inset-inline-start
 *   text-start  -> text-align: start
 *   float-start -> float: inline-start
 *   rounded-s-* -> border-start-start-radius
 *   border-s-*  -> border-inline-start-width
 */

/** Class-prefix map for spacing / inset utilities. */
export const SIDE_CLASS_MAP = new Map([
  ['ml', 'ms'],
  ['mr', 'me'],
  ['pl', 'ps'],
  ['pr', 'pe'],
  ['left', 'start'],
  ['right', 'end'],
]);

/** Corner map for rounded-* utilities: t/b = block side, l/r = inline side. */
export const CORNER_MAP = new Map([
  ['tl', 'ss'],
  ['tr', 'se'],
  ['bl', 'es'],
  ['br', 'ee'],
  ['l', 's'],
  ['r', 'e'],
]);

/** CSS property map (kebab-case). */
export const CSS_PROPERTY_MAP = new Map([
  ['margin-left', 'margin-inline-start'],
  ['margin-right', 'margin-inline-end'],
  ['padding-left', 'padding-inline-start'],
  ['padding-right', 'padding-inline-end'],
  ['border-left', 'border-inline-start'],
  ['border-right', 'border-inline-end'],
  ['border-left-width', 'border-inline-start-width'],
  ['border-right-width', 'border-inline-end-width'],
  ['border-left-style', 'border-inline-start-style'],
  ['border-right-style', 'border-inline-end-style'],
  ['border-left-color', 'border-inline-start-color'],
  ['border-right-color', 'border-inline-end-color'],
  ['border-top-left-radius', 'border-start-start-radius'],
  ['border-top-right-radius', 'border-start-end-radius'],
  ['border-bottom-left-radius', 'border-end-start-radius'],
  ['border-bottom-right-radius', 'border-end-end-radius'],
  ['left', 'inset-inline-start'],
  ['right', 'inset-inline-end'],
  ['scroll-margin-left', 'scroll-margin-inline-start'],
  ['scroll-margin-right', 'scroll-margin-inline-end'],
  ['scroll-padding-left', 'scroll-padding-inline-start'],
  ['scroll-padding-right', 'scroll-padding-inline-end'],
]);

/** CSS properties whose *value* carries the direction. */
export const CSS_VALUE_MAP = new Map([
  ['text-align', new Map([['left', 'start'], ['right', 'end']])],
  ['float', new Map([['left', 'inline-start'], ['right', 'inline-end']])],
  ['clear', new Map([['left', 'inline-start'], ['right', 'inline-end']])],
]);

/** Inline-style (camelCase) property map for React style objects. */
export const STYLE_KEY_MAP = new Map([
  ['marginLeft', 'marginInlineStart'],
  ['marginRight', 'marginInlineEnd'],
  ['paddingLeft', 'paddingInlineStart'],
  ['paddingRight', 'paddingInlineEnd'],
  ['borderLeft', 'borderInlineStart'],
  ['borderRight', 'borderInlineEnd'],
  ['borderLeftWidth', 'borderInlineStartWidth'],
  ['borderRightWidth', 'borderInlineEndWidth'],
  ['borderLeftStyle', 'borderInlineStartStyle'],
  ['borderRightStyle', 'borderInlineEndStyle'],
  ['borderLeftColor', 'borderInlineStartColor'],
  ['borderRightColor', 'borderInlineEndColor'],
  ['borderTopLeftRadius', 'borderStartStartRadius'],
  ['borderTopRightRadius', 'borderStartEndRadius'],
  ['borderBottomLeftRadius', 'borderEndStartRadius'],
  ['borderBottomRightRadius', 'borderEndEndRadius'],
  ['left', 'insetInlineStart'],
  ['right', 'insetInlineEnd'],
  ['scrollMarginLeft', 'scrollMarginInlineStart'],
  ['scrollMarginRight', 'scrollMarginInlineEnd'],
  ['scrollPaddingLeft', 'scrollPaddingInlineStart'],
  ['scrollPaddingRight', 'scrollPaddingInlineEnd'],
]);

/** Inline-style properties whose value carries the direction. */
export const STYLE_VALUE_MAP = new Map([
  ['textAlign', new Map([['left', 'start'], ['right', 'end']])],
  ['float', new Map([['left', 'inline-start'], ['right', 'inline-end']])],
]);

/**
 * Map one CSS declaration. Returns { property, value } or null.
 * `value` is only rewritten for properties in CSS_VALUE_MAP.
 */
export function mapCssDeclaration(property, value) {
  const prop = String(property).trim();
  const lower = prop.toLowerCase();
  const mappedProp = CSS_PROPERTY_MAP.get(lower);

  if (mappedProp) return { property: mappedProp, value };

  const valueMap = CSS_VALUE_MAP.get(lower);
  if (valueMap) {
    const trimmed = String(value).trim();
    const replacement = valueMap.get(trimmed.toLowerCase());
    if (replacement) {
      const leading = String(value).slice(0, String(value).indexOf(trimmed));
      const trailing = String(value).slice(String(value).indexOf(trimmed) + trimmed.length);
      return { property: prop, value: `${leading}${replacement}${trailing}` };
    }
  }
  return null;
}
