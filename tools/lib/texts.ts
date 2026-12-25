import { pathToFileURL } from 'node:url';
import type { Plugin } from 'vite';

const MODULE = /\/src\/i18n\/(tr|en)\.ts$/;
const FILE = /(^|\/)(tr|en)-[^/]+\.json$/;

/**
 * Takes the two dictionaries out of the script of the finished game. They are text, not code: as JSON they load
 * beside the script and are read faster. The source knows nothing about it, tr.ts and en.ts still export objects.
 */
export function texts(): Plugin {
  let base = './';
  return {
    name: 'zifiri:texts',
    apply: 'build',
    enforce: 'pre',
    configResolved(config) {
      ({ base } = config);
    },
    async load(id) {
      const lang = MODULE.exec(id)?.[1];
      if (!lang) return null;
      const all = (await import(pathToFileURL(id).href)) as Record<string, unknown>;
      const ref = this.emitFile({ type: 'asset', name: `${lang}.json`, source: JSON.stringify(all[lang]) });
      // In the mode of the links below, or Safari would load the file a second time instead of taking theirs.
      const how = `{ mode: 'no-cors', credentials: 'include' }`;
      // No line of the game runs before they are here, so public/boot.js has to hear that they are missing.
      const lost = `dispatchEvent(new CustomEvent('zifiri:lost', { detail: file }))`;
      return `const file = import.meta.ROLLUP_FILE_URL_${ref};
        export const ${lang} = await fetch(file, ${how}).then(r => r.json()).catch(e => { ${lost}; throw e; });`;
    },
    // Without these links the second one would only be asked for after the first has arrived.
    transformIndexHtml: {
      order: 'post',
      handler: (_html, { bundle }) =>
        Object.keys(bundle ?? {})
          .filter(name => FILE.test(name))
          .map(name => ({
            tag: 'link',
            attrs: { rel: 'preload', as: 'fetch', type: 'application/json', href: base + name },
            injectTo: 'head' as const,
          })),
    },
  };
}
