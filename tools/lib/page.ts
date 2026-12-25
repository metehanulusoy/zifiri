import { join } from 'node:path';
import { build, preview } from 'vite';

/** One of our own scripts as text for the page: the functions it exports end up in `window[name]`. */
export async function pack(entry: string, name: string, folder: string): Promise<string> {
  const made = await build({
    configFile: false,
    logLevel: 'error',
    cacheDir: join(folder, 'cache'),
    build: { write: false, minify: false, lib: { entry, formats: ['iife'], name } },
  });
  const [first] = Array.isArray(made) ? made : [made];
  if (!('output' in first)) throw new Error('nothing was built');
  return first.output[0].code;
}

export interface Served {
  url: string;
  stop: () => Promise<void>;
}

/** Builds the game into a folder of its own and serves it the way it will be published. */
export async function serve(folder: string, port: number): Promise<Served> {
  const outDir = join(folder, 'build');
  await build({ logLevel: 'error', build: { outDir, emptyOutDir: true } });
  const server = await preview({ logLevel: 'error', build: { outDir }, preview: { port, strictPort: false } });
  return { url: server.resolvedUrls!.local[0], stop: () => server.close() };
}
