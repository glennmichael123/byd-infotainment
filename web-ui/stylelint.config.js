/** Fails the lint on CSS the oldest supported engine (package.json browserslist) lacks. */
export default {
  plugins: ['stylelint-no-unsupported-browser-features'],
  rules: {
    // Colours live in src/theme.ts only.
    'color-no-hex': true,
    'plugin/no-unsupported-browser-features': [
      true,
      {
        severity: 'error',
        // css-overflow: only the two-value form and "overflow: clip" are missing in
        // Chrome 74. A single "hidden", "auto" or "scroll" works, so allow it.
        ignore: ['css-overflow'],
        ignorePartialSupport: false,
      },
    ],
    // Three more from issue 7 that the check above doesn't know about yet.
    'property-disallowed-list': [
      ['aspect-ratio'],
      { message: 'aspect-ratio needs Chrome 88. Use padding or a fixed size.' },
    ],
    'function-disallowed-list': [
      ['color-mix', 'light-dark'],
      { message: 'Needs Chrome 111 or newer. Use a design token colour.' },
    ],
  },
};
