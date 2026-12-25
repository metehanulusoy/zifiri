import { afterEach, beforeEach, expect, test, vi } from 'vitest';

/** Just enough of a browser that keeps the game on the device. */
class Shelf extends EventTarget {
  controller: object | null = {};
  link = Object.assign(new EventTarget(), {
    installing: null as EventTarget | null,
    waiting: null as { postMessage: (word: string) => void } | null,
    update: () => Promise.resolve(),
  });
  register = (): Promise<Shelf['link']> => Promise.resolve(this.link);
  getRegistration = (): Promise<Shelf['link']> => Promise.resolve(this.link);
}
let shelf: Shelf;
const reload = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
  vi.stubEnv('PROD', true);
  shelf = new Shelf();
  reload.mockClear();
  vi.stubGlobal('navigator', { serviceWorker: shelf });
  vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }));
  vi.stubGlobal('location', { reload });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

/** What the page does: it asks for the link first, and keeps the game on the device once the menu stands. */
async function open(): Promise<{ told: ReturnType<typeof vi.fn>; update: () => void }> {
  const { install, onUpdate, recall, update } = await import('../../src/app/pwa.ts');
  await recall();
  const told = vi.fn();
  onUpdate(told);
  await install();
  return { told, update };
}

test('tells of a new version as soon as it is ready, and changes over when asked', async () => {
  const { told, update } = await open();
  const fresh = new EventTarget();
  shelf.link.installing = fresh;
  shelf.link.dispatchEvent(new Event('updatefound'));
  expect(told).not.toHaveBeenCalled();
  const postMessage = vi.fn();
  shelf.link.waiting = { postMessage };
  fresh.dispatchEvent(new Event('statechange'));
  expect(told).toHaveBeenCalledTimes(1);

  update();
  expect(postMessage).toHaveBeenCalledWith('zifiri:now');
  expect(reload).not.toHaveBeenCalled();
  shelf.dispatchEvent(new Event('controllerchange'));
  expect(reload).toHaveBeenCalledTimes(1);
});

test('holds the link before the start of the game is over', async () => {
  const { onUpdate, recall } = await import('../../src/app/pwa.ts');
  const told = vi.fn();
  onUpdate(told);
  await recall();
  shelf.link.waiting = { postMessage: vi.fn() };
  shelf.link.dispatchEvent(new Event('updatefound'));
  expect(told).toHaveBeenCalledTimes(1);
});

test('notices a new version of which the browser does not say a word', async () => {
  const { told } = await open();
  vi.advanceTimersByTime(60_000);
  expect(told).not.toHaveBeenCalled();
  shelf.link.waiting = { postMessage: vi.fn() };
  vi.advanceTimersByTime(3000);
  expect(told).toHaveBeenCalledTimes(1);
});

test('a page that another tab has left behind is offered the new version as well', async () => {
  const { told, update } = await open();
  shelf.dispatchEvent(new Event('controllerchange'));
  expect(told).toHaveBeenCalledTimes(1);
  expect(reload).not.toHaveBeenCalled();
  update();
  expect(reload).toHaveBeenCalledTimes(1);
});

test('the first visit is not taken for a new version', async () => {
  shelf.controller = null;
  const { told } = await open();
  shelf.link.waiting = { postMessage: vi.fn() };
  vi.advanceTimersByTime(3000);
  shelf.link.waiting = null;
  shelf.controller = {};
  shelf.dispatchEvent(new Event('controllerchange'));
  vi.advanceTimersByTime(60_000);
  expect(told).not.toHaveBeenCalled();
});
