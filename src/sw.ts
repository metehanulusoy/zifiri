/**
 * Keeps the whole game on the device, so that it starts without a network. The build turns this file into sw.js
 * in the root of the site and fills in the two names below, see tools/lib/offline.ts.
 */
declare const __BUILD__: string;
declare const __FILES__: readonly string[];

interface Life extends Event {
  waitUntil(work: Promise<unknown>): void;
}
interface Ask extends Life {
  readonly request: Request;
  respondWith(answer: Promise<Response>): void;
}
interface Scope {
  addEventListener(type: 'install' | 'activate', hear: (e: Life) => void): void;
  addEventListener(type: 'fetch', hear: (e: Ask) => void): void;
  addEventListener(type: 'message', hear: (e: MessageEvent) => void): void;
  skipWaiting(): Promise<void>;
  readonly clients: { claim(): Promise<void> };
}
const scope = self as unknown as Scope;

/** All projects of a github.io account share one origin and one cache storage: only ours may be touched. */
const OURS = 'zifiri-shell-';
const SHELL = OURS + __BUILD__;
const HOME = new URL('./', location.href).pathname;
/** The page first, then every file it needs. */
const FILES = __FILES__;
/** Some servers say "Vary: Origin". Scripts ask with an origin, the download below without: they must still meet. */
const ANY = { ignoreVary: true } as const;

/** Downloads everything first and only then fills the cache, so that a half finished one is never used. */
async function install(): Promise<void> {
  // A cache left over from an interrupted attempt loses files in Safari when it is filled again.
  await caches.delete(SHELL);
  const answers = await Promise.all(
    FILES.map(async path => {
      // GitHub Pages lets the browser keep every file for ten minutes; this asks past that.
      const answer = await fetch(path, { cache: 'reload' });
      if (!answer.ok) throw new Error(`${answer.status} ${path}`);
      return answer;
    }),
  );
  // Its network may still hand out the old page for a while. Mixed with the new files that would be a blank one.
  if (!(await answers[0].clone().text()).includes(__BUILD__)) throw new Error('old page');
  const store = await caches.open(SHELL);
  for (const [i, path] of FILES.entries()) await store.put(path, answers[i]);
  for (const path of FILES) if (!(await store.match(path, ANY))) throw new Error(`lost ${path}`);
}

async function takeOver(): Promise<void> {
  for (const name of await caches.keys()) if (name.startsWith(OURS) && name !== SHELL) await caches.delete(name);
  await scope.clients.claim();
}

async function answer(request: Request): Promise<Response> {
  const { pathname } = new URL(request.url);
  // The page itself, whatever is asked for behind the question mark.
  const page = request.mode === 'navigate' && (pathname === HOME || pathname === `${HOME}index.html`);
  const store = await caches.open(SHELL);
  return (await store.match(page ? './' : request, ANY)) ?? fetch(request);
}

// No skipWaiting here: a running game must not lose its files. The player decides when to change over.
scope.addEventListener('install', e => e.waitUntil(install()));
scope.addEventListener('activate', e => e.waitUntil(takeOver()));
scope.addEventListener('message', e => {
  if (e.data === 'zifiri:now') void scope.skipWaiting();
});
scope.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method === 'GET' && new URL(request.url).origin === location.origin) e.respondWith(answer(request));
});

export {};
