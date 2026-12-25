import { expect, test, type Page, type Route } from '@playwright/test';
import { tr } from '../../src/i18n/tr.ts';

/** What the game cannot start without. A missing font or picture only looks poorer. */
const NEEDED = { script: /\/index-[^/]*\.js$/, styles: /\/index-[^/]*\.css$/, texts: /\/tr-[^/]*\.json$/ };
const GONE = { status: 404, contentType: 'text/html', body: '<h1>404</h1>' };
const STRANGE = { contentType: 'text/javascript', body: 'const words = of a later year;' };

const advice = (page: Page) => page.getByRole('alert');
const start = (page: Page) => page.getByRole('button', { name: tr['menu.play'] }).first();

/** Counts how often the page itself is loaded. */
function visits(page: Page): () => number {
  let n = 0;
  page.on('framenavigated', () => n++);
  return () => n;
}

for (const [what, file] of Object.entries(NEEDED)) {
  test(`tries again without a word when its ${what} got lost once`, async ({ page }) => {
    const seen = visits(page);
    let asked = 0;
    await page.route(file, r => (asked++ === 0 ? r.fulfill(GONE) : r.continue()));
    await page.goto('./');
    await expect(start(page)).toBeVisible();
    expect(asked).toBeGreaterThan(1);
    // Firefox asks for a lost style once more by itself, and then the page may stay.
    expect(seen()).toBeLessThanOrEqual(2);
  });

  test(`says what to do without its ${what}`, async ({ page }) => {
    const seen = visits(page);
    await page.route(file, r => r.fulfill(GONE));
    await page.goto('./');
    await expect(advice(page)).toBeVisible();
    await expect(advice(page)).toContainText('sayfayı yenile');
    await expect(advice(page)).toContainText('reload the page');
    // Only once by itself: nobody wants a page that blinks for ever.
    await page.waitForTimeout(1500);
    expect(seen()).toBe(2);
    await expect(start(page), 'no game without all its parts').toHaveCount(0);

    await page.unroute(file);
    await advice(page).getByRole('link').click();
    await expect(start(page)).toBeVisible();
  });
}

test('says what to do when the browser cannot read the script', async ({ page }) => {
  await page.route(NEEDED.script, r => r.fulfill(STRANGE));
  await page.goto('./');
  await expect(advice(page)).toBeVisible();
});

test('stays where it is when the network goes away while it loads', async ({ page }) => {
  let pages = 0;
  const dead = (r: Route): Promise<void> => {
    const { pathname } = new URL(r.request().url());
    // The page and its watchman are here, the rest is not, and the page is not there a second time.
    const here = pathname === '/boot.js' || (pathname === '/' && pages++ === 0);
    return here ? r.continue() : r.abort();
  };
  await page.route('**/*', dead);
  await page.goto('./', { waitUntil: 'commit' });
  await expect(advice(page)).toBeVisible();
});

test('waits for its styles', async ({ page }) => {
  let late = (): void => undefined;
  const wait = new Promise<void>(done => (late = done));
  await page.route(NEEDED.styles, async r => {
    await wait;
    await r.continue();
  });
  await page.goto('./', { waitUntil: 'commit' });
  await page.waitForTimeout(2000);
  // Not "visible": Firefox lays nothing out as long as the styles of the page are on their way.
  await expect(page.locator('#boot'), 'a menu without any styles is no menu').toBeAttached();
  await expect(start(page)).toHaveCount(0);
  late();
  await expect(start(page)).toBeVisible();
});
