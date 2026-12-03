const { test, expect } = require('@playwright/test');
const fs = require('fs');

// width and height from a PNG's header
const pngSize = (buf) => ({ sig: buf.subarray(1, 4).toString('latin1'), w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) });
const imgSize = (page, id) => page.locator('#' + id).evaluate((img) => ({ w: img.naturalWidth, h: img.naturalHeight }));

test('?card=christmas opens the Christmas cards with both sizes drawn', async ({ page }) => {
  await page.goto('/?card=christmas');
  await page.waitForSelector('body[data-ready=true]');
  const d = page.locator('#cardDialog');
  await expect(d).toBeVisible();
  await expect(d.locator('h2')).toHaveText('Share a Christmas card');
  await expect(d).toHaveAttribute('data-ready', 'true');
  expect(await imgSize(page, 'cardImgSquare')).toEqual({ w: 1080, h: 1080 });
  expect(await imgSize(page, 'cardImgStory')).toEqual({ w: 1080, h: 1920 });
  await expect(d.locator('#cardImgSquare')).toHaveAttribute('alt', /Christmas card/);
  await expect(d.getByRole('button', { name: 'Save image (square)' })).toBeVisible();
  await expect(d.getByRole('button', { name: 'Share (tall)' })).toBeVisible();
});

test('Save image downloads a PNG of each size', async ({ page }) => {
  await page.goto('/?card=christmas');
  await expect(page.locator('#cardDialog')).toHaveAttribute('data-ready', 'true');
  for (const [name, w, h] of [['Save image (square)', 1080, 1080], ['Save image (tall)', 1080, 1920]]) {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name }).click()]);
    expect(dl.suggestedFilename()).toMatch(/^christmas-card-(square|story)\.png$/);
    const s = pngSize(fs.readFileSync(await dl.path()));
    expect(s).toEqual({ sig: 'PNG', w, h });
  }
  // Share falls back to a download where files cannot be shared
  const shareable = await page.evaluate(() => !!(navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.png', { type: 'image/png' })] })));
  if (!shareable) {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Share (square)' }).click()]);
    expect(dl.suggestedFilename()).toBe('christmas-card-square.png');
  }
  // the window closes from the keyboard
  await page.keyboard.press('Escape');
  await expect(page.locator('#cardDialog')).toBeHidden();
});

test('the Christmas and Advent pages link to the card', async ({ page }) => {
  await page.goto('/christmas.html?today=2026-12-27');
  await expect(page.locator('.advent-card a')).toHaveAttribute('href', './?card=christmas');
  await page.goto('/advent.html?today=2026-12-03');
  await expect(page.getByRole('link', { name: 'Get the Christmas card' })).toHaveAttribute('href', './?card=christmas');
  await page.goto('/christmas.html?lang=ko');
  await expect(page.locator('.advent-card a')).toHaveAttribute('href', './?card=christmas&lang=ko');
  await expect(page.locator('#cardHead')).not.toHaveText('Share a Christmas card');
  await page.goto('/lent.html');
  await expect(page.locator('.advent-card')).toHaveCount(0);
});

test('the welcome page links to the card during Advent and Christmas only', async ({ page }) => {
  for (const day of ['2026-12-03', '2026-12-28']) {
    await page.goto(`/?today=${day}`);
    await page.waitForSelector('body[data-ready=true]');
    await page.locator('#seasonBanner a[data-card="christmas"]').click();
    await expect(page.locator('#cardDialog')).toBeVisible();
    await expect(page.locator('#cardDialog')).toHaveAttribute('data-ready', 'true');
  }
  await page.goto('/?today=2026-07-01');
  await page.waitForSelector('body[data-ready=true]');
  await expect(page.locator('#seasonBanner a[data-card]')).toHaveCount(0);
});

test('the Christmas card works in Korean', async ({ page }) => {
  await page.goto('/?today=2026-12-03&lang=ko');
  await page.waitForSelector('body[data-ready=true]');
  await expect(page.locator('#seasonBanner a[data-card]')).toHaveAttribute('href', './?card=christmas&lang=ko');
  await page.goto('/?card=christmas&lang=ko');
  await page.waitForSelector('body[data-ready=true]');
  const d = page.locator('#cardDialog');
  await expect(d).toHaveAttribute('data-ready', 'true');
  await expect(d.locator('h2')).not.toHaveText('Share a Christmas card');
  await expect(d.locator('#cardImgSquare')).not.toHaveAttribute('alt', /Christmas card/);
  expect(await imgSize(page, 'cardImgStory')).toEqual({ w: 1080, h: 1920 });
});

const AxeBuilder = require('@axe-core/playwright').default;
const axe = async (page, include) => {
  let b = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']);
  if (include) b = b.include(include);
  const r = await b.analyze();
  return r.violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`);
};
for (const theme of ['dark', 'light']) {
  test(`the Christmas card window, banner link and page section are accessible (${theme})`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem('bc.appearance', JSON.stringify(t)), theme);
    await page.goto('/?card=christmas');
    await expect(page.locator('#cardDialog')).toHaveAttribute('data-ready', 'true');
    expect(await axe(page, '#cardDialog')).toEqual([]);
    await page.goto('/?today=2026-12-03');
    await page.waitForSelector('body[data-ready=true]');
    expect(await axe(page, '#seasonBanner')).toEqual([]);
    await page.goto('/christmas.html?today=2026-12-27');
    await expect(page.locator('.advent-card')).toBeVisible();
    expect(await axe(page)).toEqual([]);
  });
}
