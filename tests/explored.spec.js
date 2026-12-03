const { openSettings } = require('./helpers');
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const AxeBuilder = require('@axe-core/playwright').default;
const ready = (page) => page.waitForSelector('body[data-ready=true]');

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('bc.tipsSeen', 'true'));
});

test('opened connections are marked as explored, and the verse shows how many', async ({ page }) => {
  await page.goto('/?ref=John+3%3A16');
  await ready(page);
  const first = page.locator('#panelBody .conn-item').first();
  await expect(first).not.toHaveClass(/explored/);
  await expect(page.locator('.explored-count')).toHaveCount(0);
  const ref = await first.getAttribute('data-ref');
  await first.click();
  await expect(page.locator('#panelTitle')).toHaveText('Connection');
  // stored by its references, so the mark survives a data update that changes the order
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('bc.explored')));
  expect(stored).toHaveLength(1);
  expect(stored[0]).toMatch(/^[1-3A-Za-z]+\.\d+\.\d+~[1-3A-Za-z]+\.\d+\.\d+$/);
  expect(stored[0]).toContain('John.3.16');
  await page.click('[data-action=deselect]');
  const item = page.locator(`#panelBody .conn-item[data-ref="${ref}"]`).first();
  await expect(item).toHaveClass(/explored/);
  await expect(item.locator('.sr-only')).toHaveText('explored');
  await expect(item.locator('svg.i')).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('.explored-count')).toHaveText(/^\s*You have explored 1 of [\d,]+$/);
  // a second one counts too, and the marks stay after a reload
  const second = page.locator('#panelBody .study-sec[data-sec=secRefs] .conn-item:not(.explored)').first();
  await second.click();
  await page.click('[data-action=deselect]');
  await expect(page.locator('.explored-count')).toHaveText(/You have explored 2 of/);
  await page.reload();
  await ready(page);
  await expect(page.locator('#panelBody .study-sec[data-sec=secRefs] .conn-item.explored')).toHaveCount(2);
  // the marks and count pass the accessibility checks in light and dark
  for (const theme of ['light', 'dark']) {
    await page.evaluate((t) => localStorage.setItem('bc.appearance', JSON.stringify(t)), theme);
    await page.reload();
    await ready(page);
    const results = await new AxeBuilder({ page }).include('#panel').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(results.violations.map(v => v.id)).toEqual([]);
  }
});

test('the Library shows how many are explored, and the marks can be cleared with undo', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('bc.explored')) localStorage.setItem('bc.explored', JSON.stringify(['John.3.16~Rom.5.8', 'John.3.16~1John.4.9', 'Gen.1.1~John.1.1']));
  });
  await page.goto('/?view=library');
  await ready(page);
  await expect(page.locator('.explored-total')).toHaveText(/You have explored 3 connections/);
  await page.click('[data-action=clearExplored]');
  await expect(page.locator('.explored-total')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('bc.explored')))).toEqual([]);
  await expect(page.locator('#undoToast')).toBeVisible();
  await expect(page.locator('#undoText')).toHaveText('Explored marks cleared.');
  await page.click('#undoBtn');
  await expect(page.locator('.explored-total')).toHaveText(/You have explored 3 connections/);
  await page.click('[data-action=clearExplored]');
  await expect(page.locator('.explored-total')).toHaveCount(0);
  // cleared marks are gone from the lists too
  await page.goto('/?ref=John+3%3A16');
  await ready(page);
  await expect(page.locator('#panelBody .conn-item.explored')).toHaveCount(0);
  await expect(page.locator('.explored-count')).toHaveCount(0);
});

test('the explored marks and count are translated', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('bc.explored', JSON.stringify(['John.3.16~Rom.5.8', 'John.3.16~1John.4.9'])));
  const want = {
    es: ['Has explorado 2 conexiones', 'explorada', /Has explorado \d+ de \d+/],
    pt: ['Você explorou 2 conexões', 'explorada', /Você explorou \d+ de \d+/],
    fr: ['Tu as exploré 2 connexions', 'explorée', /Tu as exploré \d+ sur \d+/],
    ko: ['연결 2개를 살펴봤어요', '살펴봄', /\d+개 중 \d+개를 살펴봤어요/],
    zh: ['你已探索 2 条连接', '已探索', /你已探索 \d+ 条中的 \d+ 条/],
  };
  for (const [lang, [total, mark, count]] of Object.entries(want)) {
    await page.goto(`/?view=library&lang=${lang}`);
    await ready(page);
    await expect(page.locator('.explored-total')).toHaveText(new RegExp(total));
    await page.goto(`/?ref=John+3%3A16&lang=${lang}`);
    await ready(page);
    await expect(page.locator('#panelBody .conn-item.explored .sr-only').first()).toHaveText(mark);
    await expect(page.locator('.explored-count')).toHaveText(count);
  }
});

test('a reading streak counts days in a row, gently', async ({ page }) => {
  const complete = async (date, day) => {
    await page.goto(`/?plan=year&day=${day}&today=${date}`);
    await ready(page);
    await page.click('[data-action=planDone]');
    await expect(page.locator('[data-action=planDone]')).toHaveAttribute('aria-pressed', 'true');
  };
  await complete('2026-03-01', 1);
  // one day is not yet a streak
  await expect(page.locator('.streak')).toHaveCount(0);
  await complete('2026-03-02', 2);
  await expect(page.locator('.streak')).toHaveText('2 days in a row');
  // two plan days on the same date count once
  await complete('2026-03-02', 3);
  await expect(page.locator('.streak')).toHaveText('2 days in a row');
  await complete('2026-03-03', 4);
  await expect(page.locator('.streak')).toHaveText('3 days in a row');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('bc.planDays')))).toEqual(['2026-03-01', '2026-03-02', '2026-03-03']);
  // the next day, before reading, the streak is still going
  await page.goto('/?view=plans&today=2026-03-04');
  await ready(page);
  await expect(page.locator('#panelBody .streak')).toHaveText('3 days in a row');
  await page.goto('/?view=library&today=2026-03-04');
  await ready(page);
  await expect(page.locator('#panelBody .streak')).toHaveText('3 days in a row');
  // after a gap there is no warning: the plans list and the Library show the best streak, the day view shows nothing
  await page.goto('/?view=plans&today=2026-03-10');
  await ready(page);
  await expect(page.locator('#panelBody .streak')).toHaveText('Your best: 3 days in a row');
  await page.goto('/?view=library&today=2026-03-10');
  await ready(page);
  await expect(page.locator('#panelBody .streak')).toHaveText('Your best: 3 days in a row');
  await page.goto('/?plan=year&day=5&today=2026-03-10');
  await ready(page);
  await expect(page.locator('.streak')).toHaveCount(0);
  // in another language
  await page.goto('/?view=plans&today=2026-03-04&lang=es');
  await ready(page);
  await expect(page.locator('#panelBody .streak')).toHaveText('3 días seguidos');
});

test('a backup includes the explored marks and reading days, and restores them', async ({ page }, info) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('bc.restored')) return;
    localStorage.setItem('bc.explored', JSON.stringify(['John.3.16~Rom.5.8']));
    localStorage.setItem('bc.planDays', JSON.stringify(['2026-03-01', '2026-03-02']));
  });
  await page.goto('/?view=map');
  await ready(page);
  await openSettings(page);
  await page.evaluate(() => { const d = document.querySelector('.set-more'); if (d) d.open = true; });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#backupBtn')]);
  const file = info.outputPath('backup.json');
  await dl.saveAs(file);
  const backup = JSON.parse(fs.readFileSync(file, 'utf8'));
  expect(backup.data.explored).toEqual(['John.3.16~Rom.5.8']);
  expect(backup.data.planDays).toEqual(['2026-03-01', '2026-03-02']);
  // a fresh device
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('bc.restored', '1'); localStorage.setItem('bc.tipsSeen', 'true'); });
  await page.goto('/?view=map');
  await ready(page);
  await openSettings(page);
  await page.evaluate(() => { const d = document.querySelector('.set-more'); if (d) d.open = true; });
  await Promise.all([page.waitForEvent('load'), page.setInputFiles('#restoreFile', file)]);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('bc.explored')))).toEqual(['John.3.16~Rom.5.8']);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('bc.planDays')))).toEqual(['2026-03-01', '2026-03-02']);
});
