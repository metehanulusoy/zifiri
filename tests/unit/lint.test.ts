import { ESLint } from 'eslint';
import { expect, it } from 'vitest';

/** The rule that wants to know the types would read the whole project for this. */
const eslint = new ESLint({
  overrideConfig: {
    files: ['src/**/*.ts'],
    languageOptions: { parserOptions: { projectService: false } },
    rules: { '@typescript-eslint/unbound-method': 'off' },
  },
});

/** Which rules a line of the simulation breaks, one list for each line. */
async function lint(lines: string[]): Promise<(string | null)[][]> {
  const [{ messages }] = await eslint.lintText(lines.join('\n'), { filePath: 'src/sim/time.ts' });
  return lines.map((_, i) => messages.filter(m => m.line === i + 1).map(m => m.ruleId));
}

it('keeps out of the simulation what browsers calculate differently', async () => {
  const names = ['sin', 'pow', 'log10', 'log1p', 'expm1', 'sinh', 'cosh', 'tanh', 'asinh', 'acosh', 'atanh'];
  const calls = names.map((f, i) => `export const f${i} = (a: number): number => Math.${f}(a, 1);`);
  expect(await lint(calls)).toEqual(names.map(() => ['no-restricted-properties']));

  const powers = ['a ** 3', 'a ** 0.5', '2 ** a', 'a **= 3', 'a ** 2', 'a **= 2'];
  const found = await lint(powers.map((p, i) => `export const p${i} = (a: number): number => (${p});`));
  const bad = ['no-restricted-syntax'];
  expect(found).toEqual([bad, bad, bad, bad, [], []]);
});
