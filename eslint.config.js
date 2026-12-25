import tseslint from 'typescript-eslint';

// Math functions whose last bits may differ between browsers. The simulation has to give the same
// result everywhere (daily seed, replays), so it uses src/core/dmath.ts instead.
const UNSTABLE_MATH = [
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'atan2',
  'sinh',
  'cosh',
  'tanh',
  'asinh',
  'acosh',
  'atanh',
  'exp',
  'expm1',
  'log',
  'log1p',
  'log2',
  'log10',
  'pow',
  'hypot',
  'cbrt',
];
// The same is true for powers. A square is a plain multiplication everywhere.
const UNSTABLE_POWER = ["BinaryExpression[operator='**']", "AssignmentExpression[operator='**=']"];

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'plans', 'test-results', 'playwright-report', 'coverage'] },
  ...tseslint.configs.recommended,
  {
    rules: {
      'max-lines': ['error', { max: 400, skipBlankLines: true, skipComments: true }],
      'no-warning-comments': ['error', { terms: ['todo', 'fixme', 'xxx'], location: 'anywhere' }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/no-non-null-assertion': 'off',
      eqeqeq: 'error',
      'prefer-const': 'error',
    },
  },
  {
    // A method taken off its object still compiles, and then every button that calls it does nothing.
    files: ['src/**/*.ts'],
    languageOptions: { parserOptions: { projectService: true } },
    rules: { '@typescript-eslint/unbound-method': 'error' },
  },
  {
    files: ['src/sim/**/*.ts', 'src/world/**/*.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Use the seeded Rng.' },
        { object: 'Date', property: 'now', message: 'The simulation only knows ticks.' },
        ...UNSTABLE_MATH.map(property => ({ object: 'Math', property, message: 'Use src/core/dmath.ts.' })),
      ],
      'no-restricted-syntax': [
        'error',
        ...UNSTABLE_POWER.map(power => ({
          selector: `${power}:not([right.value=2])`,
          message: 'Only the square is the same in every browser. Multiply, or use src/core/dmath.ts.',
        })),
      ],
      'no-restricted-globals': [
        'error',
        'window',
        'document',
        'navigator',
        'performance',
        'localStorage',
        'indexedDB',
        'requestAnimationFrame',
        'setTimeout',
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/render/**', '**/ui/**', '**/audio/**', '**/app/**'],
              message: 'sim and world stay headless.',
            },
          ],
        },
      ],
    },
  },
);
