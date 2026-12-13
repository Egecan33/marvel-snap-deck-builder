import { expect, test } from '@playwright/test';
import type { CardView } from '../../src/server/api-types';

// playwright.config.ts starts a server against a COPY of the owner's database.
test.beforeEach(async ({ request }) => {
  expect((await request.delete('/api/collection')).ok()).toBe(true);
  expect((await request.put('/api/settings', { data: { settings: { ownedOnly: true } } })).ok()).toBe(true);
});

test.afterEach(async ({ request }) => {
  expect((await request.put('/api/settings', { data: { settings: { ownedOnly: false } } })).ok()).toBe(true);
});

test('browse the whole catalog and click or keyboard-toggle persisted ownership', async ({ page, request }) => {
  await page.goto('/collection');
  await expect(page.getByTestId('collection-card')).toHaveCount(60);
  await expect(page.getByTestId('collection-count')).toContainText('0 owned');
  await page.getByLabel('Search collection').fill('Hulk');
  const hulk = page.getByRole('button', { name: 'Add Hulk to collection', exact: true });
  await expect(hulk).toHaveAttribute('aria-pressed', 'false');
  expect(await hulk.locator('[data-testid="collection-art"]').evaluate((el) => getComputedStyle(el).filter)).toContain('grayscale(1)');
  await hulk.click();
  const owned = page.getByRole('button', { name: 'Remove Hulk from collection', exact: true });
  await expect(owned).toHaveAttribute('aria-pressed', 'true');
  expect((await (await request.get('/api/collection')).json()).ownedIds).toEqual(['Hulk']);
  await page.reload();
  await page.getByLabel('Ownership').selectOption('owned');
  await expect(page.getByTestId('collection-card')).toHaveCount(1);
  const saved = page.getByRole('button', { name: 'Remove Hulk from collection', exact: true });
  expect(await saved.locator('[data-testid="collection-art"]').evaluate((el) => getComputedStyle(el).filter)).toBe('none');
  await saved.focus();
  await page.keyboard.press('Space');
  await expect(page.getByTestId('collection-card')).toHaveCount(0);
  await expect(page.getByText('No cards match your filters.')).toBeVisible();
  expect((await (await request.get('/api/collection')).json()).ownedIds).toEqual([]);
});

test('combine search, ownership, cost and series filters and reset them', async ({ page, request }) => {
  const { cards } = await (await request.get('/api/collection/cards')).json() as { cards: CardView[] };
  const card = cards.find((c) => c.defId === 'Hulk')!;
  await page.goto('/collection');
  await expect(page.getByTestId('collection-card')).toHaveCount(60);
  await page.getByLabel('Search collection').fill(card.name);
  await page.getByRole('combobox', { name: 'Series', exact: true }).selectOption(String(card.series));
  await page.getByRole('button', { name: `${card.cost >= 7 ? '7+' : card.cost} energy`, exact: true }).click();
  await page.getByLabel('Ownership').selectOption('missing');
  const visible = page.getByTestId('collection-card');
  expect(await visible.count()).toBeGreaterThan(0);
  for (const tile of await visible.all()) {
    await expect(tile).toHaveAttribute('data-cost', String(card.cost));
    await expect(tile).toHaveAttribute('data-series', String(card.series));
    await expect(tile).toHaveAttribute('aria-pressed', 'false');
  }
  await page.getByLabel('Search collection').fill('no-such-card-123');
  await expect(visible).toHaveCount(0);
  await page.getByRole('button', { name: 'Reset filters' }).click();
  await expect(visible).toHaveCount(60);
  // Text search includes card abilities, using a word from the synced catalog.
  const word = cards.find((c) => c.text.includes('Ongoing') && !c.name.includes('Ongoing'))!;
  await page.getByLabel('Search collection').fill('Ongoing');
  await expect(page.locator(`[data-testid="collection-card"][data-id="${word.defId}"]`)).toBeVisible();
});

test('sort the catalog and paginate without losing filters', async ({ page }) => {
  await page.goto('/collection');
  const tiles = page.getByTestId('collection-card');
  await expect(tiles).toHaveCount(60);
  const firstPage = await tiles.evaluateAll((els) => els.map((e) => e.getAttribute('data-id')));
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByTestId('collection-pagination')).toContainText('Page 2');
  const secondPage = await tiles.evaluateAll((els) => els.map((e) => e.getAttribute('data-id')));
  expect(secondPage.some((id) => firstPage.includes(id))).toBe(false);
  await page.getByLabel('Sort collection').selectOption('cost-desc');
  await expect(page.getByTestId('collection-pagination')).toContainText('Page 1');
  const costs = await tiles.evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-cost'))));
  expect(costs).toEqual([...costs].sort((a, b) => b - a));
  await page.getByLabel('Sort collection').selectOption('name-desc');
  const names = await tiles.evaluateAll((els) => els.map((e) => e.getAttribute('data-name')!));
  expect(names).toEqual([...names].sort((a, b) => b.localeCompare(a, 'en')));
  await page.getByLabel('Search collection').fill('Hulk');
  await expect(page.getByTestId('collection-pagination')).toContainText('Page 1 of 1');
  await expect(page.getByRole('button', { name: 'Next page' })).toBeDisabled();
});

test('a failed save keeps ownership unchanged and allows retry', async ({ page, request }) => {
  await page.goto('/collection');
  await expect(page.getByTestId('collection-card')).toHaveCount(60);
  await page.getByLabel('Search collection').fill('Hulk');
  await page.route('**/api/collection', async (route) => {
    if (route.request().method() === 'POST') await route.fulfill({ status: 503, json: { error: 'Save unavailable. Try again.' } });
    else await route.continue();
  });
  const card = page.getByRole('button', { name: 'Add Hulk to collection', exact: true });
  await card.click();
  await expect(page.getByTestId('error-message')).toContainText('Save unavailable');
  await expect(card).toHaveAttribute('aria-pressed', 'false');
  await expect(card).toBeEnabled();
  expect((await (await request.get('/api/collection')).json()).ownedIds).toEqual([]);
  await page.unroute('**/api/collection');
  await card.click();
  await expect(page.getByRole('button', { name: 'Remove Hulk from collection', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('removing the final card on the last page returns to a valid page', async ({ page, request }) => {
  const { cards } = await (await request.get('/api/collection/cards')).json() as { cards: CardView[] };
  const seeded = await request.post('/api/collection', { data: { text: cards.slice(0, 61).map((c) => c.name).join('\n') } });
  expect((await seeded.json()).summary.owned).toBe(61);
  await page.goto('/collection');
  await page.getByLabel('Ownership').selectOption('owned');
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByTestId('collection-card')).toHaveCount(1);
  await page.getByTestId('collection-card').click();
  await expect(page.getByTestId('collection-pagination')).toContainText('Page 1 of 1');
  await expect(page.getByTestId('collection-card')).toHaveCount(60);
});

test('a pending card save disables other card and bulk updates', async ({ page }) => {
  await page.goto('/collection');
  await expect(page.getByTestId('collection-card')).toHaveCount(60);
  await page.getByLabel('Search collection').fill('Hulk');
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/api/collection', async (route) => {
    if (route.request().method() === 'POST') await pending;
    await route.continue();
  });
  try {
    await page.getByRole('button', { name: 'Add Hulk to collection', exact: true }).click();
    await expect(page.getByText('Saving collection…')).toBeVisible();
    for (const tile of await page.getByTestId('collection-card').all()) await expect(tile).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Own all', exact: true }).first()).toBeDisabled();
  } finally {
    release();
  }
  await expect(page.getByRole('button', { name: 'Remove Hulk from collection', exact: true })).toBeEnabled();
});
