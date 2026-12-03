const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;
const ready = (page) => page.waitForSelector('body[data-ready=true]');

test.use({ serviceWorkers: 'block' });
test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => { throw e; });
  await page.route('https://gc.zgo.at/**', (route) => route.fulfill({ body: '', contentType: 'text/javascript' }));
  await page.addInitScript(() => localStorage.setItem('bc.tipsSeen', 'true'));
});

// the question and its three choices, as text
const question = async (page) => {
  await expect(page.locator('#panelTitle')).toHaveText('Daily challenge');
  await expect(page.locator('#panelBody .answer')).toHaveCount(3);
  const q = await page.locator('#panelBody strong').first().textContent();
  const opts = await page.locator('#panelBody .answer').allTextContents();
  return `${q} | ${opts.join(' / ')}`;
};

test('the same question all day for everyone, and a different one the next day', async ({ page }) => {
  await page.goto('/?daily&today=2026-12-03');
  await ready(page);
  const first = await question(page);
  await page.goto('/?daily&today=2026-12-03');
  await ready(page);
  expect(await question(page)).toBe(first);
  // a shared link to that day gives the same question
  await page.goto('/?daily=2026-12-03&today=2026-12-05');
  await ready(page);
  expect(await question(page)).toBe(first);
  await page.goto('/?daily&today=2026-12-04');
  await ready(page);
  expect(await question(page)).not.toBe(first);
});

test('the daily question is never the connection of the day', async ({ page }) => {
  for (const day of ['2026-12-03', '2026-03-10', '2026-07-21']) {
    await page.goto(`/?today=${day}`);
    await ready(page);
    const cotd = await page.locator('#landingCotd .cotd-refs').textContent();
    await page.goto(`/?daily&today=${day}`);
    await ready(page);
    await page.locator('#panelBody .answer').first().click();
    await expect(page.locator('#panelBody .cotd-refs')).not.toHaveText(cotd);
    await page.evaluate(() => localStorage.removeItem('bc.daily'));
  }
});

test('one answer a day: it is stored and a second try is blocked', async ({ page }) => {
  await page.addInitScript(() => {
    window.__events = [];
    Object.defineProperty(window, 'goatcounter', { value: { count: (e) => window.__events.push(e.path) }, configurable: true });
  });
  await page.goto('/?daily&today=2026-12-03');
  await ready(page);
  expect(await page.evaluate(() => window.__events)).toContain('event/daily');
  await page.locator('#panelBody .answer').first().click();
  await expect(page.locator('#panelBody .result')).toBeVisible();
  await expect(page.locator('#panelBody .note')).toBeVisible();
  await expect(page.locator('#panelBody [data-action=gotoRef]')).toHaveText('See it on the map');
  await expect(page.locator('#panelBody a[href*="bible.com"]')).toHaveCount(3);
  await expect(page.locator('#panelBody .answer:not([disabled])')).toHaveCount(0);
  await expect(page.locator('#announcer')).toHaveText(/Correct\.|Not quite/);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('bc.daily')));
  expect(Object.keys(stored)).toEqual(['2026-12-03']);
  expect(stored['2026-12-03'].tries).toBe(1);
  expect(typeof stored['2026-12-03'].correct).toBe('boolean');
  const result = await page.locator('#panelBody .result').textContent();
  // coming back shows the same result, with no way to answer again
  await page.goto('/?daily&today=2026-12-03');
  await ready(page);
  await expect(page.locator('#panelBody .answer')).toHaveCount(3);
  await expect(page.locator('#panelBody .answer:not([disabled])')).toHaveCount(0);
  await expect(page.locator('#panelBody .result')).toHaveText(result);
  await page.locator('#panelBody .answer').last().click({ force: true });
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('bc.daily'))['2026-12-03'])).toEqual(stored['2026-12-03']);
  // See it on the map opens the connection
  await page.click('#panelBody [data-action=gotoRef]');
  await expect(page.locator('#panelTitle')).toHaveText('Connection');
});

test('the shared result has no answer in it', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.addInitScript(() => { delete Navigator.prototype.share; });
  await page.goto('/?daily&today=2026-12-03');
  await ready(page);
  const choices = await page.locator('#panelBody .answer').allTextContents();
  await page.locator('#panelBody .answer').first().click();
  const both = await page.locator('#panelBody .cotd-refs').textContent();
  await page.click('[data-action=dailyShare]');
  await expect(page.locator('[data-action=dailyShare]')).toContainText('Copied');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toMatch(/^Bible Connections daily challenge, December 3: (got it first time|not this time, but I learned a new connection)\. bibleconnections\.app\/\?daily=2026-12-03$/);
  for (const c of choices) expect(text).not.toContain(c.trim());
  for (const r of both.split('↔').map(x => x.replace(/\s+and\s*$/, '').trim())) expect(text).not.toContain(r);
  expect(text).not.toMatch(/[\u2013\u2014]/);
});

test('a future day cannot be answered', async ({ page }) => {
  await page.goto('/?daily=2026-12-10&today=2026-12-03');
  await ready(page);
  await expect(page.locator('#panelTitle')).toHaveText('Daily challenge');
  await expect(page.locator('#panelBody .answer')).toHaveCount(0);
  await expect(page.locator('#panelBody .result')).toContainText('not open yet');
  await page.click('[data-action=dailyToday]');
  await expect(page.locator('#panelBody .answer:not([disabled])')).toHaveCount(3);
  await expect(page).toHaveURL(/[?&]daily(&|$)/);
  // a nonsense date falls back to today
  await page.goto('/?daily=2026-13-45&today=2026-12-03');
  await ready(page);
  await expect(page.locator('#panelBody .answer')).toHaveCount(3);
});

test('the welcome page and the Journeys list invite you to the challenge', async ({ page }) => {
  await page.goto('/?today=2026-12-03');
  await ready(page);
  const card = page.locator('#landingDaily');
  await expect(card).toBeVisible();
  await expect(card).toContainText("Today's challenge");
  await card.locator('[data-start=daily]').click();
  await expect(page.locator('#panelTitle')).toHaveText('Daily challenge');
  await page.locator('#panelBody .answer').first().click();
  await page.goto('/?today=2026-12-03');
  await ready(page);
  await expect(card.locator('[data-start=daily]')).toHaveText('See the answer');
  await page.goto('/?view=journeys');
  await ready(page);
  await page.click('#panelBody .me-row[data-action=daily]');
  await expect(page.locator('#panelTitle')).toHaveText('Daily challenge');
});

test('a gentle count of days in a row', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('bc.daily', JSON.stringify({ '2026-12-01': { correct: true, tries: 1, v: 0 }, '2026-12-02': { correct: true, tries: 1, v: 0 } })));
  await page.goto('/?today=2026-12-03');
  await ready(page);
  await expect(page.locator('#landingDaily .daily-streak')).toHaveText('2 days in a row');
});

test('the daily challenge works in French', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.addInitScript(() => { delete Navigator.prototype.share; });
  await page.goto('/?daily&today=2026-12-03&lang=fr');
  await ready(page);
  await expect(page.locator('#panelTitle')).toHaveText('Défi du jour');
  await expect(page.locator('#panelBody .step-count')).toContainText('décembre 2026');
  await page.locator('#panelBody .answer').first().click();
  await expect(page.locator('[data-action=dailyShare]')).toHaveText('Partager ton résultat');
  await expect(page.locator('#panelBody [data-action=gotoRef]')).toHaveText('La voir sur la carte');
  await page.click('[data-action=dailyShare]');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toMatch(/^Défi du jour Bible Connections, 3 décembre : (j’ai trouvé du premier coup|pas cette fois, mais j’ai découvert un nouveau lien)\. bibleconnections\.app\/\?daily=2026-12-03&lang=fr$/);
  await page.goto('/?today=2026-12-03&lang=fr');
  await ready(page);
  await expect(page.locator('#landingDaily')).toContainText('Le défi d’aujourd’hui');
  await expect(page.locator('#landingDaily [data-start=daily]')).toHaveText('Voir la réponse');
});

test('the daily challenge passes axe checks', async ({ page }) => {
  await page.goto('/?daily&today=2026-12-03');
  await ready(page);
  await page.locator('#panelBody .answer').first().click();
  await expect(page.locator('#panelBody .result')).toBeVisible();
  const results = await new AxeBuilder({ page }).include('#panel').analyze();
  expect(results.violations).toEqual([]);
});
