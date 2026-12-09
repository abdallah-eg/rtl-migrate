/**
 * rtl-migrate: find and auto-fix what breaks Arabic / RTL layouts in
 * Tailwind + React projects.
 */
import noHardcodedDir from './rules/no-hardcoded-dir.js';
import noPhysicalClasses from './rules/no-physical-classes.js';
import noPhysicalInlineStyles from './rules/no-physical-inline-styles.js';
import noPhysicalReview from './rules/no-physical-review.js';

export { transformClassString, collectCssEdits, applyEdits } from './transform.js';
export * from './mapping.js';

const plugin = {
  meta: {
    name: 'rtl-migrate',
    version: '0.1.0',
  },
  rules: {
    'no-physical-classes': noPhysicalClasses,
    'no-physical-inline-styles': noPhysicalInlineStyles,
    'no-hardcoded-dir': noHardcodedDir,
    'no-physical-review': noPhysicalReview,
  },
  configs: {},
};

plugin.configs.recommended = {
  plugins: { rtl: plugin },
  rules: {
    'rtl/no-physical-classes': 'warn',
    'rtl/no-physical-inline-styles': 'warn',
    'rtl/no-hardcoded-dir': 'warn',
    'rtl/no-physical-review': 'warn',
  },
};

export default plugin;
