import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { minify, transformWithOxc, type Plugin } from 'vite';

/** Stands in index.html and src/sw.ts until the version is known. */
const MARK = '__BUILD__';
/** Nothing the game needs while it runs: itself, the page for wrong addresses, the picture for link previews. */
const LEFT_OUT = /^(sw\.js|404\.html|social\.png)$|\.map$/;

/**
 * What the page may load, enforced by the browser: files of its own and nothing from anywhere else. GitHub Pages
 * cannot send headers, so it stands in the page. The development server puts styles into the page and would break.
 */
function policy(html: string): string {
  const styles = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(
    m => ` 'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`,
  );
  const rules = [
    "default-src 'none'",
    "script-src 'self'",
    `style-src 'self'${styles.join('')}`,
    "img-src 'self' data: blob:",
    "font-src 'self'",
    // Chrome counts pictures as connections while a page is being left, and that is when the pause screen opens.
    "connect-src 'self' data:",
    "worker-src 'self'",
    "manifest-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
  ];
  return `<meta http-equiv="Content-Security-Policy" content="${rules.join('; ')}" />`;
}

function filesIn(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(d => d.isFile())
    .map(d => relative(dir, join(d.parentPath, d.name)).split(sep).join('/'))
    .filter(name => !LEFT_OUT.test(name))
    .sort();
}

async function compile(file: string): Promise<string> {
  const { code } = await transformWithOxc(readFileSync(file, 'utf8'), file);
  // A plain script, not a module: older browsers only know service workers of that kind.
  const small = await minify('sw.js', code.replace(/^export\s*\{\s*\};?\s*$/m, ''), { module: false });
  if (small.errors.length > 0) throw new Error(small.errors[0].message);
  return small.code;
}

/**
 * Finishes the build: gives index.html its content security policy and a version made from the content of all
 * files, and writes sw.js with the list of files to keep. The same source always gives the same version, so a
 * change that players cannot notice does not ask them to reload.
 */
export function offline(): Plugin {
  let out = '';
  let root = '';
  return {
    name: 'zifiri:offline',
    apply: 'build',
    configResolved(config) {
      ({ root } = config);
      out = resolve(root, config.build.outDir);
    },
    writeBundle: {
      order: 'post',
      sequential: true,
      async handler() {
        const page = join(out, 'index.html');
        const raw = readFileSync(page, 'utf8');
        const html = raw.replace(/<meta charset="[^"]*"\s*\/?>/, all => `${all}\n    ${policy(raw)}`);
        if (!html.includes(MARK) || html === raw) throw new Error('index.html lost its charset or its mark');
        const names = filesIn(out);
        const script = await compile(join(root, 'src/sw.ts'));

        const sum = createHash('sha256').update(script).update(html);
        for (const name of names) if (name !== 'index.html') sum.update(name).update(readFileSync(join(out, name)));
        const version = sum.digest('hex').slice(0, 12);

        const list = ['./', ...names.filter(name => name !== 'index.html').map(name => `./${name}`)];
        writeFileSync(page, html.replaceAll(MARK, version));
        writeFileSync(
          join(out, 'sw.js'),
          script.replaceAll(MARK, JSON.stringify(version)).replaceAll('__FILES__', JSON.stringify(list)),
        );
        this.info(`sw.js ${version} keeps ${list.length} files`);
      },
    },
  };
}
